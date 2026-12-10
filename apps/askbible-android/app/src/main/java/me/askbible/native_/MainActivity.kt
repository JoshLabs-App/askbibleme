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
import me.askbible.native_.audio.LoopMode
import me.askbible.native_.audio.MusicPlayer
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.AppLocalePrefs
import me.askbible.native_.data.AppPackStore
import me.askbible.native_.data.BibleCatalog
import me.askbible.native_.data.BookRef
import me.askbible.native_.data.ChapterAudioSource
import me.askbible.native_.data.EndpointsStore
import me.askbible.native_.data.GoldenVerseAudioSource
import me.askbible.native_.data.MemberAuthStore
import me.askbible.native_.data.PackStore
import me.askbible.native_.data.ReadChrome
import me.askbible.native_.data.ReadDisplayLocale
import me.askbible.native_.data.RemoteBookNames
import me.askbible.native_.data.RemoteTranslations
import me.askbible.native_.data.ScriptureTranslation
import me.askbible.native_.data.TranslationDownloader
import me.askbible.native_.data.TranslationPrefs
import me.askbible.native_.data.name
import me.askbible.native_.home.HomeVerseController
import me.askbible.native_.home.NatureHomePrefs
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
        deliverPushRoute(intent)
        me.askbible.native_.push.Push.currentActivity = java.lang.ref.WeakReference(this)
        me.askbible.native_.push.Push.ensureChannel(this)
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
        deliverPushRoute(intent)
    }

    override fun onResume() {
        super.onResume()
        me.askbible.native_.push.Push.currentActivity = java.lang.ref.WeakReference(this)
    }

    @Deprecated("ComponentActivity 仍转发到这里；用于推送通知权限回调")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        me.askbible.native_.push.Push.onRequestPermissionsResult(this, requestCode)
    }

    /** 后台收到的推送由系统弹通知，点开时 data 以 extras 带进来（O-71）：只认站内路径 */
    private fun deliverPushRoute(intent: Intent?) {
        if (intent?.data != null) return
        me.askbible.native_.push.Push.safeRoute(intent?.getStringExtra("route"))?.let {
            VerseDeepLinkBus.pendingRoute = it
            intent?.removeExtra("route") // 消费掉，Activity 重建时不重复跳
        }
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
    val naturePrefs = remember { NatureHomePrefs(context) }

    LaunchedEffect(Unit) {
        withContext(Dispatchers.IO) { RemoteTranslations.refresh() }
    }
    LaunchedEffect(Unit) {
        auth.verifyRemote()
    }
    LaunchedEffect(auth.user?.id) {
        auth.refreshAdminFlag()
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

    var activeAudioBook by remember { mutableStateOf<BookRef?>(null) }
    var activeAudioChapter by remember { mutableIntStateOf(1) }
    var activeAudioTranslation by remember { mutableStateOf(translation) }

    val audio = remember { ChapterAudioPlayer(context, scope) }
    val music = remember { MusicPlayer(context, scope) }
    val home = remember { HomeVerseController(context, scope) }
    val ambient = remember { AmbientPlayer(context, scope) }

    val resolveAudioJob = remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }
    val bgAudioJob = remember { kotlinx.coroutines.SupervisorJob() }
    val bgAudioScope = remember { kotlinx.coroutines.CoroutineScope(bgAudioJob + Dispatchers.Main.immediate) }

    fun loadChapterAudioNow(b: BookRef, ch: Int, tr: ScriptureTranslation = translation, autoPlay: Boolean) {
        activeAudioBook = b
        activeAudioChapter = ch
        activeAudioTranslation = tr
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
        val queued = audio.dequeueNext()
        if (queued != null) {
            if (queued.translationId.isNotEmpty()) {
                ScriptureTranslation.find(queued.translationId)?.let { activeAudioTranslation = it }
            }
            if (queued.bookId.isNotEmpty() && queued.chapter >= 1) {
                BibleCatalog.book(queued.bookId)?.let { activeAudioBook = it }
                activeAudioChapter = queued.chapter
            }
            audio.load(
                queued.url,
                queued.key,
                queued.title,
                queued.translationId,
                queued.bookId,
                queued.chapter,
                resolved = true,
                autoPlay = true,
            )
        } else {
            val cur = activeAudioBook
            val at = activeAudioChapter
            val tr = activeAudioTranslation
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
                    loadChapterAudioNow(cur, nextCh, tr, autoPlay = true)
                }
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
    }

    LaunchedEffect(translation.id) { home.setSource(translation) }
    LaunchedEffect(audio.isPlaying, music.isPlaying, home.voiceOn) {
        ambient.setDucked(audio.isPlaying || music.isPlaying || home.voiceOn)
    }

    LaunchedEffect(Unit) {
        AudioInterruptionMonitor.addRecoverer {
            audio.recoverAfterInterruption()
            if (!audio.wantsPlayback) music.recoverAfterInterruption()
        }
        AudioInterruptionMonitor.start(context)
    }

    DisposableEffect(lifecycle) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            when (event) {
                androidx.lifecycle.Lifecycle.Event.ON_RESUME -> {
                    naturePrefs.rotateIfNewDay()
                    AudioInterruptionMonitor.onForeground()
                }
                androidx.lifecycle.Lifecycle.Event.ON_PAUSE -> {
                    music.saveResume()
                }
                else -> {}
            }
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }

    DisposableEffect(Unit) {
        audio.onWillPlay = { music.setDucked(true); home.stopVoice() }
        audio.onStopped = { music.setDucked(false) }
        audio.onSkipNext = { currentSkipNext.value() }
        audio.onFinished = { currentSkipNext.value() }
        music.onWillPlay = { music.setDucked(audio.isPlaying); if (home.voiceOn && ambient.isOn) ambient.stop() }
        home.player.onWillPlay = { audio.pause(); if (music.isPlaying && ambient.isOn) ambient.stop() }
        ambient.onWillPlay = { if ((home.voiceOn || audio.isPlaying) && music.isPlaying) music.pause() }
        music.restorePlaybackIfNeeded()
        onDispose {
            resolveAudioJob.value?.cancel()
            bgAudioJob.cancel()
            audio.release()
            music.release()
            home.release()
            ambient.release()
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
                onPlayChapter = { bId, ch, tid ->
                    val tr = tid?.let { ScriptureTranslation.find(it) } ?: translation
                    BibleCatalog.book(bId)?.let { loadChapterAudioNow(it, ch, tr, autoPlay = true) }
                },
                onAuthSignIn = null,
                onAuthSignOut = { scope.launch { auth.signOut() } },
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
