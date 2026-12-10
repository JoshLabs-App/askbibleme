import CryptoKit
import Foundation

/// D-47 文件级 `pack-manifest.json` 增量热更存储。
///
/// 契约：
/// - 远端清单：`v4/app-pack/pack-manifest.json`（`schemaVersion`, `shellProtocolVersion`, `bundleId`, `builtAt`, `entry`, `files`）；
/// - 本机状态：`active.json`（`bundleId`, `installedOnBuiltinId`, `activatedAt`）；
/// - 重装新版原生壳时（`installedOnBuiltinId != currentBuiltinId`）自动淘汰旧沙盒包改用新版内置包；
/// - 0 流量本地复用：对 `active/`、`staging/` 与内置 `app-pack/` 中 `size + sha256` 一致的文件直接复用，仅下载变更文件；
/// - 全程静默后台校验，校验全部通过后写 `staging/` 并触发 `pack.readyToSwap`；空闲时由 `commitPendingSwap()` 原子切换，绝不弹窗。
final class AppPackStore: @unchecked Sendable {
    static let shared = AppPackStore()
    static let manifestFileName = "pack-manifest.json"
    static let previewManifestFileName = "pack-manifest-preview.json"
    static let activeStateFileName = "active.json"
    static let checkInterval: TimeInterval = 30 * 60
    static let foregroundCooldown: TimeInterval = 0
    static let readyToSwapNotification = Notification.Name("askbible.apppack.readyToSwap")
    static let didSwapNotification = Notification.Name("askbible.apppack.didSwap")

    private let rootDirectory: URL
    private let builtinDirectory: URL?
    private let currentBuiltinIdOverride: String?
    private let manifestBaseURLsOverride: [URL]?
    private let session: URLSession
    private let defaults: UserDefaults
    private let lastCheckKey = "askbible.apppack.last-check"
    private let channelKey = "askbible.apppack.channel"
    private let quarantineKey = "askbible.apppack.quarantined-bundles"
    private let keyGenerationKey = "askbible.apppack.min-key-generation"
    private let lock = NSLock()

    private var activeState: ActiveState?
    private var activeManifest: Manifest?
    private var builtinManifest: Manifest?
    private var pendingBundleId: String?
    private var cachedFiles: [String: Data] = [:]
    private var isChecking = false
    private var lastError: String?
    private var inFlightTask: Task<CheckOutcome, Never>?
    private var periodicTimer: Timer?

    /// 供原生桥接在增量包就绪时向内核派发 `pack.readyToSwap`（绝不弹系统或壳层提示）
    var onReadyToSwap: ((String) -> Void)?

    static func defaultBuiltinDirectory() -> URL? {
        guard let res = Bundle.main.resourceURL else { return nil }
        let bundleDir = res.appendingPathComponent("app-pack.bundle", isDirectory: true)
        if FileManager.default.fileExists(atPath: bundleDir.path) {
            return bundleDir
        }
        return res.appendingPathComponent("app-pack", isDirectory: true)
    }

    init(
        rootDirectory: URL? = nil,
        builtinDirectory: URL? = AppPackStore.defaultBuiltinDirectory(),
        currentBuiltinId: String? = nil,
        manifestBaseURLs: [URL]? = nil,
        session: URLSession = .shared,
        defaults: UserDefaults = .standard
    ) {
        if let rootDirectory {
            self.rootDirectory = rootDirectory
        } else {
            let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            self.rootDirectory = appSupport.appendingPathComponent("askbible-app-pack", isDirectory: true)
        }
        self.builtinDirectory = builtinDirectory
        self.currentBuiltinIdOverride = currentBuiltinId
        self.manifestBaseURLsOverride = manifestBaseURLs
        self.session = session
        self.defaults = defaults

        lock.lock()
        reloadStateLocked()
        lock.unlock()
    }

    private var activeDir: URL { rootDirectory.appendingPathComponent("active", isDirectory: true) }
    private var previousDir: URL { rootDirectory.appendingPathComponent("previous", isDirectory: true) }
    private var stagingDir: URL { rootDirectory.appendingPathComponent("staging", isDirectory: true) }
    private var activeStateURL: URL { rootDirectory.appendingPathComponent(Self.activeStateFileName) }

    var updateChannel: UpdateChannel {
        get {
            lock.lock(); defer { lock.unlock() }
            return updateChannelLocked()
        }
        set {
            lock.lock()
            defaults.set(newValue.rawValue, forKey: channelKey)
            lock.unlock()
        }
    }

    func manifestFileNameForCurrentChannel() -> String {
        updateChannel == .preview ? Self.signedPreviewManifestFileName : Self.signedManifestFileName
    }

    func quarantinedBundleIds() -> [String] {
        lock.lock(); defer { lock.unlock() }
        return quarantinedBundleIdsLocked(builtinId: currentBuiltinIdLocked())
    }

    /// 仅当当前激活包是沙盒热更包且尚未收到首帧 `pack.bootHealthy` 心跳时，需要启动看门狗。
    func needsBootHealthCheck() -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let activeState else { return false }
        return activeState.verified == false
    }

    @discardableResult
    func markCurrentBundleHealthy() -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let current = activeState else { return false }
        if current.verified == true { return true }
        let next = ActiveState(
            bundleId: current.bundleId,
            installedOnBuiltinId: current.installedOnBuiltinId,
            activatedAt: current.activatedAt,
            verified: true,
            channel: current.channel
        )
        guard (try? JSONEncoder().encode(next).write(to: activeStateURL, options: .atomic)) != nil else {
            return false
        }
        activeState = next
        return true
    }

    /// 启动超时或 WebContent 连续崩溃时自动熔断：拉黑坏 `bundleId` 并回滚至 `previous/` 或内置包。
    @discardableResult
    func rollbackUnhealthyActiveBundle(reason: String, force: Bool = false) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let current = activeState else { return false }
        guard force || current.verified == false else { return false }

        let fm = FileManager.default
        let builtinId = currentBuiltinIdLocked()
        addQuarantinedBundleLocked(current.bundleId, builtinId: builtinId)

        let discardDir = rootDirectory.appendingPathComponent(".bad-\(UUID().uuidString)", isDirectory: true)
        if fm.fileExists(atPath: activeDir.path) {
            try? fm.moveItem(at: activeDir, to: discardDir)
            try? fm.removeItem(at: discardDir)
        }

        if let prevManifest = Self.readManifest(at: previousDir.appendingPathComponent(Self.manifestFileName)),
           Self.isValidSafePath(prevManifest.entry),
           Self.verifyDirectory(previousDir, matches: prevManifest) {
            do {
                try fm.moveItem(at: previousDir, to: activeDir)
                let restoredAt = ISO8601DateFormatter.millis.string(from: Date())
                let restoredState = ActiveState(
                    bundleId: prevManifest.bundleId,
                    installedOnBuiltinId: builtinId,
                    activatedAt: restoredAt,
                    verified: true,
                    channel: current.channel
                )
                try JSONEncoder().encode(restoredState).write(to: activeStateURL, options: .atomic)
                activeState = restoredState
                activeManifest = prevManifest
            } catch {
                try? fm.removeItem(at: activeDir)
                try? fm.removeItem(at: activeStateURL)
                activeState = nil
                activeManifest = nil
            }
        } else {
            try? fm.removeItem(at: previousDir)
            try? fm.removeItem(at: activeStateURL)
            activeState = nil
            activeManifest = nil
        }

        pendingBundleId = nil
        cachedFiles.removeAll()
        lastError = "rolled_back:\(reason)"
        return true
    }

    private func updateChannelLocked() -> UpdateChannel {
        if let raw = defaults.string(forKey: channelKey), let ch = UpdateChannel(rawValue: raw) {
            return ch
        }
        return .stable
    }

    private func loadQuarantineMapLocked() -> [String: [String]] {
        (defaults.dictionary(forKey: quarantineKey) as? [String: [String]]) ?? [:]
    }

    private func quarantinedBundleIdsLocked(builtinId: String) -> [String] {
        loadQuarantineMapLocked()[builtinId] ?? []
    }

    private func addQuarantinedBundleLocked(_ bundleId: String, builtinId: String) {
        var map = loadQuarantineMapLocked()
        var list = map[builtinId] ?? []
        if !list.contains(bundleId) {
            list.append(bundleId)
            if list.count > 20 { list.removeFirst(list.count - 20) }
        }
        map[builtinId] = list
        defaults.set(map, forKey: quarantineKey)
    }

    private func pruneQuarantineMapLocked(keepingBuiltinId builtinId: String) {
        var map = loadQuarantineMapLocked()
        let kept = map[builtinId]
        map.removeAll()
        if let kept { map[builtinId] = kept }
        defaults.set(map, forKey: quarantineKey)
    }

    var currentBuiltinId: String {
        lock.lock(); defer { lock.unlock() }
        return currentBuiltinIdLocked()
    }

    // MARK: - 启动一致性与只读文件解析

    private func reloadStateLocked() {
        let fm = FileManager.default
        try? fm.createDirectory(at: rootDirectory, withIntermediateDirectories: true)

        if let builtinDir = builtinDirectory,
           let m = Self.readManifest(at: builtinDir.appendingPathComponent(Self.manifestFileName)) {
            builtinManifest = m
        } else {
            builtinManifest = nil
        }

        let builtinId = currentBuiltinIdLocked()
        if let data = try? Data(contentsOf: activeStateURL),
           let state = try? JSONDecoder().decode(ActiveState.self, from: data) {
            if state.installedOnBuiltinId != builtinId {
                evictSandboxLocked()
            } else if let manifest = Self.readManifest(at: activeDir.appendingPathComponent(Self.manifestFileName)),
                      Self.isValidSafePath(manifest.entry),
                      fm.fileExists(atPath: activeDir.appendingPathComponent(manifest.entry).path) {
                activeState = state
                activeManifest = manifest
            } else {
                evictSandboxLocked()
            }
        } else {
            activeState = nil
            activeManifest = nil
        }

        if let staged = Self.readManifest(at: stagingDir.appendingPathComponent(Self.manifestFileName)),
           Self.verifyDirectory(stagingDir, matches: staged) {
            if !Self.isCompatibleProtocol(staged) || quarantinedBundleIdsLocked(builtinId: builtinId).contains(staged.bundleId) {
                try? fm.removeItem(at: stagingDir)
                pendingBundleId = nil
                lastError = "rejected_boot_swap:\(staged.bundleId)"
            } else {
                do {
                    _ = try promoteStagingToActiveLocked(manifest: staged, builtinId: builtinId, backupPrefix: ".boot-backup-")
                    pendingBundleId = nil
                } catch {
                    pendingBundleId = staged.bundleId
                }
            }
        } else {
            pendingBundleId = nil
        }
        cachedFiles.removeAll()
    }

    private func promoteStagingToActiveLocked(manifest: Manifest, builtinId: String, backupPrefix: String) throws -> ActiveState {
        let fm = FileManager.default
        let backupDir = rootDirectory.appendingPathComponent("\(backupPrefix)\(UUID().uuidString)", isDirectory: true)
        var movedOld = false
        do {
            if fm.fileExists(atPath: activeDir.path) {
                try fm.moveItem(at: activeDir, to: backupDir)
                movedOld = true
            }
            try fm.moveItem(at: stagingDir, to: activeDir)
            let activatedAt = ISO8601DateFormatter.millis.string(from: Date())
            let nextState = ActiveState(
                bundleId: manifest.bundleId,
                installedOnBuiltinId: builtinId,
                activatedAt: activatedAt,
                verified: false,
                channel: updateChannelLocked().rawValue
            )
            try JSONEncoder().encode(nextState).write(to: activeStateURL, options: .atomic)
            if movedOld {
                if fm.fileExists(atPath: previousDir.path) { try? fm.removeItem(at: previousDir) }
                try? fm.moveItem(at: backupDir, to: previousDir)
            }
            activeState = nextState
            activeManifest = manifest
            return nextState
        } catch {
            if !fm.fileExists(atPath: activeDir.path), movedOld, fm.fileExists(atPath: backupDir.path) {
                try? fm.moveItem(at: backupDir, to: activeDir)
            }
            throw error
        }
    }

    private func currentBuiltinIdLocked() -> String {
        if let currentBuiltinIdOverride, !currentBuiltinIdOverride.isEmpty {
            return currentBuiltinIdOverride
        }
        let info = Bundle.main.infoDictionary ?? [:]
        let shortVer = (info["CFBundleShortVersionString"] as? String) ?? "0"
        let buildVer = (info["CFBundleVersion"] as? String) ?? "0"
        let builtinVer = builtinManifest?.bundleId ?? "none"
        return "\(shortVer)+\(buildVer):\(builtinVer)"
    }

    private func evictSandboxLocked() {
        let fm = FileManager.default
        try? fm.removeItem(at: activeDir)
        try? fm.removeItem(at: previousDir)
        try? fm.removeItem(at: stagingDir)
        try? fm.removeItem(at: activeStateURL)
        activeState = nil
        activeManifest = nil
        pendingBundleId = nil
        cachedFiles.removeAll()
        pruneQuarantineMapLocked(keepingBuiltinId: currentBuiltinIdLocked())
    }

    /// 供 `LocalPackURLSchemeHandler` 0ms 解析本地静态内核文件（先读已激活热更沙盒，再兜底上一版运行中分包，最后回退内置 `app-pack/`）。
    func resolveFile(relativePath rawPath: String) -> (data: Data, resolvedPath: String)? {
        let trimmed = rawPath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if !trimmed.isEmpty && !Self.isValidSafePath(trimmed) { return nil }

        lock.lock()
        defer { lock.unlock() }

        let entryPath = activeManifest?.entry ?? builtinManifest?.entry ?? "index.html"
        let targetPath = trimmed.isEmpty ? entryPath : trimmed
        let cacheKey = "\(activeState?.bundleId ?? builtinManifest?.bundleId ?? "builtin"):\(targetPath)"
        if let hit = cachedFiles[cacheKey] { return (hit, targetPath) }

        if let activeManifest, activeManifest.files[targetPath] != nil,
           let data = try? Data(contentsOf: activeDir.appendingPathComponent(targetPath)) {
            cachedFiles[cacheKey] = data
            return (data, targetPath)
        }
        if targetPath != entryPath && targetPath != "index.html" {
            let prevURL = previousDir.appendingPathComponent(targetPath)
            if let data = try? Data(contentsOf: prevURL) {
                cachedFiles[cacheKey] = data
                return (data, targetPath)
            }
        }
        if let builtinDir = builtinDirectory,
           let data = try? Data(contentsOf: builtinDir.appendingPathComponent(targetPath)) {
            cachedFiles[cacheKey] = data
            return (data, targetPath)
        }
        return nil
    }

    func activeEntryPath() -> String {
        lock.lock(); defer { lock.unlock() }
        return activeManifest?.entry ?? builtinManifest?.entry ?? "index.html"
    }

    /// 本机是否存在可用的 D-47 静态内核入口（已激活热更沙盒或内置 `app-pack/`）。
    func hasAvailablePack() -> Bool {
        lock.lock(); defer { lock.unlock() }
        let fm = FileManager.default
        if let activeManifest,
           Self.isValidSafePath(activeManifest.entry),
           fm.fileExists(atPath: activeDir.appendingPathComponent(activeManifest.entry).path) {
            return true
        }
        if let builtinDir = builtinDirectory {
            let entry = builtinManifest?.entry ?? "index.html"
            if Self.isValidSafePath(entry),
               fm.fileExists(atPath: builtinDir.appendingPathComponent(entry).path) {
                return true
            }
        }
        return false
    }

    func status() -> Status {
        lock.lock(); defer { lock.unlock() }
        let lastTs = defaults.double(forKey: lastCheckKey)
        let lastISO = lastTs > 0 ? ISO8601DateFormatter.millis.string(from: Date(timeIntervalSince1970: lastTs)) : nil
        let builtinId = currentBuiltinIdLocked()
        return Status(
            activeBundleId: activeState?.bundleId ?? builtinManifest?.bundleId,
            activeSource: activeState != nil ? "sandbox" : (builtinManifest != nil ? "builtin" : "none"),
            pendingBundleId: pendingBundleId,
            installedOnBuiltinId: activeState?.installedOnBuiltinId,
            currentBuiltinId: builtinId,
            lastCheckedAt: lastISO,
            isChecking: isChecking,
            lastError: lastError,
            channel: updateChannelLocked().rawValue,
            isCurrentBundleVerified: activeState?.verified ?? true,
            quarantinedBundleIds: quarantinedBundleIdsLocked(builtinId: builtinId)
        )
    }

    func statusDictionary() -> [String: Any] {
        let s = status()
        lock.lock()
        let builtAt = (activeManifest ?? builtinManifest)?.builtAt
        let activatedAt = activeState?.activatedAt
        let isHotPack = activeState != nil
        lock.unlock()
        let info = Bundle.main.infoDictionary ?? [:]
        let shortVer = (info["CFBundleShortVersionString"] as? String) ?? "1.0"
        let buildVer = (info["CFBundleVersion"] as? String) ?? ""
        var out: [String: Any] = [
            "platform": "ios",
            "appVersion": shortVer,
            "versionCode": Int(buildVer) ?? 0,
            "isHotPack": isHotPack,
            "activeSource": s.activeSource,
            "currentBuiltinId": s.currentBuiltinId,
            "isChecking": s.isChecking,
            "readyToSwap": s.pendingBundleId != nil,
            "hasPendingSwap": s.pendingBundleId != nil,
            "channel": s.channel,
            "verified": s.isCurrentBundleVerified,
            "quarantinedCount": s.quarantinedBundleIds.count,
            "shellProtocolVersion": Self.supportedShellProtocolVersion,
            "packTrack": "v4",
        ]
        if let v = s.activeBundleId {
            out["bundleId"] = v
            out["activeBundleId"] = v
        }
        if let v = builtAt, !v.isEmpty { out["builtAt"] = v }
        if let v = activatedAt, !v.isEmpty { out["activatedAt"] = v }
        if let v = s.pendingBundleId { out["pendingBundleId"] = v }
        if let v = s.installedOnBuiltinId { out["installedOnBuiltinId"] = v }
        if let v = s.lastCheckedAt { out["lastCheckedAt"] = v }
        if let v = s.lastError { out["lastError"] = v }
        return out
    }

    // MARK: - 30 分钟后台静默巡检

    @MainActor
    func startPeriodicChecks() {
        guard periodicTimer == nil else { return }
        periodicTimer = Timer.scheduledTimer(withTimeInterval: Self.checkInterval, repeats: true) { [weak self] _ in
            guard let self else { return }
            Task { _ = await self.refreshIfNeeded(force: false) }
        }
    }

    @MainActor
    func stopPeriodicChecks() {
        periodicTimer?.invalidate()
        periodicTimer = nil
    }

    // MARK: - 增量拉取与 0 流量复用

    @discardableResult
    func refreshIfNeeded(force: Bool = false) async -> CheckOutcome {
        let now = Date().timeIntervalSince1970
        lock.lock()
        if let existing = inFlightTask {
            lock.unlock()
            return await existing.value
        }
        if !force, now - defaults.double(forKey: lastCheckKey) < Self.foregroundCooldown {
            lock.unlock()
            return .throttled
        }
        isChecking = true
        lastError = nil
        let task = Task<CheckOutcome, Never> { [weak self] in
            guard let self else { return .failed("deallocated") }
            return await self.performRefresh(now: now)
        }
        inFlightTask = task
        lock.unlock()

        let outcome = await task.value
        lock.lock()
        isChecking = false
        inFlightTask = nil
        lock.unlock()
        return outcome
    }

    private func performRefresh(now: TimeInterval) async -> CheckOutcome {
        let baseURLs = candidateBaseURLs()
        let manifestFile = manifestFileNameForCurrentChannel()
        var fetched: (manifest: Manifest, preferredBase: URL)?
        var fetchedKeyGeneration = 1
        let minKeyGeneration = max(1, defaults.integer(forKey: keyGenerationKey))
        for base in baseURLs {
            var req = URLRequest(url: base.appendingPathComponent(manifestFile), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12)
            req.setValue("application/json", forHTTPHeaderField: "Accept")
            guard let (data, resp) = try? await session.data(for: req),
                  let http = resp as? HTTPURLResponse, http.statusCode == 200,
                  let verified = Self.verifiedManifest(from: data, minKeyGeneration: minKeyGeneration),
                  let manifest = try? JSONDecoder().decode(Manifest.self, from: verified.payload),
                  Self.isValidManifest(manifest) else { continue }
            // 远超当前时间的 builtAt 视为伪造（防泄露的钥匙签一个「未来」包，把之后的正常包全挡在防回滚线外）
            guard Self.isPlausibleBuiltAt(manifest.builtAt) else { continue }
            fetched = (manifest, base)
            fetchedKeyGeneration = verified.keyGeneration
            break
        }

        guard let (manifest, preferredBase) = fetched else {
            lock.lock(); lastError = "manifest_unreachable"; lock.unlock()
            return .unreachable
        }
        defaults.set(now, forKey: lastCheckKey)

        lock.lock()
        let activeId = activeState?.bundleId ?? builtinManifest?.bundleId
        if !Self.isCompatibleProtocol(manifest) {
            lastError = "incompatible_protocol:\(manifest.shellProtocolVersion ?? 0)"
            lock.unlock()
            return .upToDate(activeId)
        }
        // 防回滚：比当前在用包（或内置包）更旧的清单一律不装——挡住重放旧的合法签名清单，也挡住新装 App 被线上旧包降级
        // 换了更高代际的钥匙（作废泄露的旧钥）时不套用旧的防回滚线：旧钥可能签过「未来时间」的包
        let rotatingKey = fetchedKeyGeneration > minKeyGeneration
        if rotatingKey && updateChannelLocked() == .stable {
            defaults.set(fetchedKeyGeneration, forKey: keyGenerationKey) // 只有 stable 通道才提升代际，preview 试新钥不会误烧旧钥
        }
        let floorBuiltAt = max(activeManifest?.builtAt ?? "", builtinManifest?.builtAt ?? "")
        if !rotatingKey && manifest.builtAt < floorBuiltAt {
            lastError = "stale_manifest:\(manifest.builtAt)<\(floorBuiltAt)"
            lock.unlock()
            return .upToDate(activeId)
        }
        let quarantined = quarantinedBundleIdsLocked(builtinId: currentBuiltinIdLocked())
        if quarantined.contains(manifest.bundleId) {
            lastError = "quarantined:\(manifest.bundleId)"
            lock.unlock()
            return .upToDate(activeId)
        }
        let activeMatches = (activeId == manifest.bundleId) && (activeState == nil || Self.verifyDirectory(activeDir, matches: manifest))
        let pendingMatches = (pendingBundleId == manifest.bundleId) && Self.verifyDirectory(stagingDir, matches: manifest)
        lock.unlock()

        if activeMatches { return .upToDate(manifest.bundleId) }
        if pendingMatches {
            notifyReadyToSwap(bundleId: manifest.bundleId)
            return .readyToSwap(manifest.bundleId)
        }

        let orderedBases = [preferredBase] + baseURLs.filter { $0 != preferredBase }
        do {
            try await stageManifest(manifest, baseURLs: orderedBases)
            lock.lock(); pendingBundleId = manifest.bundleId; lastError = nil; lock.unlock()
            notifyReadyToSwap(bundleId: manifest.bundleId)
            return .readyToSwap(manifest.bundleId)
        } catch {
            lock.lock(); lastError = error.localizedDescription; lock.unlock()
            return .failed(error.localizedDescription)
        }
    }

    private func notifyReadyToSwap(bundleId: String) {
        let callback = onReadyToSwap
        DispatchQueue.main.async {
            callback?(bundleId)
            NotificationCenter.default.post(
                name: Self.readyToSwapNotification,
                object: self,
                userInfo: ["bundleId": bundleId]
            )
        }
    }

    private func stageManifest(_ manifest: Manifest, baseURLs: [URL]) async throws {
        let fm = FileManager.default
        try fm.createDirectory(at: rootDirectory, withIntermediateDirectories: true)
        let workDir = rootDirectory.appendingPathComponent(".staging-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: workDir, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: workDir) }

        let reusableIndex = buildReusableFileIndex()

        for (relPath, meta) in manifest.files.sorted(by: { $0.key < $1.key }) {
            let expectedSha = meta.sha256.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            let destFile = workDir.appendingPathComponent(relPath)
            try fm.createDirectory(at: destFile.deletingLastPathComponent(), withIntermediateDirectories: true)

            if let localSource = findReusableFile(relPath: relPath, size: meta.size, sha256: expectedSha, index: reusableIndex) {
                try fm.copyItem(at: localSource, to: destFile)
                continue
            }

            try await downloadVerifiedFile(relPath: relPath, meta: meta, expectedSha: expectedSha, baseURLs: baseURLs, destFile: destFile)
        }

        try JSONEncoder().encode(manifest).write(to: workDir.appendingPathComponent(Self.manifestFileName), options: .atomic)
        guard Self.verifyDirectory(workDir, matches: manifest) else { throw PackStore.PackError.invalidWebPack }

        if fm.fileExists(atPath: stagingDir.path) { try fm.removeItem(at: stagingDir) }
        try fm.moveItem(at: workDir, to: stagingDir)
    }

    private func downloadVerifiedFile(relPath: String, meta: FileMeta, expectedSha: String, baseURLs: [URL], destFile: URL) async throws {
        var lastErr: Error = URLError(.cannotLoadFromNetwork)
        for base in baseURLs {
            guard Self.isValidSafePath(relPath) else { continue }
            let fileURL = base.appendingPathComponent(relPath.trimmingCharacters(in: CharacterSet(charactersIn: "/")))
            var req = URLRequest(url: fileURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
            req.setValue("*/*", forHTTPHeaderField: "Accept")
            do {
                let (data, resp) = try await session.data(for: req)
                guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                    lastErr = PackStore.PackError.badHTTPStatus((resp as? HTTPURLResponse)?.statusCode ?? 0)
                    continue
                }
                guard data.count == meta.size else {
                    lastErr = PackStore.PackError.sizeMismatch(expected: meta.size, actual: data.count)
                    continue
                }
                let actualSha = PackStore.sha256Hex(of: data)
                guard actualSha == expectedSha else {
                    lastErr = PackStore.PackError.sha256Mismatch(expected: expectedSha, actual: actualSha)
                    continue
                }
                try data.write(to: destFile, options: .atomic)
                return
            } catch {
                lastErr = error
            }
        }
        throw lastErr
    }

    // MARK: - 空闲原子切换

    @discardableResult
    func commitPendingSwap() -> SwapResult {
        lock.lock(); defer { lock.unlock() }
        guard let manifest = Self.readManifest(at: stagingDir.appendingPathComponent(Self.manifestFileName)),
              Self.verifyDirectory(stagingDir, matches: manifest) else {
            return SwapResult(swapped: false, bundleId: nil, activatedAt: nil, reason: "no_valid_staging")
        }
        let builtinId = currentBuiltinIdLocked()
        guard Self.isCompatibleProtocol(manifest),
              !quarantinedBundleIdsLocked(builtinId: builtinId).contains(manifest.bundleId) else {
            try? FileManager.default.removeItem(at: stagingDir)
            pendingBundleId = nil
            lastError = "rejected_swap:\(manifest.bundleId)"
            return SwapResult(swapped: false, bundleId: nil, activatedAt: nil, reason: "incompatible_or_quarantined")
        }

        do {
            let nextState = try promoteStagingToActiveLocked(
                manifest: manifest,
                builtinId: builtinId,
                backupPrefix: ".active-backup-"
            )
            pendingBundleId = nil
            cachedFiles.removeAll()
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                NotificationCenter.default.post(
                    name: Self.didSwapNotification,
                    object: self,
                    userInfo: ["bundleId": manifest.bundleId]
                )
            }
            return SwapResult(swapped: true, bundleId: manifest.bundleId, activatedAt: nextState.activatedAt, reason: nil)
        } catch {
            return SwapResult(swapped: false, bundleId: nil, activatedAt: nil, reason: error.localizedDescription)
        }
    }

    // MARK: - 0 流量本地复用索引

    private struct LocalHashKey: Hashable {
        let size: Int
        let sha256: String
    }

    private func buildReusableFileIndex() -> [LocalHashKey: URL] {
        var dirs: [URL] = [activeDir, stagingDir]
        if let builtinDirectory { dirs.append(builtinDirectory) }
        var index: [LocalHashKey: URL] = [:]
        let fm = FileManager.default
        for dir in dirs where fm.fileExists(atPath: dir.path) {
            guard let enumerator = fm.enumerator(at: dir, includingPropertiesForKeys: [.isRegularFileKey, .fileSizeKey]) else { continue }
            for case let fileURL as URL in enumerator where fileURL.lastPathComponent != Self.manifestFileName {
                guard let vals = try? fileURL.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]),
                      vals.isRegularFile == true, let size = vals.fileSize,
                      let sha = PackStore.sha256Hex(of: fileURL)?.lowercased() else { continue }
                let key = LocalHashKey(size: size, sha256: sha)
                if index[key] == nil { index[key] = fileURL }
            }
        }
        return index
    }

    private func findReusableFile(relPath: String, size: Int, sha256: String, index: [LocalHashKey: URL]) -> URL? {
        var direct: [URL] = [activeDir.appendingPathComponent(relPath), stagingDir.appendingPathComponent(relPath)]
        if let builtinDirectory { direct.append(builtinDirectory.appendingPathComponent(relPath)) }
        for url in direct where Self.fileMatches(url, expectedSize: size, expectedSha256: sha256) {
            return url
        }
        return index[LocalHashKey(size: size, sha256: sha256)]
    }

    private func candidateBaseURLs() -> [URL] {
        if let manifestBaseURLsOverride, !manifestBaseURLsOverride.isEmpty { return manifestBaseURLsOverride }
        var seen = Set<String>()
        var urls: [URL] = []
        for raw in Endpoints.allHosts(.media) + Endpoints.allHosts(.site) {
            let clean = raw.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            guard !clean.isEmpty,
                  let url = URL(string: "\(clean)/\(Self.packTrackPath)/"),
                  seen.insert(url.absoluteString).inserted else { continue }
            urls.append(url)
        }
        return urls
    }
}
