import AVFoundation
import Combine

/// 首页环境音播放器：一个槽位无缝循环（AVPlayerLooper），音量按槽位增益压平。
/// R2 点播 + 首次播放后缓存到 Caches/ambient-scenes，下次直接吃本地（对应 RN remoteMediaCache）。
/// 不接锁屏控制（RN 也没有）；整章朗读时不停、只压半（「读经混播时继续播并压音量」）。
@MainActor
final class AmbientPlayer: ObservableObject {
    @Published private(set) var slotId: String?
    @Published private(set) var sleepDeadline: Date?
    var isOn: Bool { slotId != nil }
    @Published var volume: Double = 1 {
        didSet { setDucked(ducked) }
    }

    /// 开环境音前的互斥（人声 + 音乐都在时要停音乐），由 RootView 接线
    var onWillPlay: (() -> Void)?

    private var queue: AVQueuePlayer?
    private var looper: AVPlayerLooper?
    private var ducked = false
    private var sleepTimer: Timer?
    private var currentGain: Float = 0.8
    static let duckGain: Float = 0.5

    init() {
        AudioSessionPolicy.register { [weak self] in self?.isOn ?? false }
    }

    private static var cacheDir: URL {
        let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("ambient-scenes", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    private static func resolveRemoteURL(slotId: String, urlString: String?) -> URL? {
        if let raw = urlString?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty {
            if let u = URL(string: raw), let scheme = u.scheme?.lowercased(), let host = u.host, !host.isEmpty {
                let h = host.lowercased()
                if h == "askbible.me" || h == "www.askbible.me" || h == "xd.askbible.me" {
                    let cleaned = String(u.path(percentEncoded: true).drop(while: { $0 == "/" }))
                    return cleaned.isEmpty ? nil : URL(string: Endpoints.mediaBase + "/" + cleaned)
                }
                if scheme == "https" { return u }
                return nil
            }
            let cleaned = String(raw.drop(while: { $0 == "/" }))
            return cleaned.isEmpty ? nil : URL(string: Endpoints.mediaBase + "/" + cleaned)
        }
        return AmbientScenes.remoteURL(id: slotId)
    }

    private static func cacheFileName(slotId: String, preset: AmbientSlot?, remoteURL: URL) -> String {
        if let preset { return preset.file }
        let safeId = slotId.replacingOccurrences(of: "[^a-zA-Z0-9_-]", with: "_", options: .regularExpression)
        let ext = remoteURL.pathExtension.isEmpty ? "mp3" : remoteURL.pathExtension
        let leaf = remoteURL.lastPathComponent.replacingOccurrences(of: "[^a-zA-Z0-9._-]", with: "_", options: .regularExpression)
        if !leaf.isEmpty { return "\(safeId)-\(leaf)" }
        return "\(safeId).\(ext)"
    }

    func toggle() {
        isOn ? stop() : start(slotId: AmbientScenes.defaultSlotId)
    }

    func start(slotId id: String, urlString: String? = nil, title: String? = nil, gain: Float? = nil) {
        let preset = AmbientScenes.slot(id: id)
        guard let remoteURL = Self.resolveRemoteURL(slotId: id, urlString: urlString) else { return }
        let resolvedGain = gain.map { max(0, min(1, $0)) } ?? preset?.gain ?? 0.8
        _ = title
        onWillPlay?()
        teardown()
        slotId = id
        currentGain = resolvedGain
        let local = Self.cacheDir.appendingPathComponent(Self.cacheFileName(slotId: id, preset: preset, remoteURL: remoteURL))
        let cached = FileManager.default.fileExists(atPath: local.path)
        let url = cached ? local : remoteURL
        let item = AVPlayerItem(url: url)
        let q = AVQueuePlayer()
        looper = AVPlayerLooper(player: q, templateItem: item)
        q.volume = resolvedGain * Float(volume) * (ducked ? Self.duckGain : 1)
        queue = q
        AudioSessionPolicy.playback()
        q.play()
        if !cached { cache(remote: remoteURL, to: local) }
    }

    func stop() {
        teardown()
        slotId = nil
    }

    /// 整章朗读时压半，停了恢复
    func setDucked(_ on: Bool) {
        ducked = on
        if slotId != nil {
            queue?.volume = currentGain * Float(volume) * (on ? Self.duckGain : 1)
        }
    }

    func setSleepTimer(minutes: Int?) {
        sleepTimer?.invalidate()
        sleepTimer = nil
        guard let minutes, minutes > 0 else { sleepDeadline = nil; return }
        let deadline = Date().addingTimeInterval(TimeInterval(minutes * 60))
        sleepDeadline = deadline
        sleepTimer = Timer.scheduledTimer(withTimeInterval: deadline.timeIntervalSinceNow, repeats: false) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.sleepDeadline = nil
                self.stop()
            }
        }
    }

    /// 后台把文件下到本机；下次选它不用再等网络
    private func cache(remote: URL, to local: URL) {
        let task = URLSession.shared.downloadTask(with: remote) { tmp, response, _ in
            guard let tmp, let http = response as? HTTPURLResponse, http.statusCode == 200 else { return }
            try? FileManager.default.removeItem(at: local)
            try? FileManager.default.moveItem(at: tmp, to: local)
        }
        task.resume()
    }

    private func teardown() {
        queue?.pause()
        looper?.disableLooping()
        looper = nil
        queue = nil
    }
}
