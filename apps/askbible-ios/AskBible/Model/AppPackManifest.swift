import CryptoKit
import Foundation

/// D-47 / D-355 `pack-manifest.json`、本地状态 `active.json` 与路径/哈希/协议代际校验纯模型。
extension AppPackStore {
    static let supportedShellProtocolVersion = 1
    static let packTrackPath = "v4/app-pack"

    enum UpdateChannel: String, Codable, Equatable {
        case stable
        case preview
    }

    struct FileMeta: Codable, Equatable {
        let size: Int
        let sha256: String
    }

    struct Manifest: Codable, Equatable {
        let schemaVersion: Int
        let shellProtocolVersion: Int?
        let bundleId: String
        let builtAt: String
        let entry: String
        let files: [String: FileMeta]

        init(
            schemaVersion: Int,
            shellProtocolVersion: Int? = AppPackStore.supportedShellProtocolVersion,
            bundleId: String,
            builtAt: String,
            entry: String,
            files: [String: FileMeta]
        ) {
            self.schemaVersion = schemaVersion
            self.shellProtocolVersion = shellProtocolVersion
            self.bundleId = bundleId
            self.builtAt = builtAt
            self.entry = entry
            self.files = files
        }
    }

    // MARK: 清单签名（O-71 / D-364）
    // 新壳只认 `pack-manifest.signed.json`：{format, keyId, payload(清单原文), signature(base64url, P-256 r||s)}。
    // 公钥与 tools/lib/pack-signing.mjs、安卓 AppPackSignature.kt 逐字一致；backup 用于主钥泄露时换签，不用发版。
    static let signedManifestFileName = "pack-manifest.signed.json"
    static let signedPreviewManifestFileName = "pack-manifest-preview.signed.json"
    static let signedEnvelopeFormat = "askbible-pack-signed-v1"
    static let trustedPackPublicKeys: [String: String] = [
        "primary": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHb5cEqLxE0KFkwqVO2q5ZCIuaWoCEyL1tbFrunCcIm/ZgXz8anEyCzB2BhBI1RSog61bN2KCzXJc5rZdDuOB+w==",
        "cold": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE0Ke6qHk3fibQgIWMvZIQPlQewtWHCpKD2FCFQ9I9ohM3wBnyKX9ui+DMDGqI386Tt2l6YhuNWJro1RTtT4FAGA==",
        "backup": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7NWHA/E4qP4dFud2wTa0QYro2WoHaJlI3S37LQW9X/IxQTz0ooShJbVv2TS4D/SJsDzWIonWvVe/pmlIGfXv4w==",
    ]
    /// 仅单元测试注入临时公钥用
    static var trustedPublicKeysOverride: [String: P256.Signing.PublicKey]?

    private struct SignedEnvelope: Decodable {
        let format: String
        let keyId: String
        let payload: String
        let signature: String
    }

    private static func trustedPublicKey(_ keyId: String) -> P256.Signing.PublicKey? {
        if let override = trustedPublicKeysOverride { return override[keyId] }
        guard let b64 = trustedPackPublicKeys[keyId], let der = Data(base64Encoded: b64) else { return nil }
        return try? P256.Signing.PublicKey(derRepresentation: der)
    }

    private static func base64URLDecode(_ raw: String) -> Data? {
        var s = raw.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while s.count % 4 != 0 { s += "=" }
        return Data(base64Encoded: s)
    }

    /// 钥匙代际：一旦见过更高代际（backup）签的清单，就永久拒收低代际（primary）——主钥泄露后改用 backup 签即可把它作废，不用发版。
    static let keyGenerations: [String: Int] = ["primary": 1, "backup": 2, "cold": 3]

    /// 验签通过返回清单原文字节，否则 nil（任何字段缺失、未知 keyId、签名长度不对都算失败）。
    static func verifiedManifestPayload(from data: Data) -> Data? {
        verifiedManifest(from: data, minKeyGeneration: 1)?.payload
    }

    /// 验签 + 钥匙代际检查；返回清单原文与签名钥的代际
    static func verifiedManifest(from data: Data, minKeyGeneration: Int) -> (payload: Data, keyGeneration: Int)? {
        guard let env = try? JSONDecoder().decode(SignedEnvelope.self, from: data),
              env.format == signedEnvelopeFormat,
              let generation = keyGenerations[env.keyId], generation >= minKeyGeneration,
              let key = trustedPublicKey(env.keyId),
              let sigData = base64URLDecode(env.signature), sigData.count == 64,
              let sig = try? P256.Signing.ECDSASignature(rawRepresentation: sigData) else { return nil }
        let payload = Data(env.payload.utf8)
        return key.isValidSignature(sig, for: payload) ? (payload, generation) : nil
    }

    /// builtAt 不得晚于「现在 + 2 天」（容忍时钟偏差）；解析不了的一律不信
    static func isPlausibleBuiltAt(_ raw: String, now: Date = Date()) -> Bool {
        let f = ISO8601DateFormatter()
        guard let d = f.date(from: raw) else { return false }
        return d.timeIntervalSince(now) < 2 * 24 * 3600
    }

    static func isCompatibleProtocol(_ manifest: Manifest) -> Bool {
        (manifest.shellProtocolVersion ?? 1) <= supportedShellProtocolVersion
    }

    struct ActiveState: Codable, Equatable {
        let bundleId: String
        let installedOnBuiltinId: String
        let activatedAt: String
        let verified: Bool?
        let channel: String?

        init(
            bundleId: String,
            installedOnBuiltinId: String,
            activatedAt: String,
            verified: Bool? = nil,
            channel: String? = nil
        ) {
            self.bundleId = bundleId
            self.installedOnBuiltinId = installedOnBuiltinId
            self.activatedAt = activatedAt
            self.verified = verified
            self.channel = channel
        }
    }

    struct Status: Equatable {
        let activeBundleId: String?
        let activeSource: String
        let pendingBundleId: String?
        let installedOnBuiltinId: String?
        let currentBuiltinId: String
        let lastCheckedAt: String?
        let isChecking: Bool
        let lastError: String?
        let channel: String
        let isCurrentBundleVerified: Bool
        let quarantinedBundleIds: [String]
    }

    struct SwapResult: Equatable {
        let swapped: Bool
        let bundleId: String?
        let activatedAt: String?
        let reason: String?
    }

    enum CheckOutcome: Equatable {
        case throttled
        case upToDate(String?)
        case readyToSwap(String)
        case unreachable
        case failed(String)
    }

    static func readManifest(at url: URL) -> Manifest? {
        guard let data = try? Data(contentsOf: url),
              let manifest = try? JSONDecoder().decode(Manifest.self, from: data),
              isValidManifest(manifest) else { return nil }
        return manifest
    }

    static func isValidManifest(_ manifest: Manifest) -> Bool {
        guard manifest.schemaVersion >= 1,
              !manifest.bundleId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              isValidSafePath(manifest.entry),
              manifest.files[manifest.entry] != nil,
              !manifest.files.isEmpty else {
            return false
        }
        for (path, meta) in manifest.files {
            guard isValidSafePath(path),
                  meta.size >= 0,
                  meta.sha256.trimmingCharacters(in: .whitespacesAndNewlines).count == 64 else {
                return false
            }
        }
        return true
    }

    static func isValidSafePath(_ relPath: String) -> Bool {
        !relPath.isEmpty && !relPath.hasPrefix("/") && !relPath.contains("\\") && !relPath.contains("..")
    }

    static func fileMatches(_ url: URL, expectedSize: Int, expectedSha256: String) -> Bool {
        let fm = FileManager.default
        guard fm.fileExists(atPath: url.path),
              let attrs = try? fm.attributesOfItem(atPath: url.path),
              let size = (attrs[.size] as? NSNumber)?.intValue,
              size == expectedSize,
              let actualSha = PackStore.sha256Hex(of: url)?.lowercased() else {
            return false
        }
        return actualSha == expectedSha256.lowercased()
    }

    static func verifyDirectory(_ dir: URL, matches manifest: Manifest) -> Bool {
        for (relPath, meta) in manifest.files {
            guard isValidSafePath(relPath) else { return false }
            let fileURL = dir.appendingPathComponent(relPath)
            if !fileMatches(fileURL, expectedSize: meta.size, expectedSha256: meta.sha256) {
                return false
            }
        }
        return true
    }
}
