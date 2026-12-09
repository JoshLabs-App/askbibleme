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
