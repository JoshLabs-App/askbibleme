import SwiftUI

@main
struct AskBibleApp: App {
    @UIApplicationDelegateAdaptor(OrientationAppDelegate.self) private var orientationDelegate

    var body: some Scene {
        WindowGroup {
            RootView()
                .modifier(ParchmentSchemeInjector())
                .modifier(AppTextSizeHost())
        }
    }
}

/// D-358 终极纯轻壳宿主：
/// - 全部业务界面（自然首页、1–7 槽位底栏、音乐、播放坞、地图、读经、计划、探索、设置、欢迎、邮箱登录）均由唯一纯静态内核 `AppPackWebView`（`v4/app-pack`）承接；
/// - 原生层仅守护系统底层（0 个业务页面）：三路音频与环境音后台无状态播放器（支持 URL 透传与动态曲库）、锁屏线控、离线 SQLite 分包路由、防封域探测、热更看门狗与系统定时提醒。
struct RootView: View {
    @Environment(\.parchment) private var parchmentTheme
    @Environment(\.scenePhase) private var scenePhase

    @StateObject private var store = ScriptureStore()
    @StateObject private var devotionals = SolidJoys()
    @StateObject private var devotional = DevotionalPlayer()
    @StateObject private var audio = ChapterAudioPlayer()
    @StateObject private var music = MusicPlayer()
    @StateObject private var home = HomeVerseController()
    @StateObject private var ambient = AmbientPlayer()
    @StateObject private var auth = MemberAuthStore()

    @State private var deviceLocale = AppLocale.device
    @State private var localeOverride = AppLocale.storedOverride
    private var appLocale: AppLocale { localeOverride ?? deviceLocale }

    private var displayLocale: AppLocale {
        ReadDisplayLocale.resolve(appLocale: appLocale, translationLanguage: store.translation.language)
    }

    private var titleLocale: AppLocale {
        ReadDisplayLocale.chrome(appLocale: appLocale, translationLanguage: store.translation.language)
    }

    @State private var initialKernelRoute: String = "/web"
    @State private var webReloadRevision: Int = 0
    @State private var activeAudioChapter: (book: BookRef, chapter: Int)?
    @State private var activeAudioTranslationId: String?

    private static func safeInternalRoute(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.hasPrefix("/"), !trimmed.hasPrefix("//") else { return nil }
        return trimmed
    }

    private func handleIncomingDeepLink(_ url: URL) {
        let scheme = url.scheme?.lowercased() ?? ""
        let host = url.host?.lowercased() ?? ""
        let comps = URLComponents(url: url, resolvingAgainstBaseURL: false)

        if scheme == "askbible" {
            if host == "verse",
               let rawKey = comps?.queryItems?.first(where: { $0.name == "key" })?.value,
               let loc = GoldenVerseAudioSource.parseVerseKey(rawKey) {
                OnboardingPrefs.complete()
                initialKernelRoute = "/read/\(loc.bookId)/\(loc.chapter)?verse=\(loc.verse)"
                webReloadRevision += 1
                return
            }
            if host == "open" {
                let rawRoute = comps?.queryItems?.first(where: { $0.name == "route" })?.value
                    ?? (url.path.isEmpty ? nil : url.path + (url.query.map { "?\($0)" } ?? ""))
                if let rawRoute, let safeRoute = Self.safeInternalRoute(rawRoute) {
                    OnboardingPrefs.complete()
                    initialKernelRoute = safeRoute
                    webReloadRevision += 1
                }
                return
            }
            if !host.isEmpty {
                let tail = url.path == "/" ? "" : url.path
                let query = url.query.map { "?\($0)" } ?? ""
                if let safeRoute = Self.safeInternalRoute("/\(host)\(tail)\(query)") {
                    OnboardingPrefs.complete()
                    initialKernelRoute = safeRoute
                    webReloadRevision += 1
                }
            }
            return
        }

        // O-71：授权里是 *.askbible.me，哪个子域归 AskBible 由该子域的 AASA 决定（查到 / 听到 / 诗歌各归各的），能进到这里的都交给网页路由
        if scheme == "https" && (host == "askbible.me" || host.hasSuffix(".askbible.me")) {
            let pathPart = url.path.isEmpty ? "/" : url.path
            let query = url.query.map { "?\($0)" } ?? ""
            if let safeRoute = Self.safeInternalRoute("\(pathPart)\(query)") {
                OnboardingPrefs.complete()
                initialKernelRoute = safeRoute
                webReloadRevision += 1
            }
        }
    }

    init() {
        AppLocale.current = AppLocale.storedOverride ?? AppLocale.device
    }

    private func bookLabel(_ book: BookRef) -> String {
        RemoteBookNames.name(store.translation, bookId: book.id) ?? book.name(displayLocale)
    }

    private func setSleepTimerAll(_ minutes: Int) {
        let m: Int? = minutes > 0 ? minutes : nil
        audio.setSleepTimer(minutes: m)
        music.setSleepTimer(minutes: m)
        home.setSleepTimer(minutes: m)
        ambient.setSleepTimer(minutes: m)
        devotional.setSleepTimer(minutes: m)
    }

    /// 锁屏切入 `.background` 后 SwiftUI 停止刷新，由命令式直调驱动章节音轨装填与连播。
    private func loadChapterAudioNow(book: BookRef, chapter: Int, translationId: String? = nil, autoPlay: Bool) {
        let tr = translationId.flatMap { ScriptureTranslation.find($0) } ?? store.translation
        guard let url = ChapterAudioSource.resolve(
            translationId: tr.id,
            bookId: book.id,
            bookNumber: book.number,
            bookName: book.name,
            chapter: chapter
        ) else { return }

        activeAudioChapter = (book, chapter)
        activeAudioTranslationId = tr.id
        let key = "\(tr.id).\(book.id).\(chapter)"
        let dispLoc = ReadDisplayLocale.resolve(appLocale: appLocale, translationLanguage: tr.language)
        let titleLoc = ReadDisplayLocale.chrome(appLocale: appLocale, translationLanguage: tr.language)
        let label = RemoteBookNames.name(tr, bookId: book.id) ?? book.name(dispLoc)
        let title = ReadChrome.chapterTitle(bookName: label, chapter: chapter, locale: titleLoc)
        if ChapterAudioSource.isResolverURL(url) {
            let tid = tr.id
            let bookId = book.id
            audio.beginResolving(key: key, title: title, autoPlay: autoPlay)
            Task { @MainActor in
                if let src = await ChapterAudioSource.fetchResolved(url, cacheKey: key) {
                    audio.load(
                        url: src,
                        key: key,
                        title: title,
                        translationId: tid,
                        bookId: bookId,
                        chapter: chapter,
                        resolved: true,
                        autoPlay: autoPlay
                    )
                } else {
                    audio.failResolving(key: key)
                }
            }
        } else {
            audio.load(
                url: url,
                key: key,
                title: title,
                translationId: tr.id,
                bookId: book.id,
                chapter: chapter,
                autoPlay: autoPlay
            )
        }

        if autoPlay, chapter < book.chapterCount {
            let nextChapter = chapter + 1
            if let nextURL = ChapterAudioSource.resolve(
                translationId: tr.id,
                bookId: book.id,
                bookNumber: book.number,
                bookName: book.name,
                chapter: nextChapter
            ) {
                let nextKey = "\(tr.id).\(book.id).\(nextChapter)"
                let ua = "AskBible.me/1.0 (iOS AVPlayer)"
                if ChapterAudioSource.isResolverURL(nextURL) {
                    Task.detached(priority: .utility) {
                        if let resolvedNext = await ChapterAudioSource.fetchResolved(nextURL, cacheKey: nextKey) {
                            AudioFastStart.shared.warmHeadRange(url: resolvedNext, userAgent: ua)
                        }
                    }
                } else {
                    AudioFastStart.shared.warmHeadRange(url: nextURL, userAgent: ua)
                }
            }
        }
    }

    private func skipToNextChapter() {
        if let queued = audio.dequeueNext() {
            if !queued.translationId.isEmpty { activeAudioTranslationId = queued.translationId }
            if let b = BibleCatalog.book(id: queued.bookId), queued.chapter >= 1 {
                activeAudioChapter = (b, queued.chapter)
            }
            audio.load(
                url: queued.url,
                key: queued.key,
                title: queued.title,
                translationId: queued.translationId,
                bookId: queued.bookId,
                chapter: queued.chapter,
                resolved: true,
                autoPlay: true
            )
            return
        }
        guard let opened = activeAudioChapter else { return }
        let tid = activeAudioTranslationId ?? (audio.loadedTranslationId.isEmpty ? store.translation.id : audio.loadedTranslationId)
        let count = store.chapterCount(translationId: tid, bookId: opened.book.id)
        let limit = count > 0 ? count : opened.book.chapterCount
        let nextChapter: Int
        if opened.chapter < limit {
            nextChapter = opened.chapter + 1
        } else if audio.loopMode == .book {
            nextChapter = 1
        } else {
            return
        }
        if nextChapter == opened.chapter {
            audio.seek(to: 0)
            audio.resume()
        } else {
            loadChapterAudioNow(book: opened.book, chapter: nextChapter, translationId: tid, autoPlay: true)
        }
    }

    var body: some View {
        ZStack {
            ParchmentBackground(theme: parchmentTheme)
                .ignoresSafeArea()

            GeometryReader { geo in
                AppPackWebView(
                    initialRoute: initialKernelRoute,
                    locale: appLocale,
                    topInset: Double(geo.safeAreaInsets.top),
                    bottomInset: Double(geo.safeAreaInsets.bottom),
                    suspendWebMedia: false,
                    reloadRevision: webReloadRevision,
                    pureWebShell: true,
                    extraState: [
                        "userId": auth.user?.id ?? "",
                        "userName": auth.user?.name ?? "",
                    ],
                    chapterAudio: audio,
                    musicPlayer: music,
                    homeController: home,
                    ambientPlayer: ambient,
                    authStore: auth,
                    scriptureStore: store,
                    onLoadChapterAudio: { bookId, ch, translationId, autoPlay in
                        if let b = BibleCatalog.book(id: bookId) {
                            loadChapterAudioNow(book: b, chapter: ch, translationId: translationId, autoPlay: autoPlay)
                        }
                    },
                    onSetSleepTimer: { mins in setSleepTimerAll(mins) },
                    onSetTheme: { mode in
                        UserDefaults.standard.set(mode, forKey: "askbible.appearance")
                    },
                    onOpenAuth: nil,
                    onSignOut: {
                        auth.signOut()
                    },
                    onOpenChapter: { bookId, ch in
                        if let b = BibleCatalog.book(id: bookId) {
                            activeAudioChapter = (b, ch)
                        }
                    }
                )
                .ignoresSafeArea()
            }
        }
        .onAppear {
            OrientationGate.allowLandscape(true)
            if let pendingRoute = OrientationAppDelegate.pendingNotificationRoute {
                OrientationAppDelegate.pendingNotificationRoute = nil
                if let safe = Self.safeInternalRoute(pendingRoute) {
                    initialKernelRoute = safe
                    webReloadRevision += 1
                }
            }
        }
        .environmentObject(store)
        .onOpenURL { url in
            handleIncomingDeepLink(url)
        }
        .onReceive(NotificationCenter.default.publisher(for: .askBibleReminderOpenRoute)) { note in
            if let raw = note.userInfo?["route"] as? String, let safe = Self.safeInternalRoute(raw) {
                OrientationAppDelegate.pendingNotificationRoute = nil
                initialKernelRoute = safe
                webReloadRevision += 1
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: AppPackStore.didSwapNotification)) { _ in
            music.reloadCatalogFromPack()
        }
        .onReceive(NotificationCenter.default.publisher(for: NSLocale.currentLocaleDidChangeNotification)) { _ in
            deviceLocale = .device
            if localeOverride == nil { AppLocale.current = deviceLocale }
        }
        .onChange(of: store.translation.id) { _, _ in
            Task {
                _ = await RemoteBookNames.ensure(store.translation)
                home.setSource(store.translation)
            }
            home.setSource(store.translation)
        }
        .onChange(of: audio.isPlaying) { _, playing in
            ambient.setDucked(playing || devotional.isPlaying)
        }
        .onChange(of: devotional.isPlaying) { _, playing in
            ambient.setDucked(playing || audio.isPlaying)
        }
        .task(id: "\(appLocale.rawValue).\(auth.user?.id ?? "").\(auth.isAdmin)") {
            await auth.refreshAdminFlag()
            if SolidJoys.available(locale: appLocale, isAdmin: auth.isAdmin) {
                await devotionals.load(locale: appLocale)
            }
        }
        .task {
            await Endpoints.refresh()
            await auth.verifyRemote()
            _ = await PackStore.refreshInstalledPacksIfNeeded(force: false)
            _ = await AppPackStore.shared.refreshIfNeeded(force: false)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                audio.recoverAfterInterruption()
                music.recoverAfterInterruption()
                Task {
                    await Endpoints.refresh()
                    _ = await PackStore.refreshInstalledPacksIfNeeded(force: false)
                    _ = await AppPackStore.shared.refreshIfNeeded(force: false)
                }
            } else {
                music.saveResume()
                if phase == .background,
                   AppPackStore.shared.status().pendingBundleId != nil,
                   AppPackStore.shared.commitPendingSwap().swapped {
                    webReloadRevision += 1
                }
            }
        }
        .onAppear {
            AppPackStore.shared.startPeriodicChecks()
            RatePrompt.noteLaunch()
            Task { await store.refreshRemoteCatalog() }
            home.setSource(store.translation)
            audio.onSkipNext = skipToNextChapter
            audio.onFinished = { skipToNextChapter() }
            devotional.onWillPlay = { audio.pause(); home.stopVoice(); music.setDucked(true) }
            devotional.onStopped = { music.setDucked(audio.isPlaying) }
            audio.onWillPlay = { [weak music, weak home] in devotional.stop(); music?.setDucked(true); home?.stopVoice() }
            audio.onStopped = { [weak music] in music?.setDucked(false) }
            music.onWillPlay = { [weak audio, weak home, weak ambient] in
                music.setDucked((audio?.isPlaying ?? false) || devotional.isPlaying)
                if home?.voiceOn == true, ambient?.isOn == true { ambient?.stop() }
            }
            home.player.onWillPlay = { [weak audio, weak music, weak ambient] in
                audio?.pause(); devotional.stop()
                if music?.isPlaying == true, ambient?.isOn == true { ambient?.stop() }
            }
            ambient.onWillPlay = { [weak audio, weak home, weak music] in
                let voice = (home?.voiceOn ?? false) || (audio?.isPlaying ?? false) || devotional.isPlaying
                if voice, music?.isPlaying == true { music?.pause() }
            }
            music.restorePlaybackIfNeeded()
        }
    }
}
