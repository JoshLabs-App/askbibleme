import SwiftUI
import UIKit
import WebKit

/// D-47 / D-50 统一纯静态内核 10% 原生轻壳容器（`askbible-pack://app/index.html?route=<encoded>`）。
struct AppPackWebView: View {
    let initialRoute: String
    let locale: AppLocale
    var topInset: Double = 48
    var bottomInset: Double = 92
    var suspendWebMedia: Bool = false
    var reloadRevision: Int = 0
    var pureWebShell: Bool = false
    var extraState: [String: Any] = [:]
    var appPackStore: AppPackStore = .shared
    var chapterAudio: ChapterAudioPlayer? = nil
    var musicPlayer: MusicPlayer? = nil
    var homeController: HomeVerseController? = nil
    var ambientPlayer: AmbientPlayer? = nil
    var authStore: MemberAuthStore? = nil
    var scriptureStore: ScriptureStore? = nil
    var onLoadChapterAudio: ((String, Int, String?, Bool) -> Void)? = nil
    var onSetSleepTimer: ((Int) -> Void)? = nil
    var onSetTheme: ((String) -> Void)? = nil
    var onOpenAuth: (() -> Void)? = nil
    var onSignOut: (() async -> Void)? = nil
    var onOpenChapter: (String, Int) -> Void = { _, _ in }
    var onSelectTab: (String) -> Void = { _ in }
    var onBack: () -> Void = {}
    var onResumeReading: () -> Void = {}

    @Environment(\.parchment) private var theme

    static var isAvailable: Bool {
        AppPackStore.shared.hasAvailablePack()
    }

    var isAvailable: Bool {
        appPackStore.hasAvailablePack()
    }

    var body: some View {
        if isAvailable {
            ZStack {
                ParchmentBackground(theme: theme)
                    .ignoresSafeArea()

                AppPackWebViewRepresentable(
                    initialRoute: Self.normalizedRoute(initialRoute),
                    locale: locale,
                    isDark: theme.isDark,
                    underPageColor: UIColor(theme.canvas),
                    topInset: topInset,
                    bottomInset: bottomInset,
                    suspendWebMedia: suspendWebMedia,
                    reloadRevision: reloadRevision,
                    pureWebShell: pureWebShell,
                    extraState: extraState,
                    appPackStore: appPackStore,
                    chapterAudio: chapterAudio,
                    musicPlayer: musicPlayer,
                    homeController: homeController,
                    ambientPlayer: ambientPlayer,
                    authStore: authStore,
                    scriptureStore: scriptureStore,
                    onLoadChapterAudio: onLoadChapterAudio,
                    onSetSleepTimer: onSetSleepTimer,
                    onSetTheme: onSetTheme,
                    onOpenAuth: onOpenAuth,
                    onSignOut: onSignOut,
                    onOpenChapter: onOpenChapter,
                    onSelectTab: onSelectTab,
                    onBack: onBack,
                    onResumeReading: onResumeReading
                )
                .ignoresSafeArea()
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    static func normalizedRoute(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return "/" }
        return trimmed.hasPrefix("/") ? trimmed : "/\(trimmed)"
    }
}

private struct AppPackWebViewRepresentable: UIViewRepresentable {
    let initialRoute: String
    let locale: AppLocale
    let isDark: Bool
    let underPageColor: UIColor
    let topInset: Double
    let bottomInset: Double
    let suspendWebMedia: Bool
    let reloadRevision: Int
    let pureWebShell: Bool
    let extraState: [String: Any]
    let appPackStore: AppPackStore
    let chapterAudio: ChapterAudioPlayer?
    let musicPlayer: MusicPlayer?
    let homeController: HomeVerseController?
    let ambientPlayer: AmbientPlayer?
    let authStore: MemberAuthStore?
    let scriptureStore: ScriptureStore?
    let onLoadChapterAudio: ((String, Int, String?, Bool) -> Void)?
    let onSetSleepTimer: ((Int) -> Void)?
    let onSetTheme: ((String) -> Void)?
    let onOpenAuth: (() -> Void)?
    let onSignOut: (() async -> Void)?
    let onOpenChapter: (String, Int) -> Void
    let onSelectTab: (String) -> Void
    let onBack: () -> Void
    let onResumeReading: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(
            appPackStore: appPackStore,
            onOpenChapter: onOpenChapter,
            onSelectTab: onSelectTab,
            onBack: onBack,
            onResumeReading: onResumeReading
        )
    }

    func makeUIView(context: Context) -> WKWebView {
        let coord = context.coordinator
        bindNativeServices(coord)

        let config = coord.bridge.makeWebViewConfiguration(appPackStore: appPackStore)
        let stateJSON = encodeStateJSON()
        coord.lastStateJSON = stateJSON
        coord.lastLocale = locale
        coord.lastIsDark = isDark

        let preloadJS = Self.makeSyncScript(stateJSON: stateJSON, locale: locale.rawValue, isDark: isDark)
        config.userContentController.addUserScript(
            WKUserScript(source: preloadJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )

        let webView = WKWebView(frame: .zero, configuration: config)
        NativeMediaBridge.hardenWebView(webView)
        webView.underPageBackgroundColor = underPageColor
        webView.navigationDelegate = coord
        webView.uiDelegate = coord
        coord.webView = webView

        let queryItems = [
            URLQueryItem(name: "locale", value: locale.rawValue),
            URLQueryItem(name: "theme", value: isDark ? "dark" : "light"),
            URLQueryItem(name: "dark", value: isDark ? "1" : "0"),
            URLQueryItem(name: "embedded", value: "1"),
        ]
        coord.currentRoute = initialRoute
        coord.lastQueryItems = queryItems
        coord.lastReloadRevision = reloadRevision
        coord.applyWebMediaSuspension(webView, suspended: suspendWebMedia)
        coord.bridge.loadAppPack(in: webView, route: initialRoute, queryItems: queryItems)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        let coord = context.coordinator
        bindNativeServices(coord)
        coord.onOpenChapter = onOpenChapter
        coord.onSelectTab = onSelectTab
        coord.onBack = onBack
        coord.onResumeReading = onResumeReading
        coord.currentRoute = initialRoute
        coord.lastQueryItems = [
            URLQueryItem(name: "locale", value: locale.rawValue),
            URLQueryItem(name: "theme", value: isDark ? "dark" : "light"),
            URLQueryItem(name: "dark", value: isDark ? "1" : "0"),
            URLQueryItem(name: "embedded", value: "1"),
        ]
        webView.underPageBackgroundColor = underPageColor
        coord.applyWebMediaSuspension(webView, suspended: suspendWebMedia)

        if coord.lastReloadRevision != reloadRevision {
            coord.lastReloadRevision = reloadRevision
            coord.lastStateJSON = encodeStateJSON()
            coord.lastLocale = locale
            coord.lastIsDark = isDark
            coord.resetBootHealthForReload()
            coord.bridge.loadAppPack(in: webView, route: initialRoute, queryItems: coord.lastQueryItems)
            return
        }

        let stateJSON = encodeStateJSON()
        let changed = stateJSON != coord.lastStateJSON
            || locale != coord.lastLocale
            || isDark != coord.lastIsDark
        guard changed else { return }

        coord.lastStateJSON = stateJSON
        coord.lastLocale = locale
        coord.lastIsDark = isDark
        if coord.didFinishInitialLoad {
            coord.pushStateToWeb(webView, stateJSON: stateJSON, locale: locale.rawValue, isDark: isDark)
        }
    }

    private func bindNativeServices(_ coord: Coordinator) {
        coord.bridge.chapterAudio = chapterAudio
        coord.bridge.musicPlayer = musicPlayer
        coord.bridge.homeController = homeController
        coord.bridge.ambientPlayer = ambientPlayer
        coord.bridge.authStore = authStore
        coord.bridge.scriptureStore = scriptureStore
        coord.bridge.onLoadChapterAudio = onLoadChapterAudio
        coord.bridge.onSetSleepTimer = onSetSleepTimer
        coord.bridge.onSetTheme = onSetTheme
        coord.bridge.onOpenAuth = onOpenAuth
        coord.bridge.onSignOut = onSignOut
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        coordinator.teardown(webView: webView)
    }

    private func encodeStateJSON() -> String {
        var dict = extraState
        dict["route"] = initialRoute
        dict["pureWebShell"] = pureWebShell
        dict["siteBase"] = Endpoints.siteBase
        dict["mediaBase"] = Endpoints.mediaBase
        dict["apiBase"] = Endpoints.apiBase
        dict["locale"] = locale.rawValue
        dict["theme"] = isDark ? "dark" : "light"
        dict["dark"] = isDark
        dict["topInset"] = Int(topInset.rounded())
        dict["bottomInset"] = Int(bottomInset.rounded())
        guard JSONSerialization.isValidJSONObject(dict),
              let data = try? JSONSerialization.data(withJSONObject: dict, options: [.sortedKeys]),
              let json = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return json
    }

    fileprivate static func domSyncHeaderBodyJS(stateJSON: String, locale: String, isDark: Bool) -> String {
        let safeLocale = locale.replacingOccurrences(of: "'", with: "\\'")
        let themeMode = isDark ? "dark" : "light"
        let isDarkLiteral = isDark ? "true" : "false"
        return """
          var root = document.documentElement;
          var next = \(stateJSON);
          if (root) {
            if (!next.pureWebShell) {
              root.classList.toggle('dark', \(isDarkLiteral));
              root.dataset.theme = '\(themeMode)';
              root.lang = '\(safeLocale)';
              root.style.colorScheme = '\(themeMode)';
            }
            if (typeof next.topInset === 'number') {
              root.style.setProperty('--askbible-top-inset', next.topInset + 'px');
            }
            if (typeof next.bottomInset === 'number') {
              root.style.setProperty('--askbible-bottom-inset', next.bottomInset + 'px');
            }
            if (typeof next.chromeBottom === 'number' && next.chromeBottom > 0) {
              root.style.setProperty('--askbible-chrome-bottom', next.chromeBottom + 'px');
            } else {
              root.style.removeProperty('--askbible-chrome-bottom');
            }
            if (next.pureWebShell) {
              root.dataset.pureWebShell = '1';
              if (typeof next.topInset === 'number') {
                root.style.setProperty('--askbible-safe-top', next.topInset + 'px');
              }
              if (typeof next.bottomInset === 'number') {
                root.style.setProperty('--askbible-safe-bottom', next.bottomInset + 'px');
              }
            } else {
              delete root.dataset.pureWebShell;
            }
          }
          window.__ASKBIBLE_INIT__ = next;
        """
    }

    private static func makeSyncScript(stateJSON: String, locale: String, isDark: Bool) -> String {
        let body = domSyncHeaderBodyJS(stateJSON: stateJSON, locale: locale, isDark: isDark)
        return "(function(){\n\(body)\n  window.__lastNativeRoute = next.route || '/';\n})();"
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        let bridge = NativeMediaBridge()
        let appPackStore: AppPackStore
        weak var webView: WKWebView?
        var onOpenChapter: (String, Int) -> Void
        var onSelectTab: (String) -> Void
        var onBack: () -> Void
        var onResumeReading: () -> Void
        var lastStateJSON = "{}"
        var lastLocale: AppLocale = .zhCN
        var lastIsDark = false
        var didFinishInitialLoad = false
        var currentRoute = "/"
        var lastQueryItems: [URLQueryItem] = []
        var lastReloadRevision = 0
        private var crashReloadTimestamps: [TimeInterval] = []
        private var navRetryScheduled = false
        private var desiredSuspendWebMedia = false
        private var lastSuspendedWebMedia: Bool?
        private var customStoreObserver: NSObjectProtocol?
        private var bootWatchdogTask: Task<Void, Never>?
        private var didReceiveBootHealthy = false

        func applyWebMediaSuspension(_ webView: WKWebView, suspended: Bool) {
            desiredSuspendWebMedia = suspended
            guard lastSuspendedWebMedia != suspended else { return }
            lastSuspendedWebMedia = suspended
            webView.setAllMediaPlaybackSuspended(suspended, completionHandler: nil)
        }

        init(
            appPackStore: AppPackStore,
            onOpenChapter: @escaping (String, Int) -> Void,
            onSelectTab: @escaping (String) -> Void,
            onBack: @escaping () -> Void,
            onResumeReading: @escaping () -> Void
        ) {
            self.appPackStore = appPackStore
            self.onOpenChapter = onOpenChapter
            self.onSelectTab = onSelectTab
            self.onBack = onBack
            self.onResumeReading = onResumeReading
            super.init()

            bridge.onOpenChapter = { [weak self] bookId, chapter in self?.onOpenChapter(bookId, chapter) }
            bridge.onSetTab = { [weak self] tab in self?.onSelectTab(tab) }
            bridge.onBack = { [weak self] in self?.onBack() }
            bridge.onResumeReading = { [weak self] in self?.onResumeReading() }
            bridge.dispatcher.onBootHealthy = { [weak self] in
                self?.didReceiveBootHealthy = true
                self?.bootWatchdogTask?.cancel()
                self?.bootWatchdogTask = nil
            }
            bridge.dispatcher.onBootFailed = { [weak self] reason in
                guard let self, !self.didReceiveBootHealthy else { return }
                guard self.appPackStore.needsBootHealthCheck(),
                      self.appPackStore.rollbackUnhealthyActiveBundle(reason: "boot_failed:\(reason)"),
                      let webView = self.webView else { return }
                self.resetBootHealthForReload()
                self.bridge.loadAppPack(in: webView, route: self.currentRoute, queryItems: self.lastQueryItems)
            }

            if appPackStore !== AppPackStore.shared {
                customStoreObserver = NotificationCenter.default.addObserver(
                    forName: AppPackStore.readyToSwapNotification,
                    object: appPackStore,
                    queue: .main
                ) { [weak self] note in
                    guard let bundleId = note.userInfo?["bundleId"] as? String else { return }
                    Task { @MainActor [weak self] in
                        self?.bridge.dispatcher.emit(event: "pack.readyToSwap", payload: ["bundleId": bundleId])
                    }
                }
            }
        }

        func teardown(webView: WKWebView) {
            bootWatchdogTask?.cancel()
            bootWatchdogTask = nil
            if let token = customStoreObserver {
                NotificationCenter.default.removeObserver(token)
                customStoreObserver = nil
            }
            bridge.detach(from: webView)
            webView.navigationDelegate = nil
            webView.uiDelegate = nil
        }

        /// 外站链接（听到 / 查到 / 更多 App / App Store 等）交给系统打开，不在 app-pack 容器里整页跳走（D-270）。
        static func shouldOpenExternally(_ url: URL) -> Bool {
            guard let scheme = url.scheme?.lowercased() else { return false }
            // 自身容器（askbible-pack）与内联资源留在 WebView；其余（https / tingdao: / chadao: / mailto 等）交给系统
            switch scheme {
            case "askbible-pack", "about", "blob", "data", "javascript", "file": return false
            default: return true
            }
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
            if isMainFrame,
               let url = navigationAction.request.url,
               Self.shouldOpenExternally(url) {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        /// `target="_blank"`：WKWebView 默认什么都不做，这里改为交给系统打开。
        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let url = navigationAction.request.url, Self.shouldOpenExternally(url) {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            didFinishInitialLoad = true
            navRetryScheduled = false
            lastSuspendedWebMedia = nil
            applyWebMediaSuspension(webView, suspended: desiredSuspendWebMedia)
            pushStateToWeb(webView, stateJSON: lastStateJSON, locale: lastLocale.rawValue, isDark: lastIsDark)
            bridge.dispatcher.emitAudioState()
            if let pendingBundleId = appPackStore.status().pendingBundleId, !pendingBundleId.isEmpty {
                bridge.dispatcher.emit(event: "pack.readyToSwap", payload: ["bundleId": pendingBundleId])
            }
            scheduleBootWatchdogIfNeeded(for: webView)
        }

        func resetBootHealthForReload() {
            didFinishInitialLoad = false
            didReceiveBootHealthy = false
            bootWatchdogTask?.cancel()
            bootWatchdogTask = nil
        }

        private func scheduleBootWatchdogIfNeeded(for webView: WKWebView) {
            bootWatchdogTask?.cancel()
            bootWatchdogTask = nil
            guard appPackStore.needsBootHealthCheck(), !didReceiveBootHealthy else { return }
            bootWatchdogTask = Task { @MainActor [weak self, weak webView] in
                try? await Task.sleep(nanoseconds: 6_000_000_000)
                guard !Task.isCancelled, let self, let webView else { return }
                guard !self.didReceiveBootHealthy, self.appPackStore.needsBootHealthCheck() else { return }
                if self.appPackStore.rollbackUnhealthyActiveBundle(reason: "boot_watchdog_timeout") {
                    self.resetBootHealthForReload()
                    self.lastSuspendedWebMedia = nil
                    self.bridge.loadAppPack(in: webView, route: self.currentRoute, queryItems: self.lastQueryItems)
                }
            }
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleNavigationFailure(webView, error: error)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleNavigationFailure(webView, error: error)
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            resetBootHealthForReload()
            lastSuspendedWebMedia = nil
            let now = Date().timeIntervalSince1970
            crashReloadTimestamps = crashReloadTimestamps.filter { now - $0 < 30 }
            if crashReloadTimestamps.count >= 2,
               appPackStore.rollbackUnhealthyActiveBundle(reason: "webkit_crash_loop", force: true) {
                crashReloadTimestamps.removeAll()
                bridge.loadAppPack(in: webView, route: currentRoute, queryItems: lastQueryItems)
                return
            }
            guard crashReloadTimestamps.count < 3 else { return }
            crashReloadTimestamps.append(now)
            bridge.loadAppPack(in: webView, route: currentRoute, queryItems: lastQueryItems)
        }

        private func handleNavigationFailure(_ webView: WKWebView, error: Error) {
            let nsErr = error as NSError
            if nsErr.domain == NSURLErrorDomain && nsErr.code == NSURLErrorCancelled { return }
            let failingURL = nsErr.userInfo[NSURLErrorFailingURLErrorKey] as? URL ?? webView.url
            guard failingURL?.scheme?.lowercased() == LocalPackURLSchemeHandler.scheme, !navRetryScheduled else { return }
            navRetryScheduled = true
            resetBootHealthForReload()
            lastSuspendedWebMedia = nil
            Task { @MainActor [weak self, weak webView] in
                try? await Task.sleep(nanoseconds: 500_000_000)
                guard let self, let webView else { return }
                self.bridge.loadAppPack(in: webView, route: self.currentRoute, queryItems: self.lastQueryItems)
            }
        }

        func pushStateToWeb(_ webView: WKWebView, stateJSON: String, locale: String, isDark: Bool) {
            let header = AppPackWebViewRepresentable.domSyncHeaderBodyJS(stateJSON: stateJSON, locale: locale, isDark: isDark)
            let js = """
            (function(){
            \(header)
              if (window.askbibleUpdateState) window.askbibleUpdateState(next);
              if (window.__askbibleEmit) {
                window.__askbibleEmit('shell.stateChanged', next);
                if (!next.pureWebShell && next && next.route && window.__lastNativeRoute !== next.route) {
                  window.__lastNativeRoute = next.route;
                  var r = String(next.route);
                  var resolvedTab = (next && next.tabId) ? String(next.tabId) : 'read';
                  if (!next || !next.tabId) {
                    if (r === '/panorama' || r === '/journey') resolvedTab = 'panorama';
                    else if (r === '/plan' || r.indexOf('/read/plan') === 0) resolvedTab = 'plan';
                    else if (r.indexOf('/explore') === 0 || r === '/ex-libris' || r === '/figures' || r === '/prayer') resolvedTab = 'explore';
                  }
                  window.__askbibleEmit('shell.tabSelected', { tab: resolvedTab, route: next.route });
                }
              }
            })();
            """
            webView.evaluateJavaScript(js)
        }
    }
}
