import AVFoundation
import CryptoKit
import Foundation

/// iOS 音频极速首响与本地 LRU 磁盘缓存底座：
/// 1. 压缩 `AVPlayerItem.preferredForwardBufferDuration`（默认 0 由系统保守缓冲 3–6 秒，压至 1.2s 首包即响）；
/// 2. 256MB 本地磁盘缓存（`Caches/AskBibleAudioCache`）：已听过的金句、整章朗读与灵修音频下次打开走本地 `file://` `0ms` 秒响，
///    且对 R2 多候选域（`media.askbible.me` / `r2.dev`）共享同一对象缓存键；
/// 3. 对 20–30MB 长音乐支持 64KB Range 连接预热，不占满带宽即可提前建好 HTTP/2 TLS 并唤醒边缘缓存。
final class AudioFastStart: @unchecked Sendable {
    static let shared = AudioFastStart()

    private let maxCacheBytes: Int64 = 256 * 1024 * 1024
    /// 单文件 <= 8MB（金句 ~40KB、整章朗读 1–4MB、灵修音频）完整落盘缓存；超大音乐文件只预热连接与首段分片
    private let maxFullCacheFileBytes: Int64 = 8 * 1024 * 1024
    private let lock = NSLock()
    private var inFlight = Set<String>()
    private var warmedConnections = Set<String>()
    private let cacheDir: URL

    private init() {
        let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
        let dir = base.appendingPathComponent("AskBibleAudioCache", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.cacheDir = dir
    }

    /// 创建经过首响加速调优的 `AVPlayerItem`；若本地磁盘已缓存完整文件则直接走本地 `file://` 秒开。
    func makePlayerItem(url: URL, userAgent: String, forwardBufferDuration: TimeInterval = 1.2) -> AVPlayerItem {
        let playURL = cachedFileURL(for: url) ?? url
        let asset: AVURLAsset
        if playURL.isFileURL {
            asset = AVURLAsset(url: playURL)
        } else {
            asset = AVURLAsset(url: playURL, options: [
                "AVURLAssetHTTPHeaderFieldsKey": ["User-Agent": userAgent]
            ])
        }
        let item = AVPlayerItem(asset: asset)
        if !playURL.isFileURL {
            item.preferredForwardBufferDuration = forwardBufferDuration
        }
        return item
    }

    /// 查询本地已落盘的缓存文件（命中即 `0ms` 本地起播）
    func cachedFileURL(for url: URL) -> URL? {
        if url.isFileURL { return url }
        let file = targetFileURL(for: url)
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: file.path),
              let size = attrs[.size] as? NSNumber,
              size.int64Value > 1024 else {
            return nil
        }
        // 更新访问修改时间供 LRU 淘汰判断
        try? FileManager.default.setAttributes([.modificationDate: Date()], ofItemAtPath: file.path)
        return file
    }

    /// 后台静默缓存中小型音频（金句 / 整章 / 灵修）；若超过阈值则自动退化为仅预热首段 64KB
    func cacheInBackgroundIfEligible(url: URL, userAgent: String) {
        guard !url.isFileURL, cachedFileURL(for: url) == nil else { return }
        let key = canonicalKey(for: url)
        lock.lock()
        let inserted = inFlight.insert(key).inserted
        lock.unlock()
        guard inserted else { return }

        let dest = targetFileURL(for: url)
        let maxBytes = maxFullCacheFileBytes
        Task.detached(priority: .utility) { [weak self] in
            defer {
                self?.lock.lock()
                self?.inFlight.remove(key)
                self?.lock.unlock()
            }
            var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
            req.setValue(userAgent, forHTTPHeaderField: "User-Agent")
            guard let (tmpURL, resp) = try? await URLSession.shared.download(for: req),
                  let http = resp as? HTTPURLResponse,
                  (200...299).contains(http.statusCode) else { return }
            let size = ((try? FileManager.default.attributesOfItem(atPath: tmpURL.path))?[.size] as? NSNumber)?.int64Value ?? 0
            guard size > 1024, size <= maxBytes else {
                try? FileManager.default.removeItem(at: tmpURL)
                return
            }
            try? FileManager.default.removeItem(at: dest)
            if (try? FileManager.default.moveItem(at: tmpURL, to: dest)) != nil {
                self?.pruneIfNeeded()
            } else {
                try? FileManager.default.removeItem(at: tmpURL)
            }
        }
    }

    /// 预热下一首大体积音乐或下一章的连接与首段 64KB（HTTP Range 206），不拉整首大文件
    func warmHeadRange(url: URL?, userAgent: String) {
        guard let url, !url.isFileURL else { return }
        if cachedFileURL(for: url) != nil { return }
        let key = canonicalKey(for: url)
        lock.lock()
        let shouldWarm = warmedConnections.insert(key).inserted
        lock.unlock()
        guard shouldWarm else { return }

        Task.detached(priority: .utility) {
            var req = URLRequest(url: url, timeoutInterval: 10)
            req.setValue(userAgent, forHTTPHeaderField: "User-Agent")
            req.setValue("bytes=0-65535", forHTTPHeaderField: "Range")
            _ = try? await URLSession.shared.data(for: req)
        }
    }

    private func canonicalKey(for url: URL) -> String {
        let raw = url.absoluteString
        for host in Endpoints.allHosts(.media) where raw.hasPrefix(host) {
            return "r2-media://" + raw.dropFirst(host.count)
        }
        return raw
    }

    private func targetFileURL(for url: URL) -> URL {
        let key = canonicalKey(for: url)
        let digest = SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined()
        let ext = url.pathExtension.isEmpty ? "mp3" : url.pathExtension.lowercased()
        return cacheDir.appendingPathComponent("\(digest).\(ext)")
    }

    private func pruneIfNeeded() {
        let fm = FileManager.default
        guard let urls = try? fm.contentsOfDirectory(
            at: cacheDir,
            includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey],
            options: [.skipsHiddenFiles]
        ) else { return }

        var entries: [(url: URL, size: Int64, mtime: Date)] = []
        var total: Int64 = 0
        for u in urls {
            guard let vals = try? u.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey]),
                  let sz = vals.fileSize else { continue }
            let size64 = Int64(sz)
            total += size64
            entries.append((u, size64, vals.contentModificationDate ?? .distantPast))
        }
        guard total > maxCacheBytes else { return }
        entries.sort { $0.mtime < $1.mtime }
        for item in entries where total > (maxCacheBytes * 8 / 10) {
            if (try? fm.removeItem(at: item.url)) != nil {
                total -= item.size
            }
        }
    }
}
