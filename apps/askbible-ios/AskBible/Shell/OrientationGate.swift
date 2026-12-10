import UIKit
import UserNotifications

extension Notification.Name {
    static let askBibleReminderOpenRoute = Notification.Name("askbible.reminder.openRoute")
}

/// 方向闸：iPad 全程四个方向都能转（宽屏有对应版面）；
/// iPhone 默认只竖屏，只有首页（风景 + 金句）临时放开横屏观影。
/// Info.plist 声明了横屏（否则系统不让转），真正放不放由这里的 mask 决定。
enum OrientationGate {
    private static var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }
    nonisolated(unsafe) private(set) static var mask: UIInterfaceOrientationMask =
        UIDevice.current.userInterfaceIdiom == .pad ? .all : .portrait

    @MainActor
    static func allowLandscape(_ allow: Bool) {
        if isPad { return }
        let next: UIInterfaceOrientationMask = allow ? .allButUpsideDown : .portrait
        guard next != mask else { return }
        mask = next
        for scene in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) {
            for window in scene.windows { window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations() }
            // 离开首页时手机还横着：主动转回竖屏，别的页面不做横屏版面
            if next == .portrait, scene.interfaceOrientation.isLandscape {
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait)) { _ in }
            }
        }
    }
}

final class OrientationAppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    @MainActor static var pendingNotificationRoute: String?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        OrientationGate.mask
    }

    // MARK: 远程推送（O-71 / D-364）：壳只交令牌、点通知开 data.route，推什么由服务端 / 网页决定

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        PushRegistry.deliver(deviceToken.map { String(format: "%02x", $0) }.joined())
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        PushRegistry.deliver(nil)
    }

    /// 静默推送（content-available）：`action = "pack.check"` 时立即拉一次网页热更包，用来催全量手机尽快换新版
    func application(
        _ application: UIApplication,
        didReceiveRemoteNotification userInfo: [AnyHashable: Any],
        fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
    ) {
        guard (userInfo["action"] as? String) == "pack.check" else { completionHandler(.noData); return }
        // 系统只给约 30 秒：25 秒还没下完就先交差（下载任务继续跑，没下完的下次进前台接着下），免得被系统降低静默推送频率
        var done = false
        let finish: (UIBackgroundFetchResult) -> Void = { result in
            guard !done else { return }
            done = true
            completionHandler(result)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 25) { finish(.noData) }
        Task { @MainActor in
            let outcome = await AppPackStore.shared.refreshIfNeeded(force: true)
            if case .readyToSwap = outcome { finish(.newData) } else { finish(.noData) }
        }
    }

    /// App 在前台时照样弹横幅（推送和读经提醒都适用）
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .list, .sound])
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let rawRoute = response.notification.request.content.userInfo["route"] as? String
        if let safeRoute = ReadingReminder.safeInternalRoute(rawRoute) {
            Task { @MainActor in
                Self.pendingNotificationRoute = safeRoute
                NotificationCenter.default.post(
                    name: .askBibleReminderOpenRoute,
                    object: nil,
                    userInfo: ["route": safeRoute]
                )
            }
        }
        completionHandler()
    }
}

/// APNs 令牌中转：`push.register` / `push.getToken` 调 `requestToken()`，系统回调后交回网页。
@MainActor
enum PushRegistry {
    private(set) static var token: String?
    private static var waiters: [UUID: (String?) -> Void] = [:]
    static var onToken: ((String) -> Void)?

    /// 服务端按这个选 APNs 网关：Debug 包走 sandbox，TestFlight / App Store 走 production
    static var environment: String {
        #if DEBUG
        return "sandbox"
        #else
        return "production"
        #endif
    }

    nonisolated static func deliver(_ hex: String?) {
        Task { @MainActor in
            if let hex {
                token = hex
                onToken?(hex)
            }
            let pending = waiters.values
            waiters.removeAll()
            pending.forEach { $0(hex ?? token) }
        }
    }

    /// 向系统登记远程推送并等令牌，最多 10 秒；没开推送能力 / 无网络时回 nil
    static func requestToken() async -> String? {
        await withCheckedContinuation { (cont: CheckedContinuation<String?, Never>) in
            let id = UUID()
            var finished = false
            let finish: (String?) -> Void = { value in
                guard !finished else { return }
                finished = true
                cont.resume(returning: value)
            }
            waiters[id] = finish
            UIApplication.shared.registerForRemoteNotifications()
            DispatchQueue.main.asyncAfter(deadline: .now() + 10) {
                MainActor.assumeIsolated {
                    waiters.removeValue(forKey: id) // 超时也把自己摘掉，不累积
                    finish(token)
                }
            }
        }
    }
}
