import Foundation
import Combine
import Security
#if canImport(UIKit)
import UIKit
#endif

/// 五款圣经应用（AskBible / 看到 / 查到 / 听到 / 诗歌）同团队（AJ2998VZH6）共享钥匙串通行证
enum SharedPassportKeychain {
    private static let accessGroup = "AJ2998VZH6.me.askbible.shared"
    private static let service = "me.askbible.passport.v1"
    private static let account = "active_session"

    enum State {
        case active(MemberSession, updatedAtMs: Int64)
        case signedOut(updatedAtMs: Int64)
        case empty
    }

    private static func baseQuery() -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccessGroup as String: accessGroup,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }

    static func read() -> State {
        var q = baseQuery()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        let status = SecItemCopyMatching(q as CFDictionary, &out)
        guard status == errSecSuccess,
              let data = out as? Data,
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return .empty
        }
        let updatedAtMs = (obj["updatedAtMs"] as? NSNumber)?.int64Value ?? 0
        if (obj["signedOut"] as? Bool) == true {
            return .signedOut(updatedAtMs: updatedAtMs)
        }
        if let parsed = MemberAuthRules.parseSession(data) {
            return .active(parsed, updatedAtMs: updatedAtMs)
        }
        return .empty
    }

    static func writeActive(_ session: MemberSession) {
        let dict: [String: Any] = [
            "sessionToken": session.sessionToken,
            "expiresAt": session.expiresAt,
            "user": [
                "id": session.user.id,
                "email": session.user.email,
                "name": session.user.name,
                "locale": session.user.locale as Any,
                "isAdmin": session.user.isAdmin ?? false,
                "createdAt": session.user.createdAt as Any,
            ],
            "updatedAtMs": Int64(Date().timeIntervalSince1970 * 1000),
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: dict) else { return }
        SecItemDelete(baseQuery() as CFDictionary)
        var add = baseQuery()
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(add as CFDictionary, nil)
    }

    static func writeSignedOut() {
        let dict: [String: Any] = [
            "signedOut": true,
            "updatedAtMs": Int64(Date().timeIntervalSince1970 * 1000),
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: dict) else { return }
        SecItemDelete(baseQuery() as CFDictionary)
        var add = baseQuery()
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(add as CFDictionary, nil)
    }
}

/// 会员登录状态（DECISIONS D-44：`askbible-sync` 1 年滑动会话 + 6 位邮箱验证码 ）。
/// 保留完整的 `sessionGeneration` 隔离：退出或切换账号后，任何在途旧请求绝不能恢复旧会话或覆盖新昵称。
@MainActor
final class MemberAuthStore: ObservableObject {
    @Published private(set) var user: MemberUser?
    @Published private(set) var isAdmin = false
    @Published private(set) var bootstrapped = false
    /// 邮件「确认登录」配对数字（屏幕上显示的那个）；nil = 旧服务端或没在等
    @Published private(set) var emailLinkPick: Int?
    private var emailLinkPendingId: String?
    private var session: MemberSession?
    private let defaults: UserDefaults
    private let syncSharedKeychain: Bool
    private var foregroundObserver: NSObjectProtocol?
    private static let savedAtKey = "askbible.mobile.member-session.savedAtMs"
    /// Changes on authentication attempts/logout, including a new login to the same account.
    /// A response from an older generation must never restore a signed-out session.
    private(set) var sessionGeneration: UInt64 = 0
    private var verifyTask: Task<String?, Never>?
    private var verifySourceToken: String?

    var sessionToken: String? { session?.sessionToken }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        self.syncSharedKeychain = (defaults === UserDefaults.standard)
        if let data = defaults.data(forKey: MemberAuthRules.sessionKey),
           let s = MemberAuthRules.parseSession(data) {
            session = s
            user = s.user
            isAdmin = s.user.isAdmin ?? defaults.bool(forKey: "is-admin.\(s.user.id)")
        } else {
            defaults.removeObject(forKey: MemberAuthRules.sessionKey)
        }
        if syncSharedKeychain {
            reconcileWithSharedKeychain(onInit: true)
            #if canImport(UIKit)
            foregroundObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.willEnterForegroundNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                Task { @MainActor in
                    self?.reconcileWithSharedKeychain(onInit: false)
                }
            }
            #endif
        }
        bootstrapped = true
    }

    deinit {
        if let obs = foregroundObserver {
            NotificationCenter.default.removeObserver(obs)
        }
    }

    private func reconcileWithSharedKeychain(onInit: Bool) {
        guard syncSharedKeychain else { return }
        let localSavedMs = Int64(defaults.double(forKey: Self.savedAtKey))
        switch SharedPassportKeychain.read() {
        case .active(let sharedSession, _):
            if session?.sessionToken != sharedSession.sessionToken || session?.user.id != sharedSession.user.id {
                persist(sharedSession, writeShared: false)
                if !onInit {
                    Task { await verifyRemote() }
                }
            }
        case .signedOut(let outMs):
            if session != nil && outMs > localSavedMs {
                persist(nil, writeShared: false)
            } else if let current = session, localSavedMs >= outMs {
                SharedPassportKeychain.writeActive(current)
            }
        case .empty:
            if let current = session {
                SharedPassportKeychain.writeActive(current)
            }
        }
    }

    func refreshAdminFlag() async {
        await verifyRemote()
    }

    /// 拿一个有效会话 token：距过期不足 24 小时时后台滑动续期一次（合并并发调用）；429/5xx/断网保留当前有效会话
    func ensureFreshToken() async -> String? {
        guard let s = session else { return nil }
        if MemberAuthRules.secondsUntilExpiry(s) <= 0 {
            persist(nil)
            return nil
        }
        guard MemberAuthRules.secondsUntilExpiry(s) < 86_400 else {
            return s.sessionToken
        }
        return await refreshSlidingSession(s)
    }

    private func refreshSlidingSession(_ s: MemberSession) async -> String? {
        let generation = sessionGeneration
        let task: Task<String?, Never>
        if let existing = verifyTask, verifySourceToken == s.sessionToken {
            task = existing
        } else {
            verifyTask?.cancel()
            let token = s.sessionToken
            let sourceUser = s.user
            let sourceExpires = s.expiresAt
            let newTask = Task { @MainActor [weak self] () -> String? in
                do {
                    let verified = try await AskBibleSyncClient.verify(token: token)
                    guard let self, generation == self.sessionGeneration else { return nil }
                    guard let current = self.session, current.sessionToken == token, current.user.id == sourceUser.id else {
                        return self.session?.sessionToken
                    }
                    if var remoteUser = verified?.user {
                        guard remoteUser.id == sourceUser.id else { return nil }
                        if current.user.name != sourceUser.name { remoteUser.name = current.user.name }
                        if current.user.locale != sourceUser.locale { remoteUser.locale = current.user.locale }
                        remoteUser.createdAt = remoteUser.createdAt ?? current.user.createdAt
                        let next = MemberSession(sessionToken: token, expiresAt: verified?.expiresAt ?? sourceExpires, user: remoteUser)
                        self.persist(next)
                        return next.sessionToken
                    } else {
                        self.persist(nil)
                        return nil
                    }
                } catch {
                    guard let self, generation == self.sessionGeneration, let current = self.session else { return nil }
                    return MemberAuthRules.secondsUntilExpiry(current) > 0 ? current.sessionToken : nil
                }
            }
            verifySourceToken = s.sessionToken
            verifyTask = newTask
            task = newTask
        }
        let result = await task.value
        if verifyTask == task { verifyTask = nil; verifySourceToken = nil }
        guard generation == sessionGeneration else { return nil }
        return result
    }

    @discardableResult
    private func invalidatePendingAuthentication() -> UInt64 {
        sessionGeneration &+= 1
        verifyTask?.cancel(); verifyTask = nil; verifySourceToken = nil
        return sessionGeneration
    }

    private func persist(_ s: MemberSession?, writeShared: Bool = true) {
        if session?.user.id != s?.user.id { invalidatePendingAuthentication() }
        session = s
        user = s?.user
        let nowMs = Double(Int64(Date().timeIntervalSince1970 * 1000))
        if let s {
            let admin = s.user.isAdmin ?? defaults.bool(forKey: "is-admin.\(s.user.id)")
            isAdmin = admin
            defaults.set(admin, forKey: "is-admin.\(s.user.id)")
            defaults.set(nowMs, forKey: Self.savedAtKey)
            if let data = try? JSONEncoder().encode(s) {
                defaults.set(data, forKey: MemberAuthRules.sessionKey)
            }
            if syncSharedKeychain && writeShared {
                SharedPassportKeychain.writeActive(s)
            }
        } else {
            isAdmin = false
            defaults.removeObject(forKey: MemberAuthRules.sessionKey)
            defaults.removeObject(forKey: Self.savedAtKey)
            if syncSharedKeychain && writeShared {
                SharedPassportKeychain.writeSignedOut()
            }
        }
    }

    /// 纯轻壳统一内核邮箱登录成功后，同步写入原生会话与共享 Keychain。
    func adoptWebSession(sessionToken: String, expiresAt: String?, user: MemberUser) {
        let token = sessionToken.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !token.isEmpty, !token.contains("."), !user.id.isEmpty, !user.email.isEmpty else { return }
        let validExpiry = expiresAt.flatMap { ISO8601DateFormatter.flexible($0) != nil ? $0 : nil }
            ?? MemberAuthRules.expiresAtISO(expiresAtSeconds: nil)
        persist(MemberSession(sessionToken: token, expiresAt: validExpiry, user: user))
    }

    /// 启动后校验会话：401/403 清掉本机会话；断网或 5xx 保留本机会话
    func verifyRemote() async {
        let generation = sessionGeneration
        guard let s = session else { return }
        _ = await refreshSlidingSession(s)
        guard generation == sessionGeneration else { return }
    }

    /// 发送 6 位邮箱验证码（成功返回 nil，失败返回错误文案）
    func sendOtp(email: String, locale: String) async -> String? {
        switch await AskBibleSyncClient.sendOtp(email: email, locale: locale) {
        case .ok(_, let pendingId, let pick):
            emailLinkPendingId = pendingId
            emailLinkPick = pendingId == nil ? nil : pick
            return nil
        case .failed(let error, _):
            return error
        }
    }

    /// 校验 6 位邮箱验证码并登录（成功返回 nil，失败返回错误文案）
    func verifyOtp(email: String, code: String, name: String? = nil, locale: String) async -> String? {
        let generation = invalidatePendingAuthentication()
        let result = await AskBibleSyncClient.verifyOtp(email: email, code: code, name: name, locale: locale)
        guard generation == sessionGeneration, !Task.isCancelled else { return "cancelled" }
        switch result {
        case .ok(let s):
            clearEmailLink()
            persist(s)
            return nil
        case .failed(let error, _):
            return error
        }
    }

    enum EmailLinkOutcome { case done, waiting, expired }

    /// 原窗口每 2 秒问一次：邮件里点对数字后自动登进
    func pollEmailLink(locale: String) async -> EmailLinkOutcome {
        guard let pendingId = emailLinkPendingId else { return .expired }
        let generation = sessionGeneration
        let result = await AskBibleSyncClient.pollEmailLink(pendingId: pendingId, locale: locale)
        guard generation == sessionGeneration, emailLinkPendingId == pendingId, !Task.isCancelled else { return .waiting }
        switch result {
        case .ok(let s):
            clearEmailLink()
            persist(s)
            return .done
        case .pending, .network:
            return .waiting
        case .expired:
            clearEmailLink()
            return .expired
        }
    }

    func clearEmailLink() {
        emailLinkPendingId = nil
        emailLinkPick = nil
    }

    func signOut() {
        invalidatePendingAuthentication()
        let token = session?.sessionToken
        persist(nil)
        if let token { Task { await AskBibleSyncClient.signOut(token: token) } }
    }

    /// 原子注销账户（`DELETE /v1/auth/account`）：成功才清本机态，失败保留本机数据
    func deleteAccount() async -> String? {
        let generation = sessionGeneration
        guard let s = session, MemberAuthRules.secondsUntilExpiry(s) > 0 else { return "unauthorized" }
        let err = await AskBibleSyncClient.deleteAccount(token: s.sessionToken)
        guard generation == sessionGeneration, !Task.isCancelled else { return "unauthorized" }
        if err == nil {
            persist(nil)
            return nil
        }
        return err
    }

    /// 改称呼：先改本机（立即生效），再写服务端 profile
    func updateDisplayName(_ raw: String) async -> Bool {
        let name = MemberAuthRules.normalizeDisplayName(raw)
        guard MemberAuthRules.isValidDisplayName(name), let s = session else { return false }
        var u = s.user; u.name = name
        persist(MemberSession(sessionToken: s.sessionToken, expiresAt: s.expiresAt, user: u))
        _ = await AskBibleSyncClient.updateDisplayName(token: s.sessionToken, name: name, locale: u.locale)
        return true
    }
}
