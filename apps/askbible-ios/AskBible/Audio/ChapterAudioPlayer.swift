import AVFoundation
import Combine
import MediaPlayer

/// 整章朗读播放器。
///
/// 相对 RN 版的差别：那边要靠自定义原生模块把 AVPlayer 的状态桥回 JS，
/// 再由 JS 侧维护一份镜像（`src/audio/` 那 2700 行大半在做这件事）；
/// 这里播放状态就是唯一那一份，SwiftUI 直接订阅，没有跨语言镜像可漂移。
/// 循环模式。与 RN 版 `ReadScripturePlaybackDock` 的 LoopMode 一致：
/// off → chapter（单章循环）→ all（顺延整卷）→ off。
/// 播放坞的循环键三档（Josh 2026-09-11）：
/// `chapter` 重复本章、`book` 重复本书（读到本书末回到第 1 章）、`forward` 继续往前（默认）。
/// `forward` 下如果在读经计划流里就跟计划池走，否则顺到下一章。
enum LoopMode: String, CaseIterable {
    case forward, chapter, book

    var next: LoopMode {
        switch self {
        case .forward: return .chapter
        case .chapter: return .book
        case .book: return .forward
        }
    }

    var symbol: String {
        self == .chapter ? "repeat.1" : "repeat"
    }

    /// 循环键上的小角标：本章「1」、本书「卷」、继续往前不标
    var badge: String? {
        switch self {
        case .chapter: return "1"
        case .book: return "B"
        case .forward: return nil
        }
    }
}

@MainActor
final class ChapterAudioPlayer: ObservableObject {
    @Published private(set) var isPlaying = false
    @Published private(set) var isLoading = false
    @Published private(set) var currentTime: Double = 0
    @Published private(set) var duration: Double = 0
    @Published private(set) var errorMessage: String?
    @Published var rate: Float = 1.0 {
        didSet { if isPlaying { player?.rate = rate } }
    }
    @Published var loopMode: LoopMode = .forward
    /// 被来电之类打断时置位：停播但不清「想听」的意图，打断结束才续播。
    /// 对应 RN 版 `shellAudioInterruption.ts`，那边要靠原生发 DeviceEventEmitter 事件桥回 JS。
    @Published private(set) var interrupted = false
    /// 跟读高亮：当前正在朗读的节号
    @Published private(set) var activeVerse: Int?
    /// 跟读高亮：当前节内的朗读进度（0…1）。时间轴只精确到节，靠它再插值到句。
    @Published private(set) var activeVerseProgress: Double = 0
    /// 睡眠定时：到期时刻；nil = 未设。到期只暂停不停止，与 RN 版 SleepTimerFired
    /// （wantPlaying=false, userPaused=true）一致。
    @Published private(set) var sleepDeadline: Date?
    private var sleepTimer: Timer?

    /// 当前装载的章，用于避免重复装载
    private(set) var loadedKey: String?

    private var player: AVPlayer?
    private var timeObserver: Any?
    private var endObserver: NSObjectProtocol?
    private var statusObserver: NSKeyValueObservation?

    /// 供锁屏 / 控制中心显示与下一章跳转
    var nowPlayingTitle: String = ""
    var onSkipNext: (() -> Void)?
    /// 不循环时一章播完：读经计划流靠它顺到下一章
    var onFinished: (() -> Void)?

    struct QueuedChapter {
        let url: URL
        let key: String
        let title: String
        let translationId: String
        let bookId: String
        let chapter: Int
    }

    private(set) var pendingQueue: [QueuedChapter] = []

    func setQueue(_ items: [QueuedChapter]) {
        pendingQueue = items
    }

    func dequeueNext() -> QueuedChapter? {
        guard !pendingQueue.isEmpty else { return nil }
        return pendingQueue.removeFirst()
    }

    var progress: Double {
        duration > 0 ? min(1, max(0, currentTime / duration)) : 0
    }

    /// 用户点过播放：开章时预载会短暂 loading，没点播放前不该转圈（RN 开章不转）
    @Published private(set) var wantsPlayback = false
    /// 首次播放正在后台拉取时间轴资料
    @Published private(set) var isPreparingFirstTimeData = false
    /// 播放位置回调（累计听读时长：RN useFollowNativeProgress → noteScriptureListenProgress）
    var onProgress: ((Double, Bool) -> Void)?
    private var timingDB = VerseTimingDatabase()
    private var timings: [VerseTiming] = []
    private(set) var loadedTranslationId: String = ""
    private(set) var loadedBookId: String = ""
    private(set) var loadedChapter: Int = 0

    /// 开播前先让别的播放器（音乐）停下：两个播放器不能同时出声
    var onWillPlay: (() -> Void)?
    /// 朗读停下来（暂停 / 播完 / 换章卸载）时通知壳：音乐可以把音量还原
    var onStopped: (() -> Void)?

    init() {
        observeInterruptions()
        AudioSessionPolicy.register { [weak self] in self?.isPlaying ?? false }
    }

    deinit {
        if let timeObserver { player?.removeTimeObserver(timeObserver) }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
    }

    /// 后台播放靠这一句 —— .playback 类别允许锁屏与切后台后继续出声
    private func configureSession() {
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
        } catch {
            errorMessage = SiteCopy.f("native.audioSessionFailed", ["error": error.localizedDescription])
        }
    }

    /// 来电 / 闹钟 / 其他 App 抢占音频
    private func observeInterruptions() {
        NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(), queue: .main
        ) { [weak self] note in
            Task { @MainActor in
                guard let self,
                      let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                      let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
                switch type {
                case .began:
                    self.interrupted = true
                    if self.isPlaying {
                        self.player?.pause()
                        self.isPlaying = false
                        self.updateNowPlaying()
                    }
                case .ended:
                    self.interrupted = false
                    let opts = (note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt)
                        .map(AVAudioSession.InterruptionOptions.init(rawValue:)) ?? []
                    // 只有系统说可以续播、且用户本来就想听，才自动恢复
                    if opts.contains(.shouldResume), self.wantsPlayback {
                        self.resume()
                    }
                @unknown default:
                    break
                }
            }
        }

        // 耳机拔出：系统建议暂停，别外放吵到人
        NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance(), queue: .main
        ) { [weak self] note in
            Task { @MainActor in
                guard let self,
                      let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
                      AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable
                else { return }
                self.pause()
            }
        }
    }

    /// 装载一章。同一章重复调用不重新装载，只切换播放态。
    /// YouVersion 译本：先问代理拿 mp3，这段时间按「装载中」显示；若 `autoPlay` 为真（如锁屏顺章），保持 `wantsPlayback = true`
    func beginResolving(key: String, title: String, autoPlay: Bool = false) {
        if loadedKey == key {
            if autoPlay { wantsPlayback = true }
            return
        }
        teardown()
        loadedKey = key
        nowPlayingTitle = title
        wantsPlayback = autoPlay
        errorMessage = nil
        isLoading = true
        currentTime = 0
        duration = 0
        activeVerse = nil
        activeVerseProgress = 0
    }

    /// 代理没拿到地址
    func failResolving(key: String) {
        guard loadedKey == key else { return }
        isLoading = false
        errorMessage = SiteCopy.t("native.audioLoadFailed")
    }

    /// [resolved]：beginResolving 之后拿到了真地址，同一个 key 也要装；若 `autoPlay` 为真则直接无缝起播（不依赖前台 SwiftUI onChange）
    func load(url: URL, key: String, title: String,
              translationId: String = "", bookId: String = "", chapter: Int = 0, resolved: Bool = false, autoPlay: Bool = false) {
        if loadedKey == key && !(resolved && player == nil) {
            if autoPlay {
                if duration > 0 && currentTime >= duration - 0.05 { seek(to: 0) }
                resume()
            }
            return
        }
        let resumeAfter = autoPlay || (resolved && wantsPlayback)
        teardown()
        wantsPlayback = resumeAfter

        loadedKey = key
        loadedTranslationId = translationId
        loadedBookId = bookId
        loadedChapter = chapter
        nowPlayingTitle = title
        if timingDB == nil, VerseTimingsDownloader.isInstalled {
            timingDB = VerseTimingDatabase()
        }
        timings = bookId.isEmpty ? [] : (timingDB?.timings(
            translationId: translationId, bookId: bookId, chapter: chapter) ?? [])
        activeVerse = nil
        activeVerseProgress = 0
        errorMessage = nil
        isLoading = true
        currentTime = 0
        duration = 0

        // fhl.net 需要这个 UA，与 RN 版 StreamPlayer 一致；命中本地磁盘缓存时 0ms 直读
        let ua = "AskBible.me/1.0 (iOS AVPlayer)"
        let item = AudioFastStart.shared.makePlayerItem(url: url, userAgent: ua, forwardBufferDuration: 1.2)
        if AudioFastStart.shared.cachedFileURL(for: url) != nil {
            isLoading = false
        }
        let avPlayer = AVPlayer(playerItem: item)
        avPlayer.automaticallyWaitsToMinimizeStalling = true
        player = avPlayer
        if resumeAfter {
            resume()
            AudioFastStart.shared.cacheInBackgroundIfEligible(url: url, userAgent: ua)
        } else {
            AudioFastStart.shared.warmHeadRange(url: url, userAgent: ua)
        }

        statusObserver = item.observe(\.status, options: [.new]) { [weak self] item, _ in
            Task { @MainActor in
                guard let self else { return }
                switch item.status {
                case .readyToPlay:
                    self.isLoading = false
                    let d = item.duration.seconds
                    self.duration = d.isFinite && d > 0 ? d : 0
                    self.updateNowPlaying()
                case .failed:
                    self.isLoading = false
                    self.errorMessage = item.error?.localizedDescription ?? SiteCopy.t("native.audioLoadFailed")
                    self.isPlaying = false
                default:
                    break
                }
            }
        }

        timeObserver = avPlayer.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.25, preferredTimescale: 600), queue: .main
        ) { [weak self] time in
            Task { @MainActor in
                guard let self else { return }
                let t = time.seconds.isFinite ? time.seconds : 0
                self.currentTime = t
                self.onProgress?(t, self.isPlaying)
                let hit = VerseTimingLookup.activeVerseProgress(at: t, in: self.timings)
                if hit?.verse != self.activeVerse { self.activeVerse = hit?.verse }
                let progress = hit?.progress ?? 0
                // 0.02 的死区：0.25s 一跳，句的切换只在跨过阈值时才重画
                if abs(progress - self.activeVerseProgress) > 0.02 { self.activeVerseProgress = progress }
                if self.duration == 0, let d = self.player?.currentItem?.duration.seconds,
                   d.isFinite, d > 0 {
                    self.duration = d
                }
            }
        }

        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                switch self.loopMode {
                case .chapter:
                    // 单章循环：回到开头继续，不动章号
                    self.seek(to: 0)
                    self.resume()
                case .book, .forward:
                    // 往下走由壳决定：计划流跟计划池，否则下一章；本书循环读到末章回本书第 1 章
                    self.currentTime = self.duration
                    let prevKey = self.loadedKey
                    (self.onFinished ?? self.onSkipNext)?()
                    if self.loadedKey == prevKey {
                        self.wantsPlayback = false
                        self.isPlaying = false
                        self.updateNowPlaying()
                        self.onStopped?()
                    }
                }
            }
        }
    }

    func toggle() {
        isPlaying ? pause() : resume()
    }

    /// 用户点播放不看 `interrupted`（iOS 常不发「打断结束」，之前会把播放键点死；RN 只挡后台自动续播）
    func resume() {
        wantsPlayback = true
        if timingDB == nil, VerseTimingDatabase.scope(for: loadedTranslationId) != nil {
            if VerseTimingsDownloader.isInstalled {
                timingDB = VerseTimingDatabase()
                if !loadedBookId.isEmpty {
                    timings = timingDB?.timings(translationId: loadedTranslationId, bookId: loadedBookId, chapter: loadedChapter) ?? []
                }
            } else {
                isPreparingFirstTimeData = true
                VerseTimingsDownloader.shared.downloadIfNeeded { [weak self] in
                    Task { @MainActor in
                        guard let self else { return }
                        self.isPreparingFirstTimeData = false
                        self.timingDB = VerseTimingDatabase()
                        if !self.loadedBookId.isEmpty {
                            self.timings = self.timingDB?.timings(
                                translationId: self.loadedTranslationId,
                                bookId: self.loadedBookId,
                                chapter: self.loadedChapter
                            ) ?? []
                        }
                    }
                }
            }
        }
        guard player != nil else { return }  // 还在问代理拿地址：记住意图，拿到后自动起播
        interrupted = false
        onWillPlay?()
        // 朗读是 spokenAudio；音乐播放器会把 mode 改成 default，回来时改回去
        configureSession()
        try? AVAudioSession.sharedInstance().setActive(true)
        RemoteControlHub.shared.claim(self)
        player?.rate = rate
        isPlaying = true
        updateNowPlaying()
    }

    /// 回到前台：被打断停掉但还想播的，续上（RN tryResumeScriptureAfterInterruption；iOS 常不发「打断结束」）
    func recoverAfterInterruption() {
        guard wantsPlayback, !isPlaying, player != nil else { return }
        resume()
    }

    func pause() {
        wantsPlayback = false
        player?.pause()
        isPlaying = false
        updateNowPlaying()
        onStopped?()
    }

    func cycleLoop() {
        loopMode = loopMode.next
    }

    /// 与 RN 版 musicCopy 的档位一致：30m / 60m
    static let sleepOptionsMinutes = [30, 60]

    func setSleepTimer(minutes: Int?) {
        sleepTimer?.invalidate()
        sleepTimer = nil
        guard let minutes, minutes > 0 else { sleepDeadline = nil; return }
        let deadline = Date().addingTimeInterval(TimeInterval(minutes * 60))
        sleepDeadline = deadline
        // iOS 上播放中 App 不会被冻结（后台音频会话），一个 Timer 就够准；
        // RN Android 侧要 Handler + AlarmManager 双路，这里不需要。
        sleepTimer = Timer.scheduledTimer(withTimeInterval: deadline.timeIntervalSinceNow, repeats: false) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.sleepDeadline = nil
                self.pause()
            }
        }
    }

    var sleepRemainingLabel: String? {
        guard let d = sleepDeadline else { return nil }
        let s = max(0, Int(d.timeIntervalSinceNow.rounded()))
        return String(format: "%d:%02d", s / 60, s % 60)
    }

    func seek(to seconds: Double) {
        let clamped = duration > 0 ? min(max(0, seconds), duration) : max(0, seconds)
        player?.seek(to: CMTime(seconds: clamped, preferredTimescale: 600))
        currentTime = clamped
        let hit = VerseTimingLookup.activeVerseProgress(at: clamped, in: timings)
        activeVerse = hit?.verse
        activeVerseProgress = hit?.progress ?? 0
        updateNowPlaying()
    }

    /// 有没有这一章的跟读时间轴（没有就不显示高亮）
    var hasTimings: Bool { !timings.isEmpty }

    func cycleRate() {
        // 与 RN 版 scripture-speed 档位一致
        let steps: [Float] = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0]
        let i = steps.firstIndex(of: rate) ?? 1
        rate = steps[(i + 1) % steps.count]
    }

    private func updateNowPlaying() {
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: nowPlayingTitle,
            MPMediaItemPropertyArtist: "AskBible",
            MPNowPlayingInfoPropertyElapsedPlaybackTime: currentTime,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? Double(rate) : 0,
        ]
        if duration > 0 { info[MPMediaItemPropertyPlaybackDuration] = duration }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func teardown() {
        if let timeObserver { player?.removeTimeObserver(timeObserver) }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
        statusObserver?.invalidate()
        timeObserver = nil
        endObserver = nil
        statusObserver = nil
        player?.pause()
        player = nil
        isPlaying = false
    }

    /// 秒 → m:ss，与播放坞的时间标签一致
    static func timeLabel(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "\u{2014}:\u{2014}" }
        let total = Int(seconds.rounded())
        return String(format: "%d:%02d", total / 60, total % 60)
    }
}

extension ChapterAudioPlayer: RemotePlayable {
    func remotePlay() { resume() }
    func remotePause() { pause() }
    func remoteToggle() { toggle() }
    func remoteNext() { onSkipNext?() }
    /// 朗读没有「上一章」的远程语义，上一曲键回到本章开头
    func remotePrevious() { seek(to: 0) }
    func remoteSeek(to seconds: Double) { seek(to: seconds) }
}

/// 整章朗读时间轴库（`verse-timings.sqlite`）首次播放按需下载器。
final class VerseTimingsDownloader: NSObject, URLSessionDownloadDelegate {
    static let shared = VerseTimingsDownloader()
    private static var r2URL: URL { URL(string: Endpoints.mediaBase + "/bible/verse-timings.sqlite")! }
    static var localFileURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("verse-timings.sqlite")
    }
    static var isInstalled: Bool { PackStore.isValidSQLiteFile(localFileURL) }

    private let lock = NSLock()
    private var downloading = false
    private var callbacks: [() -> Void] = []
    private lazy var session: URLSession = URLSession(configuration: .default, delegate: self, delegateQueue: nil)

    func downloadIfNeeded(_ onReady: (() -> Void)?) {
        if Self.isInstalled {
            onReady?()
            return
        }
        lock.lock()
        if let onReady { callbacks.append(onReady) }
        guard !downloading else { lock.unlock(); return }
        downloading = true
        lock.unlock()
        session.downloadTask(with: Self.r2URL).resume()
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        if let http = downloadTask.response as? HTTPURLResponse, (200...299).contains(http.statusCode) {
            try? PackStore.installSQLiteAtomically(from: location, to: Self.localFileURL)
        }
        finish()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if error != nil { finish() }
    }

    private func finish() {
        lock.lock()
        downloading = false
        let cbs = callbacks
        callbacks.removeAll()
        lock.unlock()
        if Self.isInstalled {
            DispatchQueue.main.async { cbs.forEach { $0() } }
        }
    }
}
