import Foundation

/// 音乐曲目音源解析。对应 RN 版 `musicAudioRemote.ts` + `bundled-music-tracks.ts`：
/// 内置曲走安装包；赞美诗 Hymn Commons 直链原样用；其余 `/music/uploads/…` 走 R2 公网点播。
/// 禁止回落到 askbible.me（流量计费）—— 就算 src 是 askbible.me 的绝对地址也只取对象键转 R2。
enum MusicAudioSource {
    /// 当前 media 线路（防封换线，见 Endpoints.swift）；默认仍是 r2.dev
    static var r2PublicBase: String { Endpoints.mediaBase }
    static let userAgent = "AskBible.me/1.0 (iOS AVPlayer)"

    /// TEMP：赞美诗专辑直链 Hymn Commons 钢琴 MP3（用户指定不经 R2）
    static func isHymnCommonsDirect(_ raw: String) -> Bool {
        let s = raw.trimmingCharacters(in: .whitespaces)
        guard let u = URL(string: s), u.scheme == "https", let host = u.host?.lowercased() else { return false }
        guard host == "hymncommons.org" || host.hasSuffix(".hymncommons.org") else { return false }
        return u.path(percentEncoded: true).lowercased().hasSuffix(".mp3")
    }

    /// companion `src` 或绝对 URL → `music/uploads/….mp3`；拿不到对象键返回 nil
    static func objectKey(_ raw: String) -> String? {
        let s = raw.trimmingCharacters(in: .whitespaces)
        guard !s.isEmpty else { return nil }
        var path = s
        let lower = s.lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") {
            // RN 用 URL.pathname（保留百分号编码），Swift 的 .path 会解码，所以要 percentEncoded: true
            guard let u = URL(string: s) else { return nil }
            path = u.path(percentEncoded: true)
        }
        let cleaned = String(path.drop(while: { $0 == "/" }))
        if cleaned.hasPrefix("music/uploads/") { return cleaned }
        // 对应正则 /(music\/uploads\/[^/?#]+)$/i：取最后一次出现、且后面直到结尾不再有 / ? #
        guard let r = cleaned.range(of: "music/uploads/", options: [.caseInsensitive, .backwards]) else { return nil }
        let tail = cleaned[r.upperBound...]
        guard !tail.isEmpty, !tail.contains(where: { $0 == "/" || $0 == "?" || $0 == "#" }) else { return nil }
        return String(cleaned[r.lowerBound...])
    }

    /// 禁止使用主站域名下发大体积音频（会走 Worker 流量计费）。
    private static func isAskBibleMainHost(_ host: String) -> Bool {
        let h = host.lowercased()
        return h == "askbible.me" || h == "www.askbible.me" || h == "xd.askbible.me"
    }

    /// 远端播放地址：主站地址强转 R2；其余合法 https 直链原样支持，相对对象键接 R2 公网 base
    static func remoteURL(_ src: String) -> URL? {
        let trimmed = src.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return nil }
        if isHymnCommonsDirect(trimmed) { return URL(string: trimmed) }
        if let u = URL(string: trimmed),
           let scheme = u.scheme?.lowercased(),
           let host = u.host,
           !host.isEmpty {
            if isAskBibleMainHost(host) {
                guard let key = objectKey(trimmed) else { return nil }
                return URL(string: r2PublicBase + "/" + key)
            }
            if scheme == "https" { return u }
            return nil
        }
        if let key = objectKey(trimmed) {
            return URL(string: r2PublicBase + "/" + key)
        }
        let cleaned = String(trimmed.drop(while: { $0 == "/" }))
        return cleaned.isEmpty ? nil : URL(string: r2PublicBase + "/" + cleaned)
    }

    /// 内置曲优先走安装包（没找到文件也退回 R2，不让一首曲子因打包遗漏变成哑的）
    static func url(for track: MusicTrack, bundle: Bundle = .main) -> URL? {
        if track.bundled, let local = bundle.url(forResource: track.id, withExtension: "mp3") { return local }
        return remoteURL(track.src)
    }
}

/// 循环模式。与 RN 版 `MusicRepeatMode` 一致：off / one / all
enum MusicRepeatMode: String {
    case off, one, all
}

/// 专辑规则。保留「安静」「下午茶」「专注」「睡眠」，全端统一整专辑洗牌轮播（不默认单曲重复）。
enum MusicAlbumRules {
    static func defaultRepeatMode(_ album: String) -> MusicRepeatMode? {
        .all
    }

    static func defaultGain(_ album: String) -> Float {
        1
    }

    static func sleepTimerOnSwitch(to album: String, currentMinutes: Int) -> Int? {
        nil
    }

    /// 别名归一：已知四组保留兼容；任何热更扩展的新专辑名原样保留，仅空串回落默认「安静」
    static func normalize(_ raw: String) -> String {
        let s = raw.trimmingCharacters(in: .whitespaces)
        if s.isEmpty || s == "安静" || s == "放松" { return "安静" }
        if s == "下午茶" || s == "快乐" || s == "休闲" { return "下午茶" }
        if s == "专注" || s == "专注工作" || s == "工作" { return "专注" }
        if s == "睡眠" { return "睡眠" }
        return s
    }

    /// 心境条短名（用户可见）
    static func shortLabel(_ album: String, _ locale: AppLocale = AppLocale.current) -> String {
        switch album {
        case "安静": return SiteCopy.t("native.albumCalm", locale)
        case "下午茶": return SiteCopy.t("native.albumAfternoon", locale)
        case "专注", "专注工作": return SiteCopy.t("native.albumWork", locale)
        case "睡眠": return SiteCopy.t("native.albumSleep", locale)
        default: return album
        }
    }

    /// 切专辑的起播曲（当前曲已在该专辑 → nil；否则优先内置曲再退到首曲）
    static func startIndex(_ tracks: [MusicTrack], album: String, current: Int) -> Int? {
        let inAlbum = tracks.indices.filter { tracks[$0].album == album }
        guard !inAlbum.isEmpty else { return nil }
        if tracks.indices.contains(current), tracks[current].album == album, inAlbum.contains(current) { return nil }
        return inAlbum.first(where: { tracks[$0].bundled }) ?? inAlbum.first
    }
}

/// 三端同构专辑洗牌袋（与 Web / Android 同键同结构）
struct MusicShuffleAlbumBag: Codable, Equatable {
    var order: [String]
    var cursor: Int
    var lastPlayedId: String?
}

struct MusicShuffleBagStoreV1: Codable, Equatable {
    var v: Int = 1
    var albums: [String: MusicShuffleAlbumBag] = [:]
}

enum MusicShuffleBag {
    static let storageKey = "askbible.music.shuffle-bag.v1"

    private static func cleanIds(_ trackIds: [String]) -> [String] {
        var seen = Set<String>()
        var out: [String] = []
        for raw in trackIds {
            let id = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if id.isEmpty || seen.contains(id) { continue }
            seen.insert(id)
            out.append(id)
        }
        return out
    }

    private static func fisherYates(_ items: [String], rng: () -> Double) -> [String] {
        var arr = items
        if arr.count <= 1 { return arr }
        for i in stride(from: arr.count - 1, through: 1, by: -1) {
            let r = min(max(0, rng()), 0.999999999)
            let j = Int(floor(r * Double(i + 1)))
            arr.swapAt(i, j)
        }
        return arr
    }

    private static func shuffleAvoidingFirst(_ items: [String], avoidFirstId: String?, rng: () -> Double) -> [String] {
        var arr = fisherYates(items, rng: rng)
        if arr.count >= 2, let avoidFirstId, arr[0] == avoidFirstId {
            let r = min(max(0, rng()), 0.999999999)
            let swapIdx = 1 + Int(floor(r * Double(arr.count - 1)))
            arr.swapAt(0, swapIdx)
        }
        return arr
    }

    static func reconcile(
        trackIds: [String],
        entry: MusicShuffleAlbumBag?,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> MusicShuffleAlbumBag {
        let validIds = cleanIds(trackIds)
        guard !validIds.isEmpty else {
            return MusicShuffleAlbumBag(order: [], cursor: -1, lastPlayedId: entry?.lastPlayedId)
        }
        let validSet = Set(validIds)
        let rawOrder = entry?.order ?? []
        let origCursor = entry?.cursor ?? -1
        var seenInOrder = Set<String>()
        var keptOrder: [String] = []
        var nextCursor = origCursor

        for (i, raw) in rawOrder.enumerated() {
            let id = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if id.isEmpty || !validSet.contains(id) || seenInOrder.contains(id) {
                if i <= origCursor { nextCursor -= 1 }
                continue
            }
            seenInOrder.insert(id)
            keptOrder.append(id)
        }

        if keptOrder.isEmpty {
            let order = shuffleAvoidingFirst(validIds, avoidFirstId: entry?.lastPlayedId, rng: rng)
            return MusicShuffleAlbumBag(order: order, cursor: -1, lastPlayedId: entry?.lastPlayedId)
        }

        let clampedCursor = max(-1, min(nextCursor, keptOrder.count - 1))
        for id in validIds where !seenInOrder.contains(id) {
            let minInsert = min(max(clampedCursor + 1, 0), keptOrder.count)
            let span = keptOrder.count - minInsert + 1
            let r = min(max(0, rng()), 0.999999999)
            let insertAt = minInsert + Int(floor(r * Double(span)))
            keptOrder.insert(id, at: insertAt)
        }

        return MusicShuffleAlbumBag(order: keptOrder, cursor: clampedCursor, lastPlayedId: entry?.lastPlayedId)
    }

    static func advance(
        trackIds: [String],
        entry: MusicShuffleAlbumBag?,
        wrap: Bool,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> (trackId: String?, entry: MusicShuffleAlbumBag) {
        let bag = reconcile(trackIds: trackIds, entry: entry, rng: rng)
        guard !bag.order.isEmpty else { return (nil, bag) }
        let nextCursor = bag.cursor + 1
        if nextCursor < bag.order.count {
            let id = bag.order[nextCursor]
            return (id, MusicShuffleAlbumBag(order: bag.order, cursor: nextCursor, lastPlayedId: id))
        }
        guard wrap else { return (nil, bag) }
        if bag.order.count == 1 {
            let id = bag.order[0]
            return (id, MusicShuffleAlbumBag(order: bag.order, cursor: 0, lastPlayedId: id))
        }
        let avoidFirst = bag.lastPlayedId ?? bag.order.last
        let newOrder = shuffleAvoidingFirst(bag.order, avoidFirstId: avoidFirst, rng: rng)
        let id = newOrder[0]
        return (id, MusicShuffleAlbumBag(order: newOrder, cursor: 0, lastPlayedId: id))
    }

    static func retreat(
        trackIds: [String],
        entry: MusicShuffleAlbumBag?,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> (trackId: String?, entry: MusicShuffleAlbumBag) {
        let bag = reconcile(trackIds: trackIds, entry: entry, rng: rng)
        guard !bag.order.isEmpty else { return (nil, bag) }
        let prevCursor = bag.cursor > 0 ? bag.cursor - 1 : bag.order.count - 1
        let id = bag.order[prevCursor]
        return (id, MusicShuffleAlbumBag(order: bag.order, cursor: prevCursor, lastPlayedId: id))
    }

    static func syncSelected(
        trackIds: [String],
        entry: MusicShuffleAlbumBag?,
        selectedId: String,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> MusicShuffleAlbumBag {
        let bag = reconcile(trackIds: trackIds, entry: entry, rng: rng)
        let cleanSelected = selectedId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanSelected.isEmpty, let pos = bag.order.firstIndex(of: cleanSelected) else { return bag }
        return MusicShuffleAlbumBag(order: bag.order, cursor: pos, lastPlayedId: cleanSelected)
    }

    static func peekNext(trackIds: [String], entry: MusicShuffleAlbumBag?) -> String? {
        guard let entry else { return nil }
        let validSet = Set(cleanIds(trackIds))
        let nextCursor = entry.cursor + 1
        guard nextCursor >= 0, nextCursor < entry.order.count else { return nil }
        let nextId = entry.order[nextCursor].trimmingCharacters(in: .whitespacesAndNewlines)
        return validSet.contains(nextId) ? nextId : nil
    }
}

final class MusicShuffleBagStore {
    private let defaults: UserDefaults

    init(defaults: UserDefaults) {
        self.defaults = defaults
    }

    private func readStore() -> MusicShuffleBagStoreV1 {
        guard let data = defaults.data(forKey: MusicShuffleBag.storageKey),
              let decoded = try? JSONDecoder().decode(MusicShuffleBagStoreV1.self, from: data),
              decoded.v == 1 else {
            return MusicShuffleBagStoreV1()
        }
        return decoded
    }

    private func writeStore(_ store: MusicShuffleBagStoreV1) {
        if let data = try? JSONEncoder().encode(store) {
            defaults.set(data, forKey: MusicShuffleBag.storageKey)
        }
    }

    func advance(album: String, trackIds: [String], wrap: Bool) -> String? {
        let key = MusicAlbumRules.normalize(album)
        var store = readStore()
        let result = MusicShuffleBag.advance(trackIds: trackIds, entry: store.albums[key], wrap: wrap)
        store.albums[key] = result.entry
        writeStore(store)
        return result.trackId
    }

    func retreat(album: String, trackIds: [String]) -> String? {
        let key = MusicAlbumRules.normalize(album)
        var store = readStore()
        let result = MusicShuffleBag.retreat(trackIds: trackIds, entry: store.albums[key])
        store.albums[key] = result.entry
        writeStore(store)
        return result.trackId
    }

    func syncSelected(album: String, trackIds: [String], selectedId: String) {
        let key = MusicAlbumRules.normalize(album)
        var store = readStore()
        store.albums[key] = MusicShuffleBag.syncSelected(
            trackIds: trackIds,
            entry: store.albums[key],
            selectedId: selectedId
        )
        writeStore(store)
    }

    func peekNext(album: String, trackIds: [String]) -> String? {
        let key = MusicAlbumRules.normalize(album)
        let store = readStore()
        return MusicShuffleBag.peekNext(trackIds: trackIds, entry: store.albums[key])
    }
}
