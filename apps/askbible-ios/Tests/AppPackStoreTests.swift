import CryptoKit
import Foundation
import XCTest

private final class PackMockURLProtocol: URLProtocol {
    static var responder: ((URLRequest) -> (Int, Data))?
    static var requestedPaths: [String] = []

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        if let path = request.url?.path {
            Self.requestedPaths.append(path)
        }
        let (status, data) = Self.responder?(request) ?? (404, Data())
        let resp = HTTPURLResponse(
            url: request.url!,
            statusCode: status,
            httpVersion: nil,
            headerFields: ["Cache-Control": "no-store"]
        )!
        client?.urlProtocol(self, didReceive: resp, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}

final class AppPackStoreTests: XCTestCase {
    private var rootDir: URL!
    private var builtinDir: URL!
    private var defaultsSuite: String!
    private var defaults: UserDefaults!
    private var session: URLSession!
    private let signingKey = P256.Signing.PrivateKey()

    override func setUp() {
        super.setUp()
        let base = FileManager.default.temporaryDirectory
            .appendingPathComponent("askbible-pack-tests-\(UUID().uuidString)", isDirectory: true)
        rootDir = base.appendingPathComponent("sandbox", isDirectory: true)
        builtinDir = base.appendingPathComponent("builtin", isDirectory: true)
        try? FileManager.default.createDirectory(at: rootDir, withIntermediateDirectories: true)
        try? FileManager.default.createDirectory(at: builtinDir, withIntermediateDirectories: true)

        defaultsSuite = "me.askbible.pack-tests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: defaultsSuite)!

        let cfg = URLSessionConfiguration.ephemeral
        cfg.protocolClasses = [PackMockURLProtocol.self]
        session = URLSession(configuration: cfg)
        PackMockURLProtocol.requestedPaths = []
        PackMockURLProtocol.responder = nil
        AppPackStore.trustedPublicKeysOverride = ["primary": signingKey.publicKey]
    }

    override func tearDown() {
        session.invalidateAndCancel()
        defaults.removePersistentDomain(forName: defaultsSuite)
        if let parent = rootDir?.deletingLastPathComponent() {
            try? FileManager.default.removeItem(at: parent)
        }
        PackMockURLProtocol.responder = nil
        PackMockURLProtocol.requestedPaths = []
        AppPackStore.trustedPublicKeysOverride = nil
        super.tearDown()
    }

    private func sha256(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    private func writePack(dir: URL, bundleId: String, files: [String: Data]) throws -> Data {
        var metaMap: [String: AppPackStore.FileMeta] = [:]
        for (rel, data) in files {
            let dest = dir.appendingPathComponent(rel)
            try FileManager.default.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
            try data.write(to: dest)
            metaMap[rel] = AppPackStore.FileMeta(size: data.count, sha256: sha256(data))
        }
        let manifest = AppPackStore.Manifest(
            schemaVersion: 1,
            bundleId: bundleId,
            builtAt: "2026-12-09T00:00:00Z",
            entry: "index.html",
            files: metaMap
        )
        let encoded = try JSONEncoder().encode(manifest)
        try encoded.write(to: dir.appendingPathComponent(AppPackStore.manifestFileName))
        return encoded
    }

    private func makeManifestJSON(
        bundleId: String,
        files: [String: Data],
        shellProtocolVersion: Int? = AppPackStore.supportedShellProtocolVersion
    ) throws -> Data {
        var metaMap: [String: AppPackStore.FileMeta] = [:]
        for (rel, data) in files {
            metaMap[rel] = AppPackStore.FileMeta(size: data.count, sha256: sha256(data))
        }
        let manifest = AppPackStore.Manifest(
            schemaVersion: 1,
            shellProtocolVersion: shellProtocolVersion,
            bundleId: bundleId,
            builtAt: "2026-12-09T00:10:00Z",
            entry: "index.html",
            files: metaMap
        )
        return try signedEnvelope(JSONEncoder().encode(manifest))
    }

    /// 和 tools/lib/pack-signing.mjs 一样的信封：payload 原文 + base64url(r||s)
    private func signedEnvelope(_ payload: Data, key: P256.Signing.PrivateKey? = nil, keyId: String = "primary") throws -> Data {
        let sig = try (key ?? signingKey).signature(for: payload).rawRepresentation
        let b64url = sig.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        let env: [String: String] = [
            "format": "askbible-pack-signed-v1",
            "keyId": keyId,
            "payload": String(decoding: payload, as: UTF8.self),
            "signature": b64url,
        ]
        return try JSONSerialization.data(withJSONObject: env)
    }

    /// 跨端对拍：Node 用真私钥签的样本（shared-fixtures），iOS 用内置公钥必须验得过（安卓测试读同一份）。
    func testNodeSignedFixtureVerifiesWithBuiltinKeys() throws {
        AppPackStore.trustedPublicKeysOverride = nil
        let fixture = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("shared-fixtures/pack-signed-sample.json")
        let data = try Data(contentsOf: fixture)
        let payload = try XCTUnwrap(AppPackStore.verifiedManifestPayload(from: data))
        let manifest = try JSONDecoder().decode(AppPackStore.Manifest.self, from: payload)
        XCTAssertEqual(manifest.bundleId, "fixture-中文-1")
    }

    func testStaleManifestOlderThanBuiltinIsNotInstalled() async throws {
        // 内置包 00:00，线上清单 builtAt 更早 → 不装（防重放 / 防降级）
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])
        let oldHTML = Data("<html>old</html>".utf8)
        let meta = ["index.html": AppPackStore.FileMeta(size: oldHTML.count, sha256: sha256(oldHTML))]
        let raw = try JSONEncoder().encode(AppPackStore.Manifest(
            schemaVersion: 1, bundleId: "bundle-old", builtAt: "2026-12-08T00:00:00Z", entry: "index.html", files: meta))
        let env = try signedEnvelope(raw)
        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, env) }
            if p.hasSuffix("/index.html") { return (200, oldHTML) }
            return (404, Data())
        }
        let outcome = await makeStore().refreshIfNeeded(force: true)
        XCTAssertEqual(outcome, .upToDate("builtin-1"))
    }

    func testFutureBuiltAtIsRejected() {
        XCTAssertFalse(AppPackStore.isPlausibleBuiltAt("9999-01-01T00:00:00Z"))
        XCTAssertFalse(AppPackStore.isPlausibleBuiltAt("garbage"))
        XCTAssertTrue(AppPackStore.isPlausibleBuiltAt("2026-12-09T00:10:00Z", now: ISO8601DateFormatter().date(from: "2026-12-10T00:00:00Z")!))
    }

    func testBackupSignedManifestRetiresPrimaryKey() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])
        let backupKey = P256.Signing.PrivateKey()
        AppPackStore.trustedPublicKeysOverride = ["primary": signingKey.publicKey, "backup": backupKey.publicKey]
        let html = Data("<html>v2</html>".utf8)
        let meta = ["index.html": AppPackStore.FileMeta(size: html.count, sha256: sha256(html))]
        func manifest(_ id: String) throws -> Data {
            try JSONEncoder().encode(AppPackStore.Manifest(
                schemaVersion: 1, bundleId: id, builtAt: "2026-12-09T00:10:00Z", entry: "index.html", files: meta))
        }
        var body = try signedEnvelope(manifest("bundle-backup"), key: backupKey, keyId: "backup")
        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, body) }
            if p.hasSuffix("/index.html") { return (200, html) }
            return (404, Data())
        }
        let store = makeStore()
        let first = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(first, .readyToSwap("bundle-backup"))
        // 见过 backup 之后，primary 签的清单（哪怕签名有效）一律拒收
        body = try signedEnvelope(manifest("bundle-primary-after-leak"))
        let second = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(second, .unreachable)
    }

    func testUnsignedOrForgedManifestIsRejected() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])
        let evilHTML = Data("<html>evil</html>".utf8)
        var meta: [String: AppPackStore.FileMeta] = [:]
        meta["index.html"] = AppPackStore.FileMeta(size: evilHTML.count, sha256: sha256(evilHTML))
        let raw = try JSONEncoder().encode(AppPackStore.Manifest(
            schemaVersion: 1, bundleId: "bundle-evil", builtAt: "2026-12-09T00:00:00Z", entry: "index.html", files: meta))
        let forged = try signedEnvelope(raw, key: P256.Signing.PrivateKey())
        for body in [raw, forged] {
            PackMockURLProtocol.responder = { req in
                let p = req.url?.path ?? ""
                if p.hasSuffix("/pack-manifest.signed.json") || p.hasSuffix("/pack-manifest.json") { return (200, body) }
                if p.hasSuffix("/index.html") { return (200, evilHTML) }
                return (404, Data())
            }
            let outcome = await makeStore().refreshIfNeeded(force: true)
            XCTAssertEqual(outcome, .unreachable)
        }
    }

    private func makeStore(builtinId: String = "1.1.17+1:builtin-1") -> AppPackStore {
        AppPackStore(
            rootDirectory: rootDir,
            builtinDirectory: builtinDir,
            currentBuiltinId: builtinId,
            manifestBaseURLs: [URL(string: "https://mock.askbible.local/v4/app-pack/")!],
            session: session,
            defaults: defaults
        )
    }

    func testBuiltinFallbackWhenNoSandbox() throws {
        let html = Data("<html>builtin</html>".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": html])

        let store = makeStore()
        XCTAssertTrue(store.hasAvailablePack())
        XCTAssertEqual(store.status().activeSource, "builtin")
        XCTAssertEqual(store.status().activeBundleId, "builtin-1")
        XCTAssertFalse(store.needsBootHealthCheck())
        XCTAssertEqual(store.resolveFile(relativePath: "")?.data, html)
    }

    func testIncrementalRefreshReusesUnchangedFilesAndStages() async throws {
        let sharedChunk = Data("console.log('shared-unchanged');".utf8)
        let oldHTML = Data("<html>v1</html>".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: [
            "index.html": oldHTML,
            "assets/shared.js": sharedChunk,
        ])

        let newHTML = Data("<html>v2</html>".utf8)
        let remoteFiles = [
            "index.html": newHTML,
            "assets/shared.js": sharedChunk,
        ]
        let remoteManifest = try makeManifestJSON(bundleId: "bundle-2", files: remoteFiles)

        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, remoteManifest) }
            if p.hasSuffix("/index.html") { return (200, newHTML) }
            return (404, Data())
        }

        let store = makeStore()
        let outcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(outcome, .readyToSwap("bundle-2"))
        XCTAssertFalse(PackMockURLProtocol.requestedPaths.contains(where: { $0.hasSuffix("/assets/shared.js") }))
        XCTAssertTrue(PackMockURLProtocol.requestedPaths.contains(where: { $0.hasSuffix("/index.html") }))
    }

    func testCommitSwapPreservesPreviousChunkAndMarksUnverified() async throws {
        let builtinHTML = Data("<html>builtin</html>".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": builtinHTML])

        let v2Files = [
            "index.html": Data("<html>v2</html>".utf8),
            "assets/old-chunk.js": Data("console.log('old');".utf8),
        ]
        let m2 = try makeManifestJSON(bundleId: "bundle-2", files: v2Files)
        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, m2) }
            if p.hasSuffix("/index.html") { return (200, v2Files["index.html"]!) }
            if p.hasSuffix("/assets/old-chunk.js") { return (200, v2Files["assets/old-chunk.js"]!) }
            return (404, Data())
        }

        let store = makeStore()
        _ = await store.refreshIfNeeded(force: true)
        let swap2 = store.commitPendingSwap()
        XCTAssertTrue(swap2.swapped)
        XCTAssertTrue(store.markCurrentBundleHealthy())
        XCTAssertFalse(store.needsBootHealthCheck())

        let v3Files = [
            "index.html": Data("<html>v3</html>".utf8),
            "assets/new-chunk.js": Data("console.log('new');".utf8),
        ]
        let m3 = try makeManifestJSON(bundleId: "bundle-3", files: v3Files)
        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, m3) }
            if p.hasSuffix("/index.html") { return (200, v3Files["index.html"]!) }
            if p.hasSuffix("/assets/new-chunk.js") { return (200, v3Files["assets/new-chunk.js"]!) }
            return (404, Data())
        }

        _ = await store.refreshIfNeeded(force: true)
        let swap3 = store.commitPendingSwap()
        XCTAssertTrue(swap3.swapped)
        XCTAssertTrue(store.needsBootHealthCheck())
        XCTAssertEqual(store.resolveFile(relativePath: "index.html")?.data, v3Files["index.html"])
        XCTAssertEqual(store.resolveFile(relativePath: "assets/old-chunk.js")?.data, v2Files["assets/old-chunk.js"])
    }

    func testWatchdogRollbackRestoresPreviousAndQuarantinesBadBundle() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])

        let v2Files = ["index.html": Data("<html>good-v2</html>".utf8)]
        let m2 = try makeManifestJSON(bundleId: "good-v2", files: v2Files)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, m2) : (200, v2Files["index.html"]!)
        }
        let store = makeStore()
        _ = await store.refreshIfNeeded(force: true)
        _ = store.commitPendingSwap()
        XCTAssertTrue(store.markCurrentBundleHealthy())

        let v3Files = ["index.html": Data("<html>broken-v3</html>".utf8)]
        let m3 = try makeManifestJSON(bundleId: "broken-v3", files: v3Files)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, m3) : (200, v3Files["index.html"]!)
        }
        _ = await store.refreshIfNeeded(force: true)
        _ = store.commitPendingSwap()
        XCTAssertEqual(store.status().activeBundleId, "broken-v3")

        let rolledBack = store.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout")
        XCTAssertTrue(rolledBack)
        XCTAssertEqual(store.status().activeBundleId, "good-v2")
        XCTAssertFalse(store.needsBootHealthCheck())
        XCTAssertTrue(store.quarantinedBundleIds().contains("broken-v3"))
        XCTAssertEqual(store.resolveFile(relativePath: "")?.data, v2Files["index.html"])
    }

    func testWatchdogRollbackFallsBackToBuiltinWhenNoPrevious() async throws {
        let builtinHTML = Data("<html>builtin</html>".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": builtinHTML])

        let badFiles = ["index.html": Data("<html>broken-v2</html>".utf8)]
        let badManifest = try makeManifestJSON(bundleId: "broken-v2", files: badFiles)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, badManifest) : (200, badFiles["index.html"]!)
        }

        let store = makeStore()
        _ = await store.refreshIfNeeded(force: true)
        _ = store.commitPendingSwap()
        XCTAssertEqual(store.status().activeSource, "sandbox")

        XCTAssertTrue(store.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout"))
        XCTAssertEqual(store.status().activeSource, "builtin")
        XCTAssertEqual(store.status().activeBundleId, "builtin-1")
        XCTAssertEqual(store.resolveFile(relativePath: "")?.data, builtinHTML)
    }

    func testQuarantinedBundleIsNotRedownloaded() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])

        let badFiles = ["index.html": Data("<html>bad</html>".utf8)]
        let badManifest = try makeManifestJSON(bundleId: "bad-bundle", files: badFiles)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, badManifest) : (200, badFiles["index.html"]!)
        }

        let store = makeStore()
        _ = await store.refreshIfNeeded(force: true)
        _ = store.commitPendingSwap()
        XCTAssertTrue(store.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout"))

        PackMockURLProtocol.requestedPaths = []
        let secondOutcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(secondOutcome, .upToDate("builtin-1"))
        XCTAssertFalse(PackMockURLProtocol.requestedPaths.contains(where: { $0.hasSuffix("/index.html") }))
    }

    func testMarkCurrentBundleHealthyClearsWatchdogRequirement() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])

        let v2Files = ["index.html": Data("<html>v2</html>".utf8)]
        let m2 = try makeManifestJSON(bundleId: "bundle-2", files: v2Files)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, m2) : (200, v2Files["index.html"]!)
        }

        let store = makeStore()
        _ = await store.refreshIfNeeded(force: true)
        _ = store.commitPendingSwap()
        XCTAssertTrue(store.needsBootHealthCheck())

            XCTAssertTrue(store.markCurrentBundleHealthy())
        XCTAssertFalse(store.needsBootHealthCheck())
        XCTAssertFalse(store.rollbackUnhealthyActiveBundle(reason: "false_alarm"))
        XCTAssertEqual(store.status().activeBundleId, "bundle-2")

        let swapExp = expectation(description: "didSwapNotification posted")
        let token = NotificationCenter.default.addObserver(
            forName: AppPackStore.didSwapNotification,
            object: store,
            queue: .main
        ) { note in
            if (note.userInfo?["bundleId"] as? String) == "bundle-3" {
                swapExp.fulfill()
            }
        }
        defer { NotificationCenter.default.removeObserver(token) }

        let m3 = try makeManifestJSON(bundleId: "bundle-3", files: ["index.html": Data("<html>v3</html>".utf8)])
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, m3) : (200, Data("<html>v3</html>".utf8))
        }
        _ = await store.refreshIfNeeded(force: true)
        XCTAssertTrue(store.commitPendingSwap().swapped)
        await fulfillment(of: [swapExp], timeout: 2.0)
    }

    func testSha256MismatchRejectedBuiltinUpgradeEvictsAndPreviewUsesPreviewManifest() async throws {
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])

        // 1) SHA-256 校验失败拒绝写入
        let realHTML = Data("<html>real</html>".utf8)
        let manifest = try makeManifestJSON(bundleId: "bundle-tampered", files: ["index.html": realHTML])
        PackMockURLProtocol.responder = { req in
            if req.url?.path.hasSuffix("/pack-manifest.signed.json") == true { return (200, manifest) }
            return (200, Data("<html>corrupted-byte-mismatch!</html>".utf8))
        }
        let store = makeStore(builtinId: "1.1.17+1:builtin-1")
        let failedOutcome = await store.refreshIfNeeded(force: true)
        if case .failed = failedOutcome {
            // expected
        } else {
            XCTFail("Expected .failed on corrupted file, got \(failedOutcome)")
        }

        // 2) preview 通道请求 pack-manifest-preview.json
        let previewHTML = Data("<html>preview</html>".utf8)
        let previewManifest = try makeManifestJSON(bundleId: "bundle-preview", files: ["index.html": previewHTML])
        PackMockURLProtocol.requestedPaths = []
        PackMockURLProtocol.responder = { req in
            if req.url?.path.hasSuffix("/pack-manifest-preview.signed.json") == true { return (200, previewManifest) }
            if req.url?.path.hasSuffix("/index.html") == true { return (200, previewHTML) }
            return (404, Data())
        }
        store.updateChannel = .preview
        let previewOutcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(previewOutcome, .readyToSwap("bundle-preview"))
        XCTAssertTrue(PackMockURLProtocol.requestedPaths.contains(where: { $0.hasSuffix("/pack-manifest-preview.signed.json") }))
        _ = store.commitPendingSwap()
        XCTAssertEqual(store.status().activeSource, "sandbox")

        // 3) 原生壳升级（builtinId 变更）自动淘汰旧沙盒包
        let upgradedStore = makeStore(builtinId: "1.1.18+2:builtin-2")
        XCTAssertEqual(upgradedStore.status().activeSource, "builtin")
        XCTAssertEqual(upgradedStore.status().activeBundleId, "builtin-1")
    }

    func testIncompatibleProtocolVersionIsIgnoredSafely() async throws {
        let builtinHTML = Data("<html>builtin</html>".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": builtinHTML])

        let futureHTML = Data("<html>v99</html>".utf8)
        let futureManifest = try makeManifestJSON(
            bundleId: "bundle-proto-99",
            files: ["index.html": futureHTML],
            shellProtocolVersion: 99
        )
        PackMockURLProtocol.responder = { req in
            if req.url?.path.hasSuffix("/pack-manifest.signed.json") == true { return (200, futureManifest) }
            if req.url?.path.hasSuffix("/index.html") == true { return (200, futureHTML) }
            return (404, Data())
        }

        let store = makeStore()
        let outcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(outcome, .upToDate("builtin-1"))
        XCTAssertEqual(store.status().activeBundleId, "builtin-1")
        XCTAssertEqual(store.status().lastError, "incompatible_protocol:99")
        XCTAssertNil(store.status().pendingBundleId)
        XCTAssertFalse(PackMockURLProtocol.requestedPaths.contains(where: { $0.hasSuffix("/index.html") }))
    }

    func testShellTabsJsonResolvedFromHotPackOverBuiltin() async throws {
        let builtinTabs = Data("{\"schemaVersion\":1,\"tabs\":{\"explore\":{\"route\":\"/explore\"}}}".utf8)
        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: [
            "index.html": Data("<html>builtin</html>".utf8),
            "api-static/shell-tabs.json": builtinTabs,
        ])

        let hotTabs = Data("{\"schemaVersion\":1,\"tabs\":{\"explore\":{\"route\":\"/explore/figures\"}}}".utf8)
        let hotFiles = [
            "index.html": Data("<html>v2</html>".utf8),
            "api-static/shell-tabs.json": hotTabs,
        ]
        let hotManifest = try makeManifestJSON(bundleId: "bundle-tabs-v2", files: hotFiles)
        PackMockURLProtocol.responder = { req in
            let p = req.url?.path ?? ""
            if p.hasSuffix("/pack-manifest.signed.json") { return (200, hotManifest) }
            if p.hasSuffix("/index.html") { return (200, hotFiles["index.html"]!) }
            if p.hasSuffix("/api-static/shell-tabs.json") { return (200, hotTabs) }
            return (404, Data())
        }

        let store = makeStore()
        XCTAssertEqual(store.resolveFile(relativePath: "api-static/shell-tabs.json")?.data, builtinTabs)

        let outcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(outcome, .readyToSwap("bundle-tabs-v2"))
        _ = store.commitPendingSwap()
        XCTAssertEqual(store.resolveFile(relativePath: "api-static/shell-tabs.json")?.data, hotTabs)
    }

    func testSvgPathParserShellDrawerLinksAndCommitSwapRejectsQuarantined() async throws {
        XCTAssertNotNil(ShellSvgPathParser.parse("M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5"))
        XCTAssertNotNil(ShellSvgPathParser.parse("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z"))
        XCTAssertNil(ShellSvgPathParser.parse(nil))
        XCTAssertNil(ShellSvgPathParser.parse(""))
        XCTAssertNil(ShellSvgPathParser.parse("not-an-svg-path"))

        let jsonTabs = """
        {
          "schemaVersion": 2,
          "maxSlots": 7,
          "showLabel": false,
          "drawerLinks": [
            { "id": "about", "route": "/about", "section": "support", "label": { "zh-CN": "关于我们", "en": "About" } },
            { "id": "ext", "route": "https://askbible.me", "section": "reading", "label": { "en": "Portal" } }
          ],
          "slots": [
            { "slot": 1, "id": "home", "mode": "native-home", "iconSvgPath": "M3 12l9-9 9 9v9h-6v-6H9v6H3z", "iconSvgFill": false },
            { "slot": 2, "id": "extra6", "mode": "web", "route": "/explore/figures", "iconSvgPath": "M12 2L15 9H22L16 14L18 21L12 17L6 21L8 14L2 9H9Z", "iconSvgFill": true }
          ]
        }
        """
        let decoded = try JSONDecoder().decode(ShellTabsConfig.self, from: Data(jsonTabs.utf8))
        XCTAssertEqual(decoded.resolvedSlots().count, 2)
        XCTAssertEqual(decoded.resolvedSlots()[1].iconSvgFill, true)
        XCTAssertEqual(decoded.resolvedDrawerLinks().count, 2)
        XCTAssertEqual(decoded.resolvedDrawerLinks()[0].label(for: .zhTW), "关于我们")
        XCTAssertNotNil(decoded.resolvedDrawerLinks()[1].externalURL)

        _ = try writePack(dir: builtinDir, bundleId: "builtin-1", files: ["index.html": Data("<html>builtin</html>".utf8)])
        let badFiles = ["index.html": Data("<html>bad-staged</html>".utf8)]
        let badManifest = try makeManifestJSON(bundleId: "bundle-quarantined", files: badFiles)
        PackMockURLProtocol.responder = { req in
            (req.url?.path.hasSuffix("/pack-manifest.signed.json") == true) ? (200, badManifest) : (200, badFiles["index.html"]!)
        }
        let store = makeStore()
        let badOutcome = await store.refreshIfNeeded(force: true)
        XCTAssertEqual(badOutcome, .readyToSwap("bundle-quarantined"))
        XCTAssertTrue(store.commitPendingSwap().swapped)
        XCTAssertTrue(store.rollbackUnhealthyActiveBundle(reason: "test_quarantine"))

        // If staged manifest manually appears later for an already-quarantined bundle, commitPendingSwap refuses it
        let stagingDir = rootDir.appendingPathComponent("staging", isDirectory: true)
        _ = try writePack(dir: stagingDir, bundleId: "bundle-quarantined", files: badFiles)
        let res = store.commitPendingSwap()
        XCTAssertFalse(res.swapped)
        XCTAssertEqual(res.reason, "incompatible_or_quarantined")
    }
}
