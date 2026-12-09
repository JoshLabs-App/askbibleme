import AVFoundation
import Combine
import MediaPlayer

/// 音乐页播放器。曲库是 MusicCatalog（内置 5 首 + R2 点播），队列 = 当前专辑的全部曲目。
///
/// 与整章朗读的 ChapterAudioPlayer 是两个独立播放器（RN 版是一个 shell 播放器切模式）；
/// 互斥靠 `onWillPlay` 由 RootView 接线，锁屏命令靠 RemoteControlHub 路由。
/// 专辑规则（循环 / 音量 / 睡眠定时联动 / 起播曲）见 MusicAlbumRules，与 RN 的 useMusicHomeAlbum 一致。
@MainActor
final class MusicPlayer: ObservableObject {
    @Published private(set) var catalogTracks: [MusicTrack]
    @Published private(set) var album: String
    /// 当前曲在 `catalogTracks` 里的下标
    @Published private(set) var trackIndex: Int
    @Published private(set) var isPlaying = false
    @Published private(set) var isLoading = false
    @Published private(set) var currentTime: Double = 0
    @Published private(set) var duration: Double = 0
    @Published private(set) var errorMessage: String?
    @Published private(set) var repeatMode: MusicRepeatMode
    @Published private(set) var interrupted = false
    @Published private(set) var sleepDeadline: Date?
    /// 用户选的睡眠档位（0 = 未设），切专辑的联动规则要看它
    private var sleepMinutes = 0
    private var sleepTimer: Timer?

    /// 开播前先让别的播放器（整章朗读）停下
    var onWillPlay: (() -> Void)?

    private var player: AVPlayer?
    private var timeObserver: Any?
    private var endObserver: NSObjectProtocol?
    private var statusObserver: NSKeyValueObservation?
    private var loadedId: String?
    private var wantsPlayback = false
    private var shuffleBagStore: MusicShuffleBagStore!
    private let defaults: UserDefaults
    private var restoreOnOpen = false
    private var pendingSeek: Double?
    private var seekGeneration = 0
    private var lastSaveAt = Date.distantPast
    private var gain: Float = 1
    /// 读经朗读在放时音乐压到 30%（Josh 2026-09-11「读圣经时音乐降到主线程的 30%」）
    private(set) var ducked = false
    private var effectiveGain: Float { ducked ? gain * 0.3 : gain }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let tracks = Self.loadPackTracks() ?? MusicCatalog.tracks
        self.catalogTracks = tracks
        let bagStore = MusicShuffleBagStore(defaults: defaults)
        self.shuffleBagStore = bagStore
        let defaultAlbum = MusicCatalog.defaultAlbum
        let quietIds = tracks.filter { $0.album == defaultAlbum }.map(\.id)
        let pickedId = bagStore.advance(album: defaultAlbum, trackIds: quietIds, wrap: true)
        let pickedIndex = pickedId.flatMap { id in tracks.firstIndex { $0.id == id } }
            ?? tracks.firstIndex { $0.album == defaultAlbum }
            ?? 0
        album = defaultAlbum
        trackIndex = pickedIndex
        repeatMode = MusicAlbumRules.defaultRepeatMode(defaultAlbum) ?? .all
        gain = MusicAlbumRules.defaultGain(defaultAlbum)
        currentTime = 0
        restoreOnOpen = false
        defaults.removeObject(forKey: MusicResumeState.storageKey)
        observeInterruptions()
        AudioSessionPolicy.register { [weak self] in self?.isPlaying ?? false }
    }

    private struct PackCompanionJSON: Decodable {
        struct RawTrack: Decodable {
            let id: String
            let title: TitleValue
            let artist: TitleValue?
            let src: String
            let durationSec: Int?
            let tags: [String]?
            let remark: String?
            let bundled: Bool?
        }
        enum TitleValue: Decodable {
            case plain(String)
            case localized(zhCN: String?, en: String?)

            init(from decoder: Decoder) throws {
                let c = try decoder.singleValueContainer()
                if let s = try? c.decode(String.self) {
                    self = .plain(s)
                    return
                }
                let dict = (try? c.decode([String: String].self)) ?? [:]
                self = .localized(zhCN: dict["zh-CN"], en: dict["en"])
            }

            var zhText: String {
                switch self {
                case .plain(let s): return s
                case .localized(let zh, let en): return (zh?.isEmpty == false ? zh : en) ?? ""
                }
            }
            var enText: String {
                switch self {
                case .plain(let s): return s
                case .localized(let zh, let en): return (en?.isEmpty == false ? en : zh) ?? ""
                }
            }
        }
        let audioTracks: [RawTrack]?
    }

    static func loadPackTracks() -> [MusicTrack]? {
        guard let resolved = AppPackStore.shared.resolveFile(relativePath: "api-static/music-companion.json"),
              let decoded = try? JSONDecoder().decode(PackCompanionJSON.self, from: resolved.data),
              let rawTracks = decoded.audioTracks,
              !rawTracks.isEmpty else {
            return nil
        }
        let parsed: [MusicTrack] = rawTracks.compactMap { row in
            let id = row.id.trimmingCharacters(in: .whitespacesAndNewlines)
            let src = row.src.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !id.isEmpty, !src.isEmpty else { return nil }
            let rawTag = row.tags?.first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let rawRemark = row.remark?
                .replacingOccurrences(of: "专辑：", with: "")
                .replacingOccurrences(of: "专辑:", with: "")
                .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let albumName = MusicAlbumRules.normalize(!rawTag.isEmpty ? rawTag : rawRemark)
            let titleZh = row.title.zhText.trimmingCharacters(in: .whitespacesAndNewlines)
            let titleEn = row.title.enText.trimmingCharacters(in: .whitespacesAndNewlines)
            let artistName = row.artist?.zhText.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return MusicTrack(
                id: id,
                title: titleZh.isEmpty ? id : titleZh,
                titleEn: titleEn.isEmpty ? (titleZh.isEmpty ? id : titleZh) : titleEn,
                artist: artistName,
                album: albumName,
                src: src,
                durationSec: max(0, row.durationSec ?? 0),
                bundled: row.bundled ?? false
            )
        }
        return parsed.isEmpty ? nil : parsed
    }

    /// 热更包切换后刷新原生曲库（保留正在播放中的直传曲目不中断）
    func reloadCatalogFromPack() {
        let currentTrack = track
        var nextTracks = Self.loadPackTracks() ?? MusicCatalog.tracks
        if let activeId = loadedId ?? currentTrack?.id {
            if let existingIdx = nextTracks.firstIndex(where: { $0.id == activeId }) {
                catalogTracks = nextTracks
                trackIndex = existingIdx
                return
            }
            if let currentTrack {
                nextTracks.append(currentTrack)
                catalogTracks = nextTracks
                trackIndex = nextTracks.count - 1
                return
            }
        }
        catalogTracks = nextTracks
        if !catalogTracks.indices.contains(trackIndex) {
            trackIndex = catalogTracks.firstIndex { $0.album == album } ?? 0
        }
    }

    deinit {
        if let timeObserver { player?.removeTimeObserver(timeObserver) }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
    }

    // MARK: 队列

    /// 当前专辑的全部曲目（全曲库下标）
    var queue: [Int] {
        catalogTracks.indices.filter { catalogTracks[$0].album == album }
    }

    private func albumTrackIds(_ targetAlbum: String) -> [String] {
        catalogTracks.filter { $0.album == targetAlbum }.map(\.id)
    }

    private func index(forTrackId id: String?) -> Int? {
        guard let id else { return nil }
        return catalogTracks.firstIndex { $0.id == id }
    }

    var track: MusicTrack? {
        catalogTracks.indices.contains(trackIndex) ? catalogTracks[trackIndex] : nil
    }

    var nextTrack: MusicTrack? {
        let nextId = shuffleBagStore.peekNext(album: album, trackIds: albumTrackIds(album))
        return index(forTrackId: nextId).map { catalogTracks[$0] }
    }

    /// 还没探到真实时长前先用曲库元数据，进度条右侧不闪「—:—」
    var displayDuration: Double {
        duration > 0 ? duration : Double(track?.durationSec ?? 0)
    }

    var progress: Double {
        let d = displayDuration
        return d > 0 ? min(1, max(0, currentTime / d)) : 0
    }

    // MARK: 专辑

    /// 切专辑（RN useMusicHomeAlbum.selectAlbum）：换循环模式、联动睡眠定时、换音量、
    /// 跳到该专辑起播曲；正在播就接着播，不然停在暂停态。
    /// 读经朗读开始 / 结束时由壳调用：压低或还原音乐音量
    func setDucked(_ on: Bool) {
        guard ducked != on else { return }
        ducked = on
        player?.volume = effectiveGain
    }

    func selectAlbum(_ raw: String) {
        let next = MusicAlbumRules.normalize(raw)
        guard next != album else { return }
        album = next
        if let mode = MusicAlbumRules.defaultRepeatMode(next) { repeatMode = mode }
        gain = MusicAlbumRules.defaultGain(next)
        player?.volume = effectiveGain
        if track?.album == next { return }
        let ids = albumTrackIds(next)
        let pickedId = shuffleBagStore.advance(album: next, trackIds: ids, wrap: true)
        if let idx = index(forTrackId: pickedId) ?? queue.first {
            play(index: idx, autoPlay: isPlaying || wantsPlayback)
        }
    }

    // MARK: 传输

    /// 音乐页播放键（RN resolveMusicPageToggleAction）：
    /// 正在播且当前曲就在选中专辑 → 暂停；否则在选中专辑里起播（当前曲在专辑内就接着它）。
    func toggle() {
        if isPlaying || wantsPlayback, track?.album == album { pause(); return }
        if let t = track, t.album == album {
            if loadedId == t.id { resume() } else { play(index: trackIndex, autoPlay: true) }
            return
        }
        let ids = albumTrackIds(album)
        let pickedId = shuffleBagStore.advance(album: album, trackIds: ids, wrap: true)
        if let idx = index(forTrackId: pickedId) ?? queue.first {
            play(index: idx, autoPlay: true)
        }
    }

    func next() {
        let ids = albumTrackIds(album)
        guard ids.count > 1,
              let nextId = shuffleBagStore.advance(album: album, trackIds: ids, wrap: true),
              let n = index(forTrackId: nextId) else {
            seek(to: 0)
            return
        }
        play(index: n, autoPlay: isPlaying || wantsPlayback)
    }

    func previous() {
        // 与常见播放器一致：播过 3 秒先回本曲开头
        if currentTime > 3 { seek(to: 0); return }
        let ids = albumTrackIds(album)
        guard ids.count > 1,
              let prevId = shuffleBagStore.retreat(album: album, trackIds: ids),
              let p = index(forTrackId: prevId) else {
            seek(to: 0)
            return
        }
        play(index: p, autoPlay: isPlaying || wantsPlayback)
    }

    func select(index: Int) {
        guard catalogTracks.indices.contains(index) else { return }
        let target = catalogTracks[index]
        album = MusicAlbumRules.normalize(target.album)
        shuffleBagStore.syncSelected(album: album, trackIds: albumTrackIds(album), selectedId: target.id)
        play(index: index, autoPlay: true)
    }

    /// 供统一内核直传任意曲目 URL/元数据时直接播放（新歌/新专辑无需发原生版即可上线）
    func playDirect(url: URL, title: String, artist: String = "", album targetAlbum: String? = nil, trackId: String? = nil) {
        let resolvedAlbum = MusicAlbumRules.normalize(targetAlbum ?? self.album)
        let cleanId = (trackId?.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap { $0.isEmpty ? nil : $0 }
            ?? "direct-\(abs(url.absoluteString.hashValue))"
        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let finalTitle = cleanTitle.isEmpty ? (track?.localizedTitle ?? "AskBible") : cleanTitle

        if let existingIdx = catalogTracks.firstIndex(where: { $0.id == cleanId }),
           catalogTracks[existingIdx].src == url.absoluteString {
            select(index: existingIdx)
            return
        }

        let item = MusicTrack(
            id: cleanId,
            title: finalTitle,
            titleEn: finalTitle,
            artist: artist.trimmingCharacters(in: .whitespacesAndNewlines),
            album: resolvedAlbum,
            src: url.absoluteString,
            durationSec: 0,
            bundled: false
        )
        if let existingIdx = catalogTracks.firstIndex(where: { $0.id == cleanId }) {
            catalogTracks[existingIdx] = item
            loadedId = nil
            select(index: existingIdx)
        } else {
            catalogTracks.append(item)
            select(index: catalogTracks.count - 1)
        }
    }

    func toggleRepeatOne() { repeatMode = repeatMode == .one ? .off : .one; saveResume() }
    func toggleRepeatAll() { repeatMode = repeatMode == .all ? .off : .all; saveResume() }

    /// 装载并（可选）起播某一首
    func play(index: Int, autoPlay: Bool) {
        guard catalogTracks.indices.contains(index) else { return }
        let t = catalogTracks[index]
        let position = index == trackIndex ? currentTime : 0
        trackIndex = index
        if loadedId != t.id { load(t, position: position) }
        if autoPlay { resume() }
        else { wantsPlayback = false; saveResume() }
    }

    private func load(_ t: MusicTrack, position: Double) {
        teardown()
        loadedId = t.id
        errorMessage = nil
        currentTime = MusicResumeState.position(position, duration: 0)
        pendingSeek = currentTime > 0 ? currentTime : nil
        duration = 0
        guard let url = MusicAudioSource.url(for: t) else {
            errorMessage = SiteCopy.t("native.trackNoSource")
            return
        }
        let item = AudioFastStart.shared.makePlayerItem(
            url: url,
            userAgent: MusicAudioSource.userAgent,
            forwardBufferDuration: 1.2
        )
        isLoading = !url.isFileURL && AudioFastStart.shared.cachedFileURL(for: url) == nil
        let avPlayer = AVPlayer(playerItem: item)
        avPlayer.automaticallyWaitsToMinimizeStalling = true
        avPlayer.volume = effectiveGain
        player = avPlayer
        if let nxt = nextTrack, !nxt.bundled, let nextURL = MusicAudioSource.url(for: nxt) {
            AudioFastStart.shared.warmHeadRange(url: nextURL, userAgent: MusicAudioSource.userAgent)
        }

        statusObserver = item.observe(\.status, options: [.new]) { [weak self] item, _ in
            Task { @MainActor in
                guard let self, self.player?.currentItem === item else { return }
                switch item.status {
                case .readyToPlay:
                    self.isLoading = false
                    let d = item.duration.seconds
                    self.duration = d.isFinite && d > 0 ? d : 0
                    if let position = self.pendingSeek {
                        self.seek(to: MusicResumeState.position(position, duration: self.duration))
                    }
                    self.updateNowPlaying()
                case .failed:
                    self.isLoading = false
                    self.errorMessage = item.error?.localizedDescription ?? SiteCopy.t("native.musicLoadFailed")
                    self.isPlaying = false
                default:
                    break
                }
            }
        }

        timeObserver = avPlayer.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.25, preferredTimescale: 600), queue: .main
        ) { [weak self, weak avPlayer] time in
            Task { @MainActor in
                guard let self, let avPlayer, self.player === avPlayer, self.pendingSeek == nil else { return }
                self.currentTime = time.seconds.isFinite ? time.seconds : 0
                if self.duration == 0, let d = self.player?.currentItem?.duration.seconds, d.isFinite, d > 0 {
                    self.duration = d
                }
                if Date().timeIntervalSince(self.lastSaveAt) >= 2 { self.saveResume() }
            }
        }

        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.player?.currentItem === item else { return }
                self.handleEnded()
            }
        }
    }

    /// 播完一首：单曲循环回头；整专辑循环洗牌推进（跨轮不连重）；不循环则洗牌到袋尾停下
    private func handleEnded() {
        switch repeatMode {
        case .one:
            seek(to: 0)
            resume()
        case .all:
            let nextId = shuffleBagStore.advance(album: album, trackIds: albumTrackIds(album), wrap: true)
            if let n = index(forTrackId: nextId) {
                play(index: n, autoPlay: true)
            } else {
                seek(to: 0)
                resume()
            }
        case .off:
            let nextId = shuffleBagStore.advance(album: album, trackIds: albumTrackIds(album), wrap: false)
            if let n = index(forTrackId: nextId) {
                play(index: n, autoPlay: true)
            } else {
                isPlaying = false
                wantsPlayback = false
                currentTime = duration
                updateNowPlaying()
                saveResume()
            }
        }
    }

    /// 用户点播放（或打断结束自动续播）：不看 `interrupted` —— 通话 / Siri / 别的 App 抢声道后 iOS 常常不发「打断结束」，
    /// 之前这里 guard 一下就把播放键永久点死了（Josh 真机 2026-09-10「点播放播放不了」）。RN 也只挡后台自动续播，不挡用户点。
    func resume() {
        if player == nil, let track { load(track, position: currentTime) }
        guard player != nil else { return }
        wantsPlayback = true
        interrupted = false
        onWillPlay?()
        AudioSessionPolicy.playback()
        RemoteControlHub.shared.claim(self)
        player?.volume = effectiveGain
        if pendingSeek == nil { player?.play() }
        isPlaying = true
        updateNowPlaying()
        saveResume()
    }

    /// Call after the shell has connected the audio coordination callbacks.
    func restorePlaybackIfNeeded() {
        guard restoreOnOpen else { return }
        restoreOnOpen = false
        resume()
    }

    func saveResume() {
        guard let track else { return }
        let saved = MusicResumeState(trackId: track.id, timeSec: currentTime,
                                    repeatMode: repeatMode.rawValue, wasPlaying: wantsPlayback,
                                    sleepDeadline: sleepDeadline?.timeIntervalSince1970)
        if let data = try? JSONEncoder().encode(saved) {
            defaults.set(data, forKey: MusicResumeState.storageKey)
            lastSaveAt = Date()
        }
    }

    /// 回到前台：被打断停掉但还想播的，续上（RN recoverMusicPlaybackAfterBackground；iOS 常不发「打断结束」）
    func recoverAfterInterruption() {
        guard wantsPlayback, !isPlaying, player != nil else { return }
        resume()
    }

    func pause() {
        wantsPlayback = false
        player?.pause()
        isPlaying = false
        updateNowPlaying()
        saveResume()
    }

    func seek(ratio: Double) {
        let d = displayDuration
        guard d > 0 else { return }
        seek(to: min(1, max(0, ratio)) * d)
    }

    func seek(to seconds: Double) {
        let d = displayDuration
        guard seconds.isFinite else { return }
        let clamped = d > 0 ? min(max(0, seconds), d) : max(0, seconds)
        currentTime = clamped
        seekGeneration += 1
        let generation = seekGeneration
        if let player {
            pendingSeek = clamped
            player.seek(to: CMTime(seconds: clamped, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero) { [weak self, weak player] finished in
                Task { @MainActor in
                    guard let self, let player, self.player === player, self.seekGeneration == generation, finished else { return }
                    self.pendingSeek = nil
                    if self.wantsPlayback { player.play() }
                }
            }
        }
        updateNowPlaying()
        saveResume()
    }

    // MARK: 睡眠定时（与 ChapterAudioPlayer 同一套：到期只暂停）

    func setSleepTimer(minutes: Int?) {
        sleepTimer?.invalidate()
        sleepTimer = nil
        guard let minutes, minutes > 0 else { sleepMinutes = 0; sleepDeadline = nil; saveResume(); return }
        scheduleSleepTimer(deadline: Date().addingTimeInterval(TimeInterval(minutes * 60)))
        saveResume()
    }

    private func scheduleSleepTimer(deadline: Date) {
        sleepMinutes = max(1, Int(ceil(deadline.timeIntervalSinceNow / 60)))
        sleepDeadline = deadline
        sleepTimer = Timer.scheduledTimer(withTimeInterval: deadline.timeIntervalSinceNow, repeats: false) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.sleepDeadline = nil
                self.sleepMinutes = 0
                self.pause()
            }
        }
    }

    var sleepRemainingLabel: String? {
        guard let d = sleepDeadline else { return nil }
        let s = max(0, Int(d.timeIntervalSinceNow.rounded()))
        return String(format: "%d:%02d", s / 60, s % 60)
    }

    // MARK: 系统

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
                    if opts.contains(.shouldResume), self.wantsPlayback { self.resume() }
                @unknown default:
                    break
                }
            }
        }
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

    private func updateNowPlaying() {
        guard let t = track else { return }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: t.localizedTitle,
            MPMediaItemPropertyArtist: t.artist.isEmpty ? AppLocale.current.pick((zh: "寻到", zhTw: "尋到", en: "AskBible")) : t.artist,
            MPMediaItemPropertyAlbumTitle: t.album,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: currentTime,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? 1.0 : 0.0,
        ]
        if displayDuration > 0 { info[MPMediaItemPropertyPlaybackDuration] = displayDuration }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func teardown() {
        seekGeneration += 1
        pendingSeek = nil
        if let timeObserver { player?.removeTimeObserver(timeObserver) }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
        statusObserver?.invalidate()
        timeObserver = nil
        endObserver = nil
        statusObserver = nil
        player?.pause()
        player = nil
        loadedId = nil
        isPlaying = false
    }
}

extension MusicPlayer: RemotePlayable {
    func remotePlay() { resume() }
    func remotePause() { pause() }
    func remoteToggle() { isPlaying ? pause() : resume() }
    func remoteNext() { next() }
    func remotePrevious() { previous() }
    func remoteSeek(to seconds: Double) { seek(to: seconds) }
}
