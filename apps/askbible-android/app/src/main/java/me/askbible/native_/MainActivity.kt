package me.askbible.native_

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.systemBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import me.askbible.native_.audio.AmbientPlayer
import me.askbible.native_.audio.AudioFastStart
import me.askbible.native_.audio.AudioInterruptionMonitor
import me.askbible.native_.audio.ChapterAudioPlayer
import me.askbible.native_.audio.DevotionalPlayer
import me.askbible.native_.audio.LoopMode
import me.askbible.native_.audio.MusicPlayer
import me.askbible.native_.data.AchievementStore
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.AppLocalePrefs
import me.askbible.native_.data.AppPackStore
import me.askbible.native_.data.BibleCatalog
import me.askbible.native_.data.BookRef
import me.askbible.native_.data.ChapterAudioSource
import me.askbible.native_.data.EndpointsStore
import me.askbible.native_.data.GoldenVerseAudioSource
import me.askbible.native_.data.MedalXP
import me.askbible.native_.data.MemberAuthStore
import me.askbible.native_.data.MemberReadingSyncEngine
import me.askbible.native_.data.PackStore
import me.askbible.native_.data.ReadChrome
import me.askbible.native_.data.ReadDisplayLocale
import me.askbible.native_.data.ReadingActivityStore
import me.askbible.native_.data.RemoteBookNames
import me.askbible.native_.data.RemoteTranslations
import me.askbible.native_.data.RnLegacyMigration
import me.askbible.native_.data.ScriptureTranslation
import me.askbible.native_.data.SearchPrefs
import me.askbible.native_.data.SolidJoys
import me.askbible.native_.data.TranslationDownloader
import me.askbible.native_.data.TranslationPrefs
import me.askbible.native_.data.VerseBookmarkStore
import me.askbible.native_.data.VerseHighlightStore
import me.askbible.native_.data.name
import me.askbible.native_.home.HomeVerseController
import me.askbible.native_.home.NatureHomePrefs
import me.askbible.native_.home.ReadingPlanStore
import me.askbible.native_.ui.AppAppearance
import me.askbible.native_.ui.AppPackWebView
import me.askbible.native_.ui.AppTextSizingHost
import me.askbible.native_.ui.LocalParchment
import me.askbible.native_.ui.OnboardingPrefs
import me.askbible.native_.ui.ParchmentBackground
import me.askbible.native_.update.AppUpdater
import me.askbible.native_.update.MigrateGate
import me.askbible.native_.update.PlayUpdateGate
import me.askbible.native_.update.RatePrompt
import me.askbible.native_.update.UpdateGate
import java.time.LocalDate
import kotlin.math.roundToInt

object VerseDeepLinkBus {
    var pendingKey by mutableStateOf<String?>(null)
    var pendingRoute by mutableStateOf<String?>(null)

    private fun safeInternalRoute(raw: String?): String? {
        val trimmed = raw?.trim() ?: return null
        if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null
        return trimmed
    }

    fun deliver(rawUrl: String?) {
        val u = rawUrl?.let { runCatching { android.net.Uri.parse(it) }.getOrNull() } ?: return
        val scheme = u.scheme?.lowercase() ?: return
        val host = u.host?.lowercase() ?: ""
        if (scheme == "askbible") {
            if (host == "verse") {
                u.getQueryParameter("key")?.takeIf { it.isNotBlank() }?.let { pendingKey = it }
                return
            }
            if (host == "open") {
                val rawRoute = u.getQueryParameter("route")
                    ?: u.path?.takeIf { it.isNotBlank() }?.let { p ->
                        val q = u.encodedQuery?.takeIf { it.isNotBlank() }?.let { "?$it" } ?: ""
                        "$p$q"
                    }
                safeInternalRoute(rawRoute)?.let { pendingRoute = it }
                return
            }
            if (host.isNotEmpty()) {
                val tail = if (u.path.isNullOrEmpty() || u.path == "/") "" else u.path
                val q = u.encodedQuery?.takeIf { it.isNotBlank() }?.let { "?$it" } ?: ""
                safeInternalRoute("/$host$tail$q")?.let { pendingRoute = it }
            }
            return
        }
        if (scheme == "https" && (host == "askbible.me" || host == "www.askbible.me" || host == "xd.askbible.me")) {
            val pathPart = u.path?.takeIf { it.isNotBlank() } ?: "/"
            val q = u.encodedQuery?.takeIf { it.isNotBlank() }?.let { "?$it" } ?: ""
            safeInternalRoute("$pathPart$q")?.let { pendingRoute = it }
        }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        EndpointsStore.attach(this)
        RemoteTranslations.attach(cacheDir)
        VerseDeepLinkBus.deliver(intent?.dataString)
        runCatching { AppPackStore.promotePendingOnBoot(this) }
        AppPackStore.startPeriodicPolling(this)
        RatePrompt.noteLaunch(this)
        setContent {
            AppAppearance {
                AppTextSizingHost {
                    RootScreen()
                    UpdateGate()
                    MigrateGate.Host()
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        EndpointsStore.refreshInBackground()
        PackStore.refreshInstalledPacksInBackground(this)
        AppPackStore.refreshInBackground(this)
        AppUpdater.checkInBackground(this)
        PlayUpdateGate.start(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        VerseDeepLinkBus.deliver(intent.dataString)
    }
}

private fun hostActivity(context: android.content.Context): android.app.Activity? {
    var c: android.content.Context? = context
    while (c is android.content.ContextWrapper) {
        if (c is android.app.Activity) return c
        c = c.baseContext
    }
    return null
}

/**
 * D-358 终极纯轻壳宿主：
 * - 全部业务 UI（自然首页、1–7 槽位底栏、音乐、播放坞、地图、读经、计划、探索、设置、欢迎、邮箱登录）均由唯一全屏 `AppPackWebView`（`v4/app-pack`）承接；
 * - 原生层 0 业务页面：只守护四路无状态播放器（支持 URL 透传与热更动态曲库）、锁屏线控、离线 SQLite、防封探测、通用深链与热更看门狗。
 */
@Composable
private fun RootScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val configuration = LocalConfiguration.current
    val lifecycle = androidx.compose.ui.platform.LocalLifecycleOwner.current.lifecycle

    var reloadToken by remember { mutableIntStateOf(0) }
    var initialKernelRoute by remember { mutableStateOf("/web") }
    var pendingBackgroundReload by remember { mutableStateOf(false) }

    val localeOverride by remember { mutableStateOf(AppLocalePrefs.read(context)) }
    val systemLocale = remember(configuration) {
        AppLocale.fromLanguageTag(configuration.locales[0]?.toLanguageTag() ?: "")
    }
    val appLocale = localeOverride ?: systemLocale
    AppLocale.current = appLocale

    val translationPrefs = remember { TranslationPrefs(context) }
    val downloader = remember { TranslationDownloader(context) }
    val translation by remember { mutableStateOf(translationPrefs.read().primary) }

    val auth = remember { MemberAuthStore(context) }

    val bookmarks = remember { VerseBookmarkStore(context) }
    val searchPrefs = remember { SearchPrefs(context) }
    val highlights = remember { VerseHighlightStore(context) }
    val plans = remember { ReadingPlanStore(context) }
    val activity = remember { ReadingActivityStore(context) }
    val achievements = remember { AchievementStore(context) }
    val naturePrefs = remember { NatureHomePrefs(context) }

    LaunchedEffect(Unit) { achievements.attach(activity, plans, bookmarks, highlights) }
    val syncEngine = remember {
        MemberReadingSyncEngine(context).also {
            it.attach(auth, plans, bookmarks, activity, searchPrefs, highlights, achievements)
            RnLegacyMigration.runOnce(context, it)
        }
    }
    LaunchedEffect(appLocale) { syncEngine.localeTag = { appLocale.tag } }
    LaunchedEffect(Unit) {
        withContext(Dispatchers.IO) { RemoteTranslations.refresh() }
    }
    LaunchedEffect(Unit) {
        activity.noteForeground()
        activity.touchHabitDay()
        activity.mergeRemoteHabit(plans.listenedDates)
        auth.verifyRemote()
        syncEngine.flushNow("foreground")
    }
    LaunchedEffect(auth.user?.id) {
        if (auth.user != null) syncEngine.flushNow("login")
        auth.refreshAdminFlag()
    }
    LaunchedEffect(plans.listenedDates) { activity.mergeRemoteHabit(plans.listenedDates) }
    LaunchedEffect(Unit) {
        var ticks = 0
        while (true) {
            kotlinx.coroutines.delay(15_000)
            activity.flushUsageTick()
            activity.touchHabitDay()
            ticks += 1
            if (ticks % 3 == 0) syncEngine.schedule("poll")
        }
    }

    // 后台 ON_STOP 自动切包并安全重载 WebView，严禁运行中覆盖在途分包
    DisposableEffect(context, lifecycle) {
        val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
        val listener: (String) -> Unit = { _ ->
            mainHandler.post { pendingBackgroundReload = true }
        }
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_STOP && pendingBackgroundReload) {
                runCatching { AppPackStore.commitPendingSwap(context) }
                pendingBackgroundReload = false
                reloadToken += 1
            }
        }
        AppPackStore.addReadyToSwapListener(listener)
        lifecycle.addObserver(observer)
        onDispose {
            AppPackStore.removeReadyToSwapListener(listener)
            lifecycle.removeObserver(observer)
        }
    }

    var lastListenTickAt by remember { mutableStateOf(-1.0) }
    val listenTarget = remember { mutableStateOf<Pair<String, Int>?>(null) }
    var activeAudioBook by remember { mutableStateOf<BookRef?>(null) }
    var activeAudioChapter by remember { mutableIntStateOf(1) }

    val audio = remember {
        ChapterAudioPlayer(context, scope).also { p ->
            p.onProgress = { t, playing ->
                activity.noteListenProgress(t, playing)
                if (!playing || t.isNaN() || t.isInfinite() || t < 0) {
                    lastListenTickAt = -1.0
                } else if (lastListenTickAt < 0) {
                    lastListenTickAt = t
                } else if (t - lastListenTickAt >= MedalXP.listenTickSeconds) {
                    lastListenTickAt = t
                    listenTarget.value?.let { (bid, ch) -> achievements.noteListenTick(bid, ch) }
                } else if (t < lastListenTickAt) {
                    lastListenTickAt = t
                }
            }
        }
    }
    val music = remember { MusicPlayer(context, scope) }
    val home = remember { HomeVerseController(context, scope) }
    val ambient = remember { AmbientPlayer(context, scope) }
    val devotional = remember { DevotionalPlayer(context, scope) }

    val resolveAudioJob = remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }
    val bgAudioJob = remember { kotlinx.coroutines.SupervisorJob() }
    val bgAudioScope = remember { kotlinx.coroutines.CoroutineScope(bgAudioJob + Dispatchers.Main.immediate) }

    fun loadChapterAudioNow(b: BookRef, ch: Int, tr: ScriptureTranslation = translation, autoPlay: Boolean) {
        activeAudioBook = b
        activeAudioChapter = ch
        listenTarget.value = b.id to ch
        resolveAudioJob.value?.cancel()
        resolveAudioJob.value = null
        val url = ChapterAudioSource.resolve(tr.id, b.id, b.number, b.nameEn, ch) ?: return
        val dispLoc = ReadDisplayLocale.resolve(appLocale, tr.language)
        val chromeLoc = ReadDisplayLocale.chrome(appLocale, tr.language)
        val bName = RemoteBookNames.name(context, tr, b.id) ?: b.name(dispLoc)
        val key = "${tr.id}.${b.id}.$ch"
        val title = ReadChrome.chapterTitle(bName, ch, chromeLoc)
        if (ChapterAudioSource.isResolverUrl(url)) {
            audio.beginResolving(key, title, autoPlay = autoPlay)
            resolveAudioJob.value = bgAudioScope.launch {
                val src = withContext(Dispatchers.IO) { ChapterAudioSource.fetchResolved(url, key) }
                if (src != null) audio.load(src, key, title, tr.id, b.id, ch, resolved = true, autoPlay = autoPlay)
                else audio.failResolving(key)
            }
        } else {
            audio.load(url, key, title, tr.id, b.id, ch, autoPlay = autoPlay)
        }
        if (autoPlay && ch < b.chapterCount) {
            val nextCh = ch + 1
            val nextUrl = ChapterAudioSource.resolve(tr.id, b.id, b.number, b.nameEn, nextCh)
            if (nextUrl != null) {
                val nextKey = "${tr.id}.${b.id}.$nextCh"
                if (ChapterAudioSource.isResolverUrl(nextUrl)) {
                    bgAudioScope.launch(Dispatchers.IO) {
                        ChapterAudioSource.fetchResolved(nextUrl, nextKey)?.let { AudioFastStart.prefetchHead(context, it) }
                    }
                } else {
                    AudioFastStart.prefetchHead(context, nextUrl)
                }
            }
        }
    }

    val skipNext: () -> Unit = {
        val cur = activeAudioBook
        val at = activeAudioChapter
        if (cur != null) {
            val nextCh = when {
                at < cur.chapterCount -> at + 1
                audio.loopMode == LoopMode.BOOK -> 1
                else -> 0
            }
            if (nextCh == at) {
                audio.seekTo(0.0)
                audio.resume()
            } else if (nextCh > 0) {
                loadChapterAudioNow(cur, nextCh, translation, autoPlay = true)
            }
        }
    }
    val currentSkipNext = rememberUpdatedState(skipNext)

    val setSleepTimerAll: (Int) -> Unit = { m ->
        val v = if (m > 0) m else null
        audio.setSleepTimer(v)
        music.setSleepTimer(v)
        home.setSleepTimer(v)
        ambient.setSleepTimer(v)
        devotional.setSleepTimer(v)
    }

    LaunchedEffect(translation.id) { home.setSource(translation) }
    LaunchedEffect(audio.isPlaying, music.isPlaying, home.voiceOn, devotional.isPlaying) {
        ambient.setDucked(audio.isPlaying || music.isPlaying || home.voiceOn || devotional.isPlaying)
    }

    LaunchedEffect(Unit) {
        AudioInterruptionMonitor.addRecoverer {
            if (!devotional.wantsPlayback) audio.recoverAfterInterruption()
            if (!audio.wantsPlayback && !devotional.wantsPlayback) music.recoverAfterInterruption()
            if (!audio.wantsPlayback) devotional.recoverAfterInterruption()
        }
        AudioInterruptionMonitor.start(context)
    }

    DisposableEffect(lifecycle) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            when (event) {
                androidx.lifecycle.Lifecycle.Event.ON_RESUME -> {
                    achievements.foreground = true
                    activity.noteForeground()
                    activity.touchHabitDay()
                    naturePrefs.rotateIfNewDay()
                    syncEngine.flushInBackground("foreground")
                    AudioInterruptionMonitor.onForeground()
                }
                androidx.lifecycle.Lifecycle.Event.ON_PAUSE -> {
                    achievements.foreground = false
                    activity.noteBackground()
                    music.saveResume()
                }
                else -> {}
            }
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }

    DisposableEffect(Unit) {
        audio.onWillPlay = { devotional.stop(); music.setDucked(true); home.stopVoice() }
        audio.onStopped = { music.setDucked(false) }
        audio.onSkipNext = { currentSkipNext.value() }
        audio.onFinished = {
            currentSkipNext.value()
            if (SolidJoys.availableFor(appLocale, auth.isAdmin)) {
                val day = SolidJoys.day(LocalDate.now())
                if (day?.audio != null) devotional.play(day.md, day.audio, "${day.dateLabel} ${day.title}")
            }
        }
        music.onWillPlay = { devotional.pause(); music.setDucked(audio.isPlaying); if (home.voiceOn && ambient.isOn) ambient.stop() }
        home.player.onWillPlay = { audio.pause(); devotional.stop(); if (music.isPlaying && ambient.isOn) ambient.stop() }
        devotional.onWillPlay = { audio.pause(); home.stopVoice(); music.pause() }
        devotional.onStopped = { music.setDucked(audio.isPlaying) }
        ambient.onWillPlay = { if ((home.voiceOn || audio.isPlaying || devotional.isPlaying) && music.isPlaying) music.pause() }
        music.restorePlaybackIfNeeded()
        onDispose {
            resolveAudioJob.value?.cancel()
            bgAudioJob.cancel()
            audio.release()
            music.release()
            home.release()
            ambient.release()
            devotional.release()
        }
    }

    val deepLinkKey = VerseDeepLinkBus.pendingKey
    LaunchedEffect(deepLinkKey) {
        val key = deepLinkKey ?: return@LaunchedEffect
        VerseDeepLinkBus.pendingKey = null
        val loc = GoldenVerseAudioSource.parseVerseKey(key) ?: return@LaunchedEffect
        OnboardingPrefs.complete(context)
        initialKernelRoute = "/read/${loc.bookId}/${loc.chapter}?verse=${loc.verse}"
        reloadToken += 1
    }

    val deepLinkRoute = VerseDeepLinkBus.pendingRoute
    LaunchedEffect(deepLinkRoute) {
        val route = deepLinkRoute ?: return@LaunchedEffect
        VerseDeepLinkBus.pendingRoute = null
        OnboardingPrefs.complete(context)
        initialKernelRoute = route
        reloadToken += 1
    }

    val isPhone = configuration.smallestScreenWidthDp < 600
    LaunchedEffect(isPhone) {
        if (!isPhone) return@LaunchedEffect
        hostActivity(context)?.requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER
    }

    val sysBars = WindowInsets.systemBars.asPaddingValues()
    val cutout = WindowInsets.displayCutout.asPaddingValues()
    val topSafeDp = maxOf(
        sysBars.calculateTopPadding().value.roundToInt(),
        cutout.calculateTopPadding().value.roundToInt(),
        0,
    )
    val navBottomDp = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding().value.roundToInt()

    Box(Modifier.fillMaxSize()) {
        ParchmentBackground(theme = LocalParchment.current)

        androidx.compose.runtime.key(reloadToken) {
            AppPackWebView(
                initialRoute = initialKernelRoute,
                modifier = Modifier.fillMaxSize(),
                locale = appLocale,
                topInsetDp = topSafeDp,
                bottomInsetDp = navBottomDp,
                chromeBottomDp = 0,
                isActiveTab = true,
                handleSystemBack = true,
                pureWebShell = true,
                chapterAudio = audio,
                musicPlayer = music,
                homeController = home,
                ambientPlayer = ambient,
                authStore = auth,
                translationDownloader = downloader,
                onSetSleepTimer = { setSleepTimerAll(it) },
                onPlayChapter = { bId, ch, _ ->
                    BibleCatalog.book(bId)?.let { loadChapterAudioNow(it, ch, translation, autoPlay = true) }
                },
                onAuthSignIn = null,
                onAuthSignOut = { scope.launch { syncEngine.prepareSignOut(); auth.signOut() } },
                onSetTheme = { mode ->
                    context.getSharedPreferences("askbible.appearance", android.content.Context.MODE_PRIVATE)
                        .edit().putString("mode", mode).apply()
                },
                onPackReadyToSwap = { _ -> music.reloadCatalogFromPack() },
                onBack = { hostActivity(context)?.moveTaskToBack(true) },
            )
        }
    }
}
