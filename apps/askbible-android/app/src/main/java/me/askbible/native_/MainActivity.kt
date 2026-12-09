package me.askbible.native_

import kotlin.math.roundToInt
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.layout.findRootCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.sp

import me.askbible.native_.data.SiteCopy
import me.askbible.native_.data.EndpointsStore
import me.askbible.native_.data.TranslationDownloader
import me.askbible.native_.data.ChapterLoader
import me.askbible.native_.data.name
import me.askbible.native_.data.ReadChrome
import me.askbible.native_.data.ReadDisplayLocale
import me.askbible.native_.data.AppLocale
import androidx.compose.ui.platform.LocalConfiguration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.statusBarsPadding
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.Endpoints
import me.askbible.native_.data.AppPackStore
import me.askbible.native_.update.AppUpdater
import me.askbible.native_.update.UpdateGate
import me.askbible.native_.update.PlayUpdateGate
import me.askbible.native_.update.MigrateGate
import me.askbible.native_.update.RatePrompt
import me.askbible.native_.data.MedalXP
import me.askbible.native_.ui.AchievementsScreen
import me.askbible.native_.ui.EarnedToast
import me.askbible.native_.ui.XPFloater
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.zIndex
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import me.askbible.native_.audio.AudioFastStart
import me.askbible.native_.audio.ChapterAudioPlayer
import me.askbible.native_.audio.AmbientPlayer
import me.askbible.native_.audio.MusicPlayer
import me.askbible.native_.home.HomeVerseController
import me.askbible.native_.home.NatureHomePrefs
import me.askbible.native_.data.NatureScenes
import me.askbible.native_.home.ReadingPlanStore
import me.askbible.native_.data.PlanPlay
import me.askbible.native_.data.PlanPointer
import me.askbible.native_.ui.TimePickerSheet
import me.askbible.native_.ReadingReminder
import me.askbible.native_.ui.HighlightBar
import me.askbible.native_.data.VerseHighlightStore
import me.askbible.native_.data.VerseHighlightRules
import me.askbible.native_.ui.ConfirmSheet
import me.askbible.native_.ui.NavDrawer
import me.askbible.native_.ui.VerseSelectionSheet
import me.askbible.native_.ui.OnboardingPrefs
import me.askbible.native_.ui.WelcomeScreen
import me.askbible.native_.ui.appVersionLabel
import me.askbible.native_.ui.appVersionWithTimeLabel
import me.askbible.native_.ui.formatLocalTimestamp
import me.askbible.native_.ui.openSupportMail
import me.askbible.native_.ui.syncDetailText
import me.askbible.native_.audio.LoopMode
import me.askbible.native_.data.MemberAuthRules
import me.askbible.native_.ui.AppPackWebView
import me.askbible.native_.ui.MapAtlasWebView
import me.askbible.native_.ui.RegisterScreen
import me.askbible.native_.ui.LoginScreen
import kotlinx.coroutines.launch
import me.askbible.native_.data.MemberAuthStore
import me.askbible.native_.data.MemberReadingSyncEngine
import me.askbible.native_.data.PackStore
import me.askbible.native_.data.ReadingActivityStore
import java.time.LocalDate
import androidx.compose.runtime.mutableIntStateOf
import me.askbible.native_.data.BookRef
import androidx.compose.foundation.layout.navigationBarsPadding
import me.askbible.native_.ui.clickableNoRipple
import me.askbible.native_.ui.VerseShareText
import me.askbible.native_.ui.VerseShareCardSheet
import me.askbible.native_.ui.VerseSharePayload
import me.askbible.native_.ui.InstantVerseHighlightBar
import me.askbible.native_.ui.VerseFeedbackToast
import me.askbible.native_.ui.VerseActionSheet
import me.askbible.native_.data.VerseBookmarkStore
import me.askbible.native_.data.SearchPrefs
import me.askbible.native_.data.SearchChapterRef
import me.askbible.native_.data.ExploreArticle
import me.askbible.native_.data.ExploreArticles
import me.askbible.native_.data.ChapterAudioSource
import me.askbible.native_.data.GoldenVerse
import me.askbible.native_.data.LoadedVerse
import me.askbible.native_.data.ReadSize
import me.askbible.native_.data.ScriptureDatabase
import me.askbible.native_.data.ScriptureTranslation
import me.askbible.native_.data.TranslationPrefs
import me.askbible.native_.data.ShellMetrics
import me.askbible.native_.data.XrefDatabase
import me.askbible.native_.ui.ChapterPickerSheet
import me.askbible.native_.ui.DevotionalDock
import me.askbible.native_.ui.HomeScreen
import me.askbible.native_.ui.MusicScreen
import me.askbible.native_.ui.ParchmentBackground
import me.askbible.native_.ui.ParchmentPinnedBottom
import me.askbible.native_.ui.PlaybackDock
import me.askbible.native_.ui.ShellTab
import me.askbible.native_.ui.ShellTabBar
import me.askbible.native_.ui.shellTabBarBottomInset
import me.askbible.native_.ui.TranslationPanel
import me.askbible.native_.ui.VerseXrefSheet
import me.askbible.native_.ui.SleepTimerSheet
import me.askbible.native_.data.VerseXrefs
import me.askbible.native_.data.BibleCatalog

object VerseDeepLinkBus {
    var pendingKey by mutableStateOf<String?>(null)
    fun deliver(rawUrl: String?) {
        val u = rawUrl?.let { runCatching { android.net.Uri.parse(it) }.getOrNull() } ?: return
        if (u.scheme.equals("askbible", ignoreCase = true) && u.host.equals("verse", ignoreCase = true)) {
            u.getQueryParameter("key")?.takeIf { it.isNotBlank() }?.let { pendingKey = it }
        }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // 防封换线：先同步读出上次探通的线路，后面拼地址才不会打到已经不通的域
        EndpointsStore.attach(this)
        // 全量在线译本目录先读盘：记住的远端译本要在 TranslationPrefs 解析之前就认得
        me.askbible.native_.data.RemoteTranslations.attach(cacheDir)
        VerseDeepLinkBus.deliver(intent?.dataString)
        runCatching { AppPackStore.promotePendingOnBoot(this) }
        AppPackStore.startPeriodicPolling(this)
        // 记下「首次运行」时间，好评邀请要用（装机满 3 天才问）
        RatePrompt.noteLaunch(this)
        setContent {
            me.askbible.native_.ui.AppAppearance { me.askbible.native_.ui.AppTextSizingHost {
            RootScreen()
            // 站外版原生壳更新：顶部一行小提示 → 后台静默下载（严格核对大小 / sha256）→ 下好提示「立即更新」（D-296）
            UpdateGate()
            // 商店版 → 站外版的迁移提示；默认关，开关在远端 migrate.json
            MigrateGate.Host()
            } }
        }
    }

    /** 回前台重探一次线路，并后台检查离线包与静态内核 SHA-256 静默热更（不触发 APK 弹窗） */
    override fun onStart() {
        super.onStart()
        EndpointsStore.refreshInBackground()
        PackStore.refreshInstalledPacksInBackground(this)
        AppPackStore.refreshInBackground(this)
        AppUpdater.checkInBackground(this)
        PlayUpdateGate.start(this)
    }

    override fun onNewIntent(intent: android.content.Intent) {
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

private data class ChapterData(
    val verses: List<LoadedVerse> = emptyList(),
    val xrefs: Set<Int> = emptySet(),
    /** 副译本对照：节号 → 文本 */
    val contrast: Map<Int, String> = emptyMap(),
    /** 在线 / 下载型译本取数中 */
    val loading: Boolean = false,
    /** 取不到（没网 / 抓不到页） */
    val failed: Boolean = false,
)

@Composable
private fun RootScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var reloadToken by remember { mutableIntStateOf(0) }
    val tabsConfig = remember(reloadToken) { AppPackStore.loadShellTabsConfig(context) }
    val slots = tabsConfig.resolvedSlots()
    var activeSlotId by remember { mutableStateOf("home") }
    var drawerOverrideRoute by remember { mutableStateOf<String?>(null) }
    var showMusicOverlay by remember { mutableStateOf(false) }
    val activeSlot = tabsConfig.slotById(activeSlotId) ?: slots.first()
    fun slotIdFor(id: String, fallbackMode: String? = null, fallbackDock: String? = null): String {
        tabsConfig.slotById(id)?.let { return it.id }
        fallbackMode?.let { m -> tabsConfig.firstSlotByMode(m)?.let { return it.id } }
        fallbackDock?.let { d -> tabsConfig.firstSlotByDock(d)?.let { return it.id } }
        return slots.first().id
    }
    val tabState = androidx.compose.runtime.saveable.rememberSaveableStateHolder()
    var panoramaLocate by remember { mutableIntStateOf(0) }
    var mapCosmicStage by remember { mutableStateOf(false) }
    var size by remember { mutableStateOf(ReadSize.DEFAULT) }
    // 译本选择跨启动记住（RN selah_read_bible_translation_v1）
    val translationPrefs = remember { TranslationPrefs(context) }
    // 下载型译本（KJV）的下载器；在线译本逐章抓取见 RemoteChapterStore
    val downloader = remember { TranslationDownloader(context) }
    var chromeBottomDp by remember { mutableStateOf(0) }
    val chromeDensity = androidx.compose.ui.platform.LocalDensity.current
    var pendingBackgroundReload by remember { mutableStateOf(false) }
    val rootLifecycleOwner = androidx.compose.ui.platform.LocalLifecycleOwner.current
    androidx.compose.runtime.DisposableEffect(context, rootLifecycleOwner) {
        val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
        val listener: (String) -> Unit = { _ ->
            mainHandler.post {
                // 前台使用中绝不立刻切换覆盖当前 WebView；待切后台 ON_STOP 或下次冷启动时安全切换
                pendingBackgroundReload = true
            }
        }
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_STOP && pendingBackgroundReload) {
                runCatching { AppPackStore.commitPendingSwap(context) }
                pendingBackgroundReload = false
                reloadToken += 1
            }
        }
        AppPackStore.addReadyToSwapListener(listener)
        rootLifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            AppPackStore.removeReadyToSwapListener(listener)
            rootLifecycleOwner.lifecycle.removeObserver(observer)
        }
    }
    val storedTranslation = remember { translationPrefs.read() }
    var translation by remember { mutableStateOf(storedTranslation.primary) }
    var showTranslationPanel by remember { mutableStateOf(false) }
    var secondary by remember { mutableStateOf(storedTranslation.secondary) }
    // 界面语言跟系统走；读经展示语言再跟主译本走（英文译本 → 英文面）
    val configuration = LocalConfiguration.current
    // 手动设置（探索页）优先，否则跟系统
    var localeOverride by remember { mutableStateOf(me.askbible.native_.data.AppLocalePrefs.read(context)) }
    val systemLocale = remember(configuration) { AppLocale.fromLanguageTag(configuration.locales[0]?.toLanguageTag() ?: "") }
    val appLocale = localeOverride ?: systemLocale
    // 目录表 / 文案表 / 译本默认值都看 AppLocale.current；在建各 store 之前定好
    AppLocale.current = appLocale
    val displayLocale = ReadDisplayLocale.resolve(appLocale, translation.language)
    // 目录 / 章标题这类我们自己的文字只有中英两套：法语等译本没有对应语言，跟章页一样回退英文
    val readChromeLocale = ReadDisplayLocale.chrome(appLocale, translation.language)
    // 在线译本（目录接口来的那些）用它自己那套书卷名：正文是西语，书名也该是 Génesis
    var bookNamesRevision by remember { mutableStateOf(0) }
    LaunchedEffect(translation.id) {
        if (withContext(Dispatchers.IO) { me.askbible.native_.data.RemoteBookNames.ensure(context, translation) }) bookNamesRevision++
    }
    val bookLabel: (BookRef) -> String = { b ->
        bookNamesRevision.let { me.askbible.native_.data.RemoteBookNames.name(context, translation, b.id) ?: b.name(displayLocale) }
    }
    var xrefVerse by remember { mutableStateOf<Int?>(null) }
    var showSleepSheet by remember { mutableStateOf(false) }

    // 目录 → 章节选择 → 章页
    var pickingBook by remember { mutableStateOf<BookRef?>(null) }
    var pickerShowBooks by remember { mutableStateOf(false) }
    var openedBook by remember { mutableStateOf<BookRef?>(null) }
    var exploreArticle by remember { mutableStateOf<ExploreArticle?>(null) }
    // 会员登录（AskBible Sync Worker + D1，D-44）；登录页盖在整个壳上（无底栏）
    val auth = remember { MemberAuthStore(context) }
    var authRoute by remember { mutableStateOf<String?>(null) }
    /** 首页左上的用户菜单 */
    var showMenu by remember { mutableStateOf(false) }
    /** 删除账户的二次确认 */
    var confirmDeleteAccount by remember { mutableStateOf(false) }
    /** 多节选择（章页底部条），空集合 = 不在选择态 */
    var selectedVerses by remember { mutableStateOf(setOf<Int>()) }
    /** 划重点：开关 + 当前颜色 + 擦除态 */
    val highlights = remember { VerseHighlightStore(context) }
    var highlighting by remember { mutableStateOf(false) }
    var highlightColor by remember { mutableStateOf(VerseHighlightRules.DEFAULT_COLOR) }
    var erasing by remember { mutableStateOf(false) }
    /** 首次打开的欢迎页（语言 + 登录），完成后写盘不再出 */
    var showWelcome by remember { mutableStateOf(!OnboardingPrefs.completed(context)) }
    // 睡眠专辑放着时音乐页把按钮藏起来了，底栏一起藏（RN musicAutoHideChrome）
    var musicChromeHidden by remember { mutableStateOf(false) }
    // 首页回归卡正占着顶部：勋章 / 升级横幅让位，等它退场再弹（Josh 2026-09-18）
    /** 首页闲置收起（D-28）：底栏藏起，HomeScreen 里齿轮和常用键压淡 */
    var homeChromeHidden by remember { mutableStateOf(false) }
    val lifecycle = androidx.compose.ui.platform.LocalLifecycleOwner.current.lifecycle
    val bookmarks = remember { VerseBookmarkStore(context) }
    val searchPrefs = remember { SearchPrefs(context) }
    // 经文搜索 / 收藏页：盖在读经 Tab 当前内容之上，关掉就回到原来的页
    var showSearch by remember { mutableStateOf(false) }
    var searchRef by remember { mutableStateOf<SearchChapterRef?>(null) }
    var showFavorites by remember { mutableStateOf(false) }
    // 从搜索 / 收藏跳进章页要定位的节
    var focusVerse by remember { mutableStateOf<Int?>(null) }
    // 从搜索跳进章页时的关键词（章页只标它，不铺整节框）
    var focusKeyword by remember { mutableStateOf<String?>(null) }
    // 长按弹出操作单的那节；收藏 / 复制后的轻提示
    var actionVerse by remember { mutableStateOf<LoadedVerse?>(null) }
    var toast by remember { mutableStateOf<String?>(null) }
    /** 每日读经提醒 */
    var reminderOn by remember { mutableStateOf(ReadingReminder.enabled(context)) }
    var reminderTime by remember { mutableStateOf(ReadingReminder.timeLabel(context)) }
    var showReminderTime by remember { mutableStateOf(false) }
    var checkingUpdates by remember { mutableStateOf(false) }
    var updateStatusDetail by remember { mutableStateOf<String?>(null) }
    val notifyPermission = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            reminderOn = ReadingReminder.apply(context, true, ReadingReminder.hour(context), ReadingReminder.minute(context))
            if (!reminderOn) toast = SiteCopy.t("native.reminderDenied", appLocale)
        } else {
            toast = SiteCopy.t("native.reminderDenied", appLocale)
        }
    }

    LaunchedEffect(toast) { if (toast != null) { kotlinx.coroutines.delay(1560); toast = null } }
    var chapter by remember { mutableStateOf(1) }
    // 计划 Tab（底栏中央键）里的子页：play / plans / detail
    var planRoute by remember { mutableStateOf("play") }
    // 每日灵修页正在看的那天（计划页卡片点进来时带入）
    val devotionalPrefs = remember { context.getSharedPreferences("devotional", android.content.Context.MODE_PRIVATE) }
    var autoReadDevotional by remember { mutableStateOf(devotionalPrefs.getBoolean("after-reading", true)) }
    var planListeningDate by remember { mutableStateOf<LocalDate?>(null) }
    val currentDevotionalAccess = androidx.compose.runtime.rememberUpdatedState(
        me.askbible.native_.data.SolidJoys.availableFor(appLocale, auth.isAdmin))
    var devotionalDate by remember { mutableStateOf(java.time.LocalDate.now()) }
    var planDetailId by remember { mutableStateOf("") }
    // 播放页状态：日历上看的那天（相对系统今天）与选中的章
    var planViewAhead by remember { mutableIntStateOf(0) }
    var planCursor by remember { mutableIntStateOf(0) }
    // 计划流在哪一页听：播放页（不开章页、顺队列换音源）还是章页（顺队列开下一章）—— RN PlanFlowUiHost
    var planFlowListen by remember { mutableStateOf(false) }
    // 播放页在听的章（章页没开时的音源目标）
    var listenBook by remember { mutableStateOf<BookRef?>(null) }
    /** 播放坞里真正载入的那一章（地图跟它走，D-320）；章页开着别的章、计划页在播时两者可能不同 */
    var dockAudioPos by remember { mutableStateOf<Pair<String, Int>?>(null) }
    var listenChapter by remember { mutableIntStateOf(1) }
    // 章页是从计划页开的：返回回计划 Tab、不停播
    var chapterFromPlan by remember { mutableStateOf(false) }
    var chapterFromHome by remember { mutableStateOf(false) }
    var xrefReturnOrigin by remember { mutableStateOf<Triple<BookRef, Int, Int>?>(null) }
    var shareCardPayload by remember { mutableStateOf<VerseSharePayload?>(null) }
    /** 章页是从搜索结果点进来的：记下当时的关键词，返回时回到搜索页并恢复结果 */
    var searchReturnQuery by remember { mutableStateOf<String?>(null) }
    // 读经计划流：今日逐章队列，一章播完顺到下一章并记已读
    var planQueue by remember { mutableStateOf<List<PlanPointer>>(emptyList()) }
    var planQueueIndex by remember { mutableIntStateOf(0) }
    var planFlowActive by remember { mutableStateOf(false) }
    var autoPlayPending by remember { mutableStateOf(false) }
    val plans = remember { ReadingPlanStore(context) }
    // 读经活动（习惯日 / 累计听 / 使用时长 / 最近阅读）与会员读经进度同步（RN AppUsageTimeBridge / useMemberReadingSync）
    val activity = remember { ReadingActivityStore(context) }
    // 成就 / XP（DECISIONS「成就系统」「XP 要一直在涨」）：与 iOS AchievementStore 对等
    val achievements = remember { me.askbible.native_.data.AchievementStore(context) }
    var showAchievements by remember { mutableStateOf(false) }
    // 先 attach 成就（refresh 会写账本），再挂同步，免得启动时空推一次
    LaunchedEffect(Unit) { achievements.attach(activity, plans, bookmarks, highlights) }
    val syncEngine = remember { MemberReadingSyncEngine(context).also { it.attach(auth, plans, bookmarks, activity, searchPrefs, highlights, achievements); me.askbible.native_.data.RnLegacyMigration.runOnce(context, it) } }
    LaunchedEffect(appLocale) { syncEngine.localeTag = { appLocale.tag } }
    // 网站译本目录（几百本在线译本）：盘里没过期就不走网
    var catalogRevision by remember { mutableStateOf(0) }
    LaunchedEffect(Unit) {
        if (withContext(Dispatchers.IO) { me.askbible.native_.data.RemoteTranslations.refresh() }) catalogRevision++
    }
    LaunchedEffect(Unit) {
        activity.noteForeground(); activity.touchHabitDay()
        activity.mergeRemoteHabit(plans.listenedDates)
        auth.verifyRemote()
        syncEngine.flushNow("foreground")
    }
    // 刚登录：立即拉云端进度（RN syncMemberReadingAfterLogin）
    LaunchedEffect(auth.user?.id) { if (auth.user != null) syncEngine.flushNow("login") }
    // 管理员账号才看得到还没公开的功能（每日灵修）
    LaunchedEffect(auth.user?.id) { auth.refreshAdminFlag() }
    LaunchedEffect(plans.listenedDates) { activity.mergeRemoteHabit(plans.listenedDates) }
    // 15 秒一跳：使用时长打点 + 记当天为读经日；每三跳（45 秒）轮询一次同步
    LaunchedEffect(Unit) {
        var ticks = 0
        while (true) {
            kotlinx.coroutines.delay(15_000)
            activity.flushUsageTick(); activity.touchHabitDay()
            ticks += 1
            if (ticks % 3 == 0) syncEngine.schedule("poll")
        }
    }
    val naturePrefs = remember { NatureHomePrefs(context) }
    DisposableEffect(lifecycle) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            when (event) {
                // 听读 XP 只在前台给（A 方案防刷：后台放整夜不算）
                androidx.lifecycle.Lifecycle.Event.ON_RESUME -> { achievements.foreground = true; activity.noteForeground(); activity.touchHabitDay(); naturePrefs.rotateIfNewDay(); syncEngine.flushInBackground("foreground"); me.askbible.native_.audio.AudioInterruptionMonitor.onForeground() }
                androidx.lifecycle.Lifecycle.Event.ON_PAUSE -> { achievements.foreground = false; activity.noteBackground() }
                else -> {}
            }
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    // 睡眠定时四路（读经 / 音乐 / 金句 / 环境音）同一份分钟数；0 = 未设
    var sleepTimerMinutes by remember { mutableIntStateOf(0) }

    // 听读每 listenTickSeconds 给一次 XP：读经的时候进度条肉眼在动
    var lastListenTickAt by remember { mutableStateOf(-1.0) }
    // onProgress 是在 remember {} 里一次性挂的，读不到后面的 Compose 值：当前在听哪一章放这个 holder 里
    val listenTarget = remember { mutableStateOf<Pair<String, Int>?>(null) }
    val audio = remember {
        ChapterAudioPlayer(context, scope).also { p ->
            p.onProgress = { t, playing ->
                activity.noteListenProgress(t, playing)
                if (!playing || t.isNaN() || t.isInfinite() || t < 0) lastListenTickAt = -1.0
                else if (lastListenTickAt < 0) lastListenTickAt = t
                else {
                    if (t - lastListenTickAt >= MedalXP.listenTickSeconds) {
                        lastListenTickAt = t
                        // 每章封顶在 store 里判（A 方案防刷）；音源就是播放器当前那一章
                        listenTarget.value?.let { (bid, ch) -> achievements.noteListenTick(bid, ch) }
                    }
                    if (t < lastListenTickAt) lastListenTickAt = t   // 拖回去了重新起算
                }
            }
        }
    }
    val resolveAudioJob = remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }
    val bgAudioJob = remember { kotlinx.coroutines.SupervisorJob() }
    val bgAudioScope = remember { kotlinx.coroutines.CoroutineScope(bgAudioJob + Dispatchers.Main.immediate) }
    /**
     * 直接向原生 ExoPlayer 装载并按需起播目标章——严禁依赖前台 Compose `LaunchedEffect` 重组：
     * 锁屏进入 `ON_STOP` 后 `WindowRecomposer` 停摆，只有命令式直调才能在锁屏后台顺畅连播下一章。
     */
    fun loadChapterAudioNow(b: BookRef?, ch: Int, tr: ScriptureTranslation = translation, autoPlay: Boolean) {
        listenTarget.value = b?.let { it.id to ch }
        if (b != null) dockAudioPos = b.id to ch
        resolveAudioJob.value?.cancel()
        resolveAudioJob.value = null
        if (b == null) return
        val url = ChapterAudioSource.resolve(tr.id, b.id, b.number, b.nameEn, ch) ?: return
        val dispLoc = ReadDisplayLocale.resolve(appLocale, tr.language)
        val chromeLoc = ReadDisplayLocale.chrome(appLocale, tr.language)
        val bName = me.askbible.native_.data.RemoteBookNames.name(context, tr, b.id) ?: b.name(dispLoc)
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
                        val resolvedNext = ChapterAudioSource.fetchResolved(nextUrl, nextKey)
                        if (resolvedNext != null) AudioFastStart.prefetchHead(context, resolvedNext)
                    }
                } else {
                    AudioFastStart.prefetchHead(context, nextUrl)
                }
            }
        }
    }
    fun openPlanChapter(p: PlanPointer, autoPlay: Boolean) {
        val b = BibleCatalog.book(p.bookId) ?: return
        focusVerse = null; focusKeyword = null
        autoPlayPending = false
        listenBook = b; listenChapter = p.chapter
        chapter = p.chapter
        searchReturnQuery = null; openedBook = b
        loadChapterAudioNow(b, p.chapter, autoPlay = autoPlay)
    }
    // 播放页点播：不开章页，只把音源换到这一章（同章已载入就直接续播）
    fun listenPlanChapter(p: PlanPointer, autoPlay: Boolean) {
        val b = BibleCatalog.book(p.bookId) ?: return
        val tb = openedBook ?: listenBook
        val tc = if (openedBook != null) chapter else listenChapter
        if (tb?.id == b.id && tc == p.chapter) {
            loadChapterAudioNow(b, p.chapter, autoPlay = autoPlay)
            return
        }
        autoPlayPending = false
        listenBook = b; listenChapter = p.chapter
        loadChapterAudioNow(b, p.chapter, autoPlay = autoPlay)
    }
    val book = openedBook
    // 音源目标：章页开着就是那一章；否则是播放页在听的章；地图槽位尚未开章时回退上次阅读章或创世记 1 章
    val mapFallbackBook = if (activeSlot.mode == "native-map" && book == null && listenBook == null) {
        BibleCatalog.book(activity.lastPosition?.bookId ?: "GEN") ?: BibleCatalog.book("GEN")
    } else null
    val targetBook = book ?: listenBook ?: mapFallbackBook
    val targetChapter = if (book != null) chapter else if (listenBook != null) listenChapter else (activity.lastPosition?.chapter ?: 1)

    // 下一章：计划流里顺队列并记已读（播放页听着就只换音源，章页开着就开下一章页），否则本卷下一章
    val skipNext: () -> Unit = {
        val b = openedBook
        if (planFlowActive) {
            val cb = b ?: listenBook
            if (cb != null) {
                val readChapter = if (b != null) chapter else listenChapter
                plans.markChapterRead(cb.id, readChapter)
                achievements.noteChapterRead(cb.id, readChapter)
                if (achievements.foreground) RatePrompt.maybeAsk(context, achievements.chaptersReadCount)
            }
            val next = planQueueIndex + 1
            if (next < planQueue.size) {
                planQueueIndex = next
                if (planFlowListen && b == null) listenPlanChapter(planQueue[next], true) else openPlanChapter(planQueue[next], true)
            } else planFlowActive = false
        } else {
            // 本书循环：读到末章回本书第 1 章；继续往前：到末章就停
            val cur = b ?: listenBook ?: targetBook
            val at = if (b != null) chapter else if (listenBook != null) listenChapter else targetChapter
            if (cur != null) {
                val nextChapter = when {
                    at < cur.chapterCount -> at + 1
                    audio.loopMode == LoopMode.BOOK -> 1
                    else -> 0
                }
                if (nextChapter == at) {
                    // 单章书循环：音源没变，不会重新装载，直接回开头续播
                    audio.seekTo(0.0); audio.resume()
                } else if (nextChapter > 0) {
                    autoPlayPending = false
                    if (b != null) {
                        chapter = nextChapter
                    } else {
                        listenBook = cur
                        listenChapter = nextChapter
                    }
                    loadChapterAudioNow(cur, nextChapter, autoPlay = true)
                }
            }
        }
    }
    val currentSkipNext = androidx.compose.runtime.rememberUpdatedState(skipNext)
    // 上一章：计划流里退回队列上一章（不改已读）；否则本卷第 1 章时跨到上一卷末章，创世记 1 章不动
    val skipPrev: () -> Unit = skipPrev@{
        val b = openedBook
        if (planFlowActive) {
            val prev = planQueueIndex - 1
            if (prev >= 0) {
                planQueueIndex = prev
                if (planFlowListen && b == null) listenPlanChapter(planQueue[prev], true) else openPlanChapter(planQueue[prev], true)
            }
            return@skipPrev
        }
        val cur = b ?: listenBook ?: targetBook
        val at = if (b != null) chapter else if (listenBook != null) listenChapter else targetChapter
        if (cur != null) {
            var book: BookRef = cur
            var prevChapter = at - 1
            val idx = BibleCatalog.all.indexOfFirst { it.id == cur.id }
            if (prevChapter < 1 && idx > 0) {
                book = BibleCatalog.all[idx - 1]
                prevChapter = book.chapterCount
            }
            if (prevChapter >= 1) {
                autoPlayPending = false
                if (b != null) {
                    openedBook = book; chapter = prevChapter
                } else {
                    listenBook = book; listenChapter = prevChapter
                }
                loadChapterAudioNow(book, prevChapter, autoPlay = true)
            }
        }
    }
    val music = remember { MusicPlayer(context, scope) }
    DisposableEffect(lifecycle, music) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_PAUSE) music.saveResume()
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    val home = remember { HomeVerseController(context, scope) }
    // 首页金句跟当前读经版本走：内置译本读本机库，在线译本（含法语等）取该版本的正文
    LaunchedEffect(translation.id) { home.setSource(translation) }
    // 首页静默：停在首页时 +XP 这类飘字不进队列（Josh 2026-10-02「保持首页不打扰」）
    LaunchedEffect(activeSlot.id, activeSlot.mode, showMusicOverlay) {
        val isHome = activeSlot.mode == "native-home" && !showMusicOverlay
        achievements.quiet = isHome
        if (!isHome) homeChromeHidden = false
        me.askbible.native_.ui.ReaderChromeState.hidden.value = false
    }
    // 横屏观影（仅手机首页）：首页本身露在最上面时才放开转向；离开首页、开菜单 / 登录 / 引导等立刻锁回竖屏。
    // 平板不动（系统在大屏上本来就不按竖屏锁）。
    val isPhone = configuration.smallestScreenWidthDp < 600
    val homeLandscapeAllowed = isPhone && activeSlot.mode == "native-home" && !showMusicOverlay && !showMenu && authRoute == null && !showWelcome &&
        !showTranslationPanel && shareCardPayload == null && !showSleepSheet
    val homeLandscape = homeLandscapeAllowed && configuration.screenWidthDp > configuration.screenHeightDp
    LaunchedEffect(homeLandscapeAllowed, isPhone) {
        if (!isPhone) return@LaunchedEffect
        hostActivity(context)?.requestedOrientation =
            if (homeLandscapeAllowed) android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER
            else android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
    // 横着看时收起状态栏与导航栏；从边缘轻扫可临时叫出
    LaunchedEffect(homeLandscape, activeSlot.mode, showMusicOverlay, mapCosmicStage) {
        val window = hostActivity(context)?.window ?: return@LaunchedEffect
        val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
        if (homeLandscape) {
            bars.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            bars.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
        } else {
            bars.show(androidx.core.view.WindowInsetsCompat.Type.systemBars())
            val useLightIcons = activeSlot.mode == "native-home" || showMusicOverlay || (activeSlot.mode == "native-map" && mapCosmicStage)
            bars.isAppearanceLightStatusBars = !useLightIcons
        }
    }
    // 每日灵修数据：第一次进计划槽位才下载（中文界面才有）
    LaunchedEffect(activeSlot.dock, appLocale, auth.isAdmin) {
        if (activeSlot.dock == "plan" && me.askbible.native_.data.SolidJoys.availableFor(appLocale, auth.isAdmin)) me.askbible.native_.data.SolidJoys.ensureLoaded(context, appLocale)
    }
    // 切界面语言：探索页与首页左上菜单共用（RN applyLocaleWithTranslationPrefs：
    // 语言、主译本（自动）、副译本清空、首页金句译本与朗读一起换；之后手动改译本不再受语言影响）
    val applyLocaleChoice: (AppLocale?) -> Unit = { choice ->
        val next = choice ?: systemLocale
        AppLocale.current = next
        localeOverride = choice
        me.askbible.native_.data.AppLocalePrefs.write(context, choice)
        val primary = AppLocale.primaryTranslationId(next)
        ScriptureTranslation.find(primary)?.let { translation = it }
        secondary = null
        translationPrefs.write(translation, null)
        home.setTranslation(primary, AppLocale.goldenVerseAudioTranslationId(next))
    }
    val ambient = remember { AmbientPlayer(context, scope) }
    val devotional = remember { me.askbible.native_.audio.DevotionalPlayer(context, scope) }
    // 外部音频打断监听：永久失焦后外部声音一停 / 回到前台就把朗读 / 音乐 / 讲道叫回来；
    // 严禁在自家另一路正在缓冲或想播（wantsPlayback）时反抢焦点，否则会在 700ms 缓冲期把刚点开的讲道掐断。
    LaunchedEffect(Unit) {
        me.askbible.native_.audio.AudioInterruptionMonitor.addRecoverer {
            if (!devotional.wantsPlayback) audio.recoverAfterInterruption()
            if (!audio.wantsPlayback && !devotional.wantsPlayback) music.recoverAfterInterruption()
            if (!audio.wantsPlayback) devotional.recoverAfterInterruption()
        }
        me.askbible.native_.audio.AudioInterruptionMonitor.start(context)
    }
    val setSleepTimerAll: (Int) -> Unit = { m ->
        sleepTimerMinutes = m
        val v = if (m > 0) m else null
        audio.setSleepTimer(v); music.setSleepTimer(v); home.setSleepTimer(v); ambient.setSleepTimer(v); devotional.setSleepTimer(v)
    }
    DisposableEffect(Unit) {
        // 互斥：整章朗读 ↔ 音乐（RN shell 单一 playbackMode）；整章朗读 ↔ 金句（都是人声）。
        // 首页最多两路有声（homeGoldenVerseTwoSourceMutex）：开音乐时金句+环境音都在 → 关环境音；
        // 开金句时音乐+环境音都在 → 关环境音；开环境音时人声+音乐都在 → 停音乐。
        // 读经朗读与音乐可以同时放：音乐压到 30%，不再直接暂停（Josh 2026-09-11）；金句人声仍然互斥
        audio.onWillPlay = { devotional.stop(); music.setDucked(true); home.stopVoice() }
        audio.onStopped = { music.setDucked(false) }
        audio.onSkipNext = { currentSkipNext.value() }
        audio.onFinished = {
            val handoff = me.askbible.native_.data.PlanDevotionalHandoff.shouldPlay(
                naturalEnd = true, active = planFlowActive, count = planQueue.size, index = planQueueIndex,
                listeningDay = planListeningDate?.toString(), today = LocalDate.now().toString(),
                enabled = devotionalPrefs.getBoolean("after-reading", true), available = currentDevotionalAccess.value)
            currentSkipNext.value()
            if (handoff) {
                val day = me.askbible.native_.data.SolidJoys.day(LocalDate.now())
                if (day?.audio != null) devotional.play(day.md, day.audio, "${day.dateLabel} ${day.title}")
            }
        }
        music.onWillPlay = { devotional.pause(); music.setDucked(audio.isPlaying); if (home.voiceOn && ambient.isOn) ambient.stop() }
        home.player.onWillPlay = { audio.pause(); devotional.stop(); if (music.isPlaying && ambient.isOn) ambient.stop() }
        // 讲道与灵修朗读（长人声）：与整章朗读 / 金句 / 背景音乐互斥，先暂停释放同进程 AudioFocus 防抢焦点掐断首点播放
        devotional.onWillPlay = { audio.pause(); home.stopVoice(); music.pause() }
        devotional.onStopped = { music.setDucked(audio.isPlaying) }
        ambient.onWillPlay = { if ((home.voiceOn || audio.isPlaying || devotional.isPlaying) && music.isPlaying) music.pause() }
        music.restorePlaybackIfNeeded()
        onDispose { resolveAudioJob.value?.cancel(); bgAudioJob.cancel(); audio.release(); music.release(); home.release(); ambient.release(); devotional.release() }
    }
    // 整章朗读时环境音压半，停了恢复（「读经混播时继续播并压音量」）
    // 人声（整章 / 金句）或音乐在放时环境音压到 30%（AMBIENT_WHILE_VOICE_GAIN / AMBIENT_WHILE_MUSIC_GAIN）
    LaunchedEffect(audio.isPlaying, music.isPlaying, home.voiceOn, devotional.isPlaying) { ambient.setDucked(audio.isPlaying || music.isPlaying || home.voiceOn || devotional.isPlaying) }

    // 听读 XP 的「每章封顶」要知道现在听的是哪一章
    LaunchedEffect(targetBook?.id, targetChapter) {
        listenTarget.value = targetBook?.let { it.id to targetChapter }
    }
    // 译本切换后重新取数
    val data by produceState(initialValue = ChapterData(), translation.id, secondary?.id, book?.id, chapter, reloadToken) {
        val id = book?.id
        if (id == null) { value = ChapterData(); return@produceState }
        value = ChapterData(loading = true)
        // 内置译本瞬时读库；在线译本抓 bible.com 页、下载型先拉整本 sqlite（ChapterLoader）
        val verses = ChapterLoader.load(context, downloader, translation.id, id, chapter)
        val xrefs = withContext(Dispatchers.IO) {
            XrefDatabase.open(context)?.let { db -> try { db.versesWithXrefs(id, chapter) } finally { db.close() } } ?: emptySet()
        }
        val sec = secondary
        val contrast = if (sec == null || sec.id == translation.id) emptyMap() else
            ChapterLoader.load(context, downloader, sec.id, id, chapter)?.associate { it.number to it.text } ?: emptyMap()
        value = ChapterData(verses ?: emptyList(), xrefs, contrast, failed = verses == null)
    }

    // xref 详情按需查，跳转时用目标译本原文做预览
    val xrefData by produceState<VerseXrefs?>(initialValue = null, xrefVerse, book?.id, chapter) {
        val v = xrefVerse; val id = book?.id
        value = if (v == null || id == null) null else withContext(Dispatchers.IO) {
            XrefDatabase.open(context)?.let { db -> try { db.verseXrefs(id, chapter, v) } finally { db.close() } }
        }
    }

    val audioUrl = targetBook?.let {
        ChapterAudioSource.resolve(translation.id, it.id, it.number, it.nameEn, targetChapter)
    }

    LaunchedEffect(audioUrl, targetChapter, translation.id) {
        val shouldStart = autoPlayPending
        autoPlayPending = false
        audio.onSkipNext = { currentSkipNext.value() }
        loadChapterAudioNow(targetBook, targetChapter, translation, autoPlay = shouldStart)
    }

    val deepLinkKey = VerseDeepLinkBus.pendingKey
    LaunchedEffect(deepLinkKey) {
        val key = deepLinkKey ?: return@LaunchedEffect
        VerseDeepLinkBus.pendingKey = null
        val loc = me.askbible.native_.data.GoldenVerseAudioSource.parseVerseKey(key) ?: return@LaunchedEffect
        val b = BibleCatalog.book(loc.bookId) ?: return@LaunchedEffect
        OnboardingPrefs.complete(context)
        showWelcome = false
        homeChromeHidden = false
        planFlowActive = false; listenBook = null; chapterFromPlan = false; chapterFromHome = false; xrefReturnOrigin = null
        pickingBook = null; showSearch = false; showFavorites = false; searchReturnQuery = null
        focusKeyword = null; focusVerse = loc.verse; chapter = loc.chapter; openedBook = b; showMusicOverlay = false; activeSlotId = slotIdFor("read", fallbackDock = "scripture")
    }

    // 系统返回键按层级逐层收起：弹层 → 章页 → 回首页；到首页才真正退出。
    // Compose 弹层是普通 Box，不会自动接管返回键，不加这段整个 App 会直接被退出。
    val backHandled = shareCardPayload != null || highlighting || showReminderTime || confirmDeleteAccount || selectedVerses.isNotEmpty() || showMenu || authRoute != null || showSleepSheet || showSearch || showFavorites || actionVerse != null || xrefVerse != null || showTranslationPanel || exploreArticle != null ||
        pickingBook != null || openedBook != null || (activeSlot.dock == "plan" && planRoute != "play") || showMusicOverlay || activeSlot.mode != "native-home"
    BackHandler(enabled = backHandled) {
        when {
            shareCardPayload != null -> shareCardPayload = null
            highlighting -> { highlighting = false; erasing = false }
            showReminderTime -> showReminderTime = false
            confirmDeleteAccount -> confirmDeleteAccount = false
            selectedVerses.isNotEmpty() -> selectedVerses = emptySet()
            showMenu -> showMenu = false
            authRoute != null -> authRoute = null
            showSleepSheet -> showSleepSheet = false
            xrefVerse != null -> xrefVerse = null
            showTranslationPanel -> showTranslationPanel = false
            actionVerse != null -> actionVerse = null
            showSearch -> showSearch = false
            showAchievements -> showAchievements = false
            showFavorites -> showFavorites = false
            exploreArticle != null -> exploreArticle = null
            showMusicOverlay -> showMusicOverlay = false
            activeSlot.mode == "native-map" -> activeSlotId = if (openedBook != null) slotIdFor("read", fallbackDock = "scripture") else slotIdFor("home", fallbackMode = "native-home")
            pickingBook != null -> pickingBook = null
            openedBook != null -> {
                xrefReturnOrigin = null
                openedBook = null
                if (chapterFromHome) {
                    chapterFromHome = false
                    activeSlotId = slotIdFor("home", fallbackMode = "native-home")
                } else {
                    if (chapterFromPlan) { chapterFromPlan = false; planFlowListen = true; activeSlotId = slotIdFor("plan", fallbackDock = "plan"); if (!planFlowActive) listenBook = null }
                    else { audio.pause(); planFlowActive = false; listenBook = null }
                    searchReturnQuery?.let { q -> searchReturnQuery = null; searchPrefs.resumeQuery = q; showSearch = true }
                }
            }
            activeSlot.dock == "plan" && planRoute != "play" -> planRoute = if (planRoute == "detail") "plans" else "play"
            else -> activeSlotId = slotIdFor("home", fallbackMode = "native-home")
        }
    }

    val isScriptureDockSlot = activeSlot.dock == "scripture" && activeSlot.mode != "native-map"
    val onMapTab = activeSlot.mode == "native-map"
    val scripturePlayingElsewhere = audio.isPlaying && targetBook != null &&
        activeSlot.dock == "playing-only" && !showSearch
    val showDock = !showMusicOverlay && (scripturePlayingElsewhere ||
        (onMapTab && !showSearch && targetBook != null) ||
        (isScriptureDockSlot && (!(showSearch || showFavorites) || audio.isPlaying) && (book != null || (audio.isPlaying && targetBook != null))))

    // 播放页（RN ReadPlanPlayScreen：本页队列 vs 全局播放池，谁在播就跟谁的游标）
    val planContentAhead = PlanPlay.contentAhead(planViewAhead, plans.prefs.ahead)
    val planPageQueue = plans.readings(planContentAhead).flatMap { it.chapters }
    val planPoolMatchesView = planFlowActive && planQueue.isNotEmpty() && planQueue == planPageQueue
    val planActiveIndex = if (planPoolMatchesView) planQueueIndex else planCursor
    val planActivePlaying = planPoolMatchesView && audio.isPlaying && targetBook != null &&
        planQueue.getOrNull(planQueueIndex) == PlanPointer(targetBook.id, targetChapter)
    val onPlanTab = activeSlot.dock == "plan"
    val showPlanDock = !showMusicOverlay && onPlanTab && planRoute == "play" && !showSearch && planPageQueue.isNotEmpty()
    // 灵修在播（或暂停在半路）时，计划页的坞换成灵修的（D-8）；× 关掉后恢复读经坞
    val showDevotionalDock = showPlanDock && devotional.currentKey != null
    // 播放页当前高亮那章有没有整章音源（UST 等无音源译本：播放键置灰，与章页一致；RN 朗读永远跟随正文译本、不跨译本回退）
    val planActiveAudioAvailable = planPageQueue.getOrNull(planActiveIndex)?.let { p ->
        BibleCatalog.book(p.bookId)?.let { b -> ChapterAudioSource.resolve(translation.id, b.id, b.number, b.nameEn, p.chapter) != null }
    } ?: false
    // 日历上看的那天算「听过」（月历标黄）
    fun markPlanListened() {
        val date = LocalDate.now().plusDays(planViewAhead.toLong())
        plans.markListened(PlanPlay.isoDate(date))
        planListeningDate = date
    }
    // 行点播 / 行尾「声音」：建池（或复用）从第 index 章起播
    fun planPlay(index: Int) {
        val q = planPageQueue
        if (index !in q.indices) return
        markPlanListened()
        planFlowListen = true
        if (!planPoolMatchesView) { planQueue = q; planFlowActive = true }
        planQueueIndex = index
        planCursor = index
        listenPlanChapter(q[index], true)
    }
    // 行尾「阅读」/ 双击：进这一章的阅读页；正在播的那章不停播；返回回计划 Tab
    fun planRead(index: Int) {
        val q = planPageQueue
        val b = q.getOrNull(index)?.let { BibleCatalog.book(it.bookId) } ?: return
        chapterFromPlan = true
        planFlowListen = false
        focusVerse = null; focusKeyword = null
        if (!(planPoolMatchesView && index == planQueueIndex)) { planFlowActive = false; listenBook = null }
        chapter = q[index].chapter; searchReturnQuery = null; openedBook = b
        showMusicOverlay = false
        activeSlotId = slotIdFor("read", fallbackDock = "scripture")
    }
    // 坞的播放键：播中就停；池对上本页就续播；否则从选中章起播
    fun planTogglePlay() {
        if (audio.isPlaying) { audio.pause(); return }
        if (planPoolMatchesView && targetBook != null) { markPlanListened(); audio.resume(); return }
        planPlay(planActiveIndex)
    }
    fun planNext() {
        if (planFlowActive) skipNext() else planCursor = (planCursor + 1).coerceIn(0, maxOf(0, planPageQueue.size - 1))
    }
    fun planPrev() {
        if (planFlowActive) skipPrev() else planCursor = (planCursor - 1).coerceIn(0, maxOf(0, planPageQueue.size - 1))
    }

    val activeBookId = openedBook?.id ?: activity.lastPosition?.bookId ?: "JHN"
    val activeChap = if (openedBook != null) chapter else (activity.lastPosition?.chapter ?: 1)
    val isWebTab = !showMusicOverlay && activeSlot.mode == "web"
    var lastWebRoute by remember { mutableStateOf("/read/$activeBookId/$activeChap") }
    val computedWebRoute = when {
        drawerOverrideRoute != null && activeSlot.mode == "web" -> drawerOverrideRoute!!
        activeSlot.id == "explore" && !exploreArticle?.slug.isNullOrEmpty() -> "/explore/${exploreArticle!!.slug}"
        else -> tabsConfig.resolveRoute(activeSlot, activeBookId, activeChap)
            ?: when (activeSlot.dock) {
                "plan" -> "/plan"
                "scripture" -> "/read/$activeBookId/$activeChap"
                else -> lastWebRoute
            }
    }
    if (isWebTab && lastWebRoute != computedWebRoute) {
        LaunchedEffect(computedWebRoute) { lastWebRoute = computedWebRoute }
    }
    var webViewWarmed by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(1200)
        webViewWarmed = true
    }
    LaunchedEffect(isWebTab) {
        if (isWebTab) webViewWarmed = true
    }

    Box(Modifier.fillMaxSize()) {
        // 跨 Tab 常驻保活 + 首页空闲静默预热：严禁使用 .alpha(0f)（三星 One UI 黑屏规则），改用 zIndex(-1f) 置于不透明原生屏后
        if (webViewWarmed || isWebTab) {
            val dockExtraDp = if (showDock || showPlanDock || showDevotionalDock) ShellMetrics.dockContentHeight.toInt() else 0
            val bottomPadDp = (ShellMetrics.tabRowHeight.dp + shellTabBarBottomInset()).value.toInt() + dockExtraDp + 20
            Box(Modifier.fillMaxSize().zIndex(if (isWebTab) 0f else -1f)) {
                androidx.compose.runtime.key(reloadToken) {
                    AppPackWebView(
                        initialRoute = computedWebRoute,
                        tabId = activeSlot.id,
                        locale = appLocale,
                        currentBook = activeBookId,
                        currentChapter = activeChap,
                        locateRequest = panoramaLocate,
                        bottomInsetDp = bottomPadDp,
                        chromeBottomDp = chromeBottomDp,
                        isActiveTab = isWebTab,
                        chapterAudio = audio,
                        musicPlayer = music,
                        homeController = home,
                        ambientPlayer = ambient,
                        authStore = auth,
                        translationDownloader = downloader,
                        onSetSleepTimer = { mins -> setSleepTimerAll(mins) },
                        onPlayChapter = { bId, ch, _ ->
                            BibleCatalog.book(bId)?.let { b ->
                                openedBook = b
                                chapter = ch
                                loadChapterAudioNow(b, ch, autoPlay = true)
                            }
                        },
                        onAuthSignIn = { authRoute = "login" },
                        onAuthSignOut = { scope.launch { syncEngine.prepareSignOut(); auth.signOut() } },
                        onSetTheme = { mode ->
                            context.getSharedPreferences("askbible.appearance", android.content.Context.MODE_PRIVATE)
                                .edit().putString("mode", mode).apply()
                        },
                        onOpenChapter = { bId, ch ->
                            BibleCatalog.book(bId)?.let { b ->
                                openedBook = b
                                chapter = ch
                                activity.recordOpened(b.id, ch, b.name(displayLocale))
                                achievements.noteChapterOpened(b.id, ch)
                            }
                            if (activeSlot.dock != "scripture") {
                                activeSlotId = slotIdFor("read", fallbackDock = "scripture")
                            }
                        },
                        onSelectTab = { targetId ->
                            drawerOverrideRoute = null
                            if (targetId == "music") {
                                showMusicOverlay = true
                            } else {
                                showMusicOverlay = false
                                tabsConfig.slotById(targetId)?.let { activeSlotId = it.id }
                            }
                        },
                        onBack = { showMusicOverlay = false; activeSlotId = slotIdFor("home", fallbackMode = "native-home") },
                    )
                }
            }
        }
        if (!isWebTab) {
            Box(Modifier.fillMaxSize().zIndex(0f)) {
                val screenKey = if (showMusicOverlay) "__music__" else activeSlot.id
                tabState.SaveableStateProvider(screenKey) {
                    if (showMusicOverlay) {
                        MusicScreen(
                            player = music,
                            onChromeHidden = { musicChromeHidden = it },
                            onBackHome = { musicChromeHidden = false; showMusicOverlay = false; activeSlotId = slotIdFor("home", fallbackMode = "native-home") },
                            sleepActive = audio.sleepDeadlineMs != null || music.sleepDeadlineMs != null || home.sleepDeadlineMs != null || ambient.sleepDeadlineMs != null,
                            onSleepTimer = { showSleepSheet = true },
                        )
                    } else when (activeSlot.mode) {
                "native-home" -> HomeScreen(
                    verse = home.verse,
                    textScale = naturePrefs.textScale,
                    sceneId = naturePrefs.sceneId,
                    scenes = NatureScenes.sortedByUsage(naturePrefs.usage),
                    liveVideo = naturePrefs.liveVideo,
                    ambientSlotId = ambient.slotId,
                    voiceOn = home.voiceOn,
                    voiceAvailable = home.voiceAvailable,
                    playingAlbum = if (music.isPlaying) music.track?.album else null,
                    selectedAlbum = music.album,
                    ambientVolume = ambient.volume, onAmbientVolume = { ambient.volume = it },
                    onChooseAlbum = { music.selectAlbum(it) },
                    onOpenMusic = { homeChromeHidden = false; showMusicOverlay = true },
                    onNextMusic = { music.next() },
                    sleepTimerMinutes = sleepTimerMinutes,
                    onSelectScene = { id ->
                        if (id != naturePrefs.sceneId) {
                            naturePrefs.bumpUsage(id)
                            naturePrefs.selectScene(id)
                            if (ambient.isOn) NatureScenes.scene(id)?.defaultAmbient?.let { ambient.start(it) }
                        }
                    },
                    onSwipeScene = { step ->
                        val all = NatureScenes.scenes
                        if (all.size > 1) {
                            val i = all.indexOfFirst { it.id == naturePrefs.sceneId }.coerceAtLeast(0)
                            val next = all[Math.floorMod(i + step, all.size)]
                            naturePrefs.selectScene(next.id)
                            if (ambient.slotId != null) next.defaultAmbient?.let { ambient.start(it) }
                        }
                    },
                    onToggleLiveVideo = { naturePrefs.toggleLiveVideo(!naturePrefs.liveVideo) },
                    onToggleAmbient = { id -> if (ambient.slotId == id) ambient.stop() else ambient.start(id) },
                    onBumpTextScale = { naturePrefs.bumpTextScale(it) },
                    onCycleSleepTimer = { setSleepTimerAll(NatureScenes.cycleSleepTimer(sleepTimerMinutes)) },
                    onToggleVoice = { home.toggleVoice() },
                    onPressAlbum = { album ->
                        if (music.isPlaying && music.track?.album == album) music.pause()
                        else { val wasPlaying = music.isPlaying; music.selectAlbum(album); if (!wasPlaying) music.toggle() }
                    },
                    onOpenMenu = { showMenu = true },
                    onOpenVerseContext = {
                        val loc = me.askbible.native_.data.GoldenVerseAudioSource.parseVerseKey(home.verseKey)
                        val b = loc?.let { BibleCatalog.book(it.bookId) }
                        if (loc != null && b != null) {
                            planFlowActive = false; listenBook = null; chapterFromPlan = false; chapterFromHome = true; xrefReturnOrigin = null
                            pickingBook = null; showSearch = false; showFavorites = false; searchReturnQuery = null
                            focusKeyword = null; focusVerse = loc.verse; chapter = loc.chapter; openedBook = b; activeSlotId = slotIdFor("read", fallbackDock = "scripture")
                        }
                    },
                    onBookmarkVerse = {
                        val loc = me.askbible.native_.data.GoldenVerseAudioSource.parseVerseKey(home.verseKey)
                        val b = loc?.let { BibleCatalog.book(it.bookId) }
                        if (loc != null && b != null) {
                            val added = bookmarks.toggle(b.id, b.name(displayLocale), loc.chapter, loc.verse, translation.id, home.verse.text)
                            if (added) copyText(context, "${home.verse.reference} ${home.verse.text}")
                            toast = SiteCopy.t(if (added) "pages.read.verseBookmarkSaved" else "pages.read.verseBookmarkRemoved", appLocale)
                        }
                    },
                    chromeHidden = homeChromeHidden,
                    onChromeHidden = { homeChromeHidden = it },
                    immersiveLandscape = homeLandscape,
                )
                "native-map" -> {
                    // 地图跟随播放坞里的经文（播放 / 暂停都跟，D-320）；没有经文时跟阅读位置
                    val mapBookId = dockAudioPos?.first ?: openedBook?.id ?: activity.lastPosition?.bookId ?: "GEN"
                    val mapChap = dockAudioPos?.second ?: if (openedBook != null) chapter else (activity.lastPosition?.chapter ?: 1)
                    MapAtlasWebView(
                        bookId = mapBookId,
                        chapter = mapChap,
                        shellPlaying = audio.isPlaying && dockAudioPos != null,
                        shellVerse = audio.activeVerse,
                        chromeBottomDp = chromeBottomDp,
                        customBaseUrl = activeSlot.route?.takeIf { it.startsWith("https://") || it.startsWith("http://") },
                        locale = appLocale,
                        authStore = auth,
                        onNarrationStateChanged = { playing ->
                            if (playing) {
                                audio.pause()
                                devotional.stop()
                                home.stopVoice()
                                music.setDucked(true)
                                ambient.setDucked(true)
                            } else {
                                music.setDucked(audio.isPlaying)
                                ambient.setDucked(audio.isPlaying || music.isPlaying || home.voiceOn || devotional.isPlaying)
                            }
                        },
                        onCosmicToneChanged = { cosmic -> mapCosmicStage = cosmic },
                        onChapterChanged = { bId, ch ->
                            BibleCatalog.book(bId)?.let { b ->
                                openedBook = b
                                chapter = ch
                                activity.recordOpened(b.id, ch, b.name(displayLocale))
                                achievements.noteChapterOpened(b.id, ch)
                            }
                        },
                        onGoToBible = { activeSlotId = slotIdFor("read", fallbackDock = "scripture") },
                        onBack = { activeSlotId = if (openedBook != null) slotIdFor("read", fallbackDock = "scripture") else slotIdFor("home", fallbackMode = "native-home") },
                    )
                }
                else -> Unit
                    }
                }
            }
        }

        // RN：只有读经坞出现时才在坞 + 底栏后面铺羊皮（整屏图钉在屏幕底，与页面底图像素重合，看不出接缝）；
        // 其余羊皮页底栏透明，正文靠 parchmentFade 在底栏前渐隐 —— 之前整块铺一层会在坞顶露出一条硬边
        // 读经计划目录 / 详情 / 今日读经是独立子页，不放底栏（Josh「独立页下面无需放图标」，靠左上返回键回来；章页打开后照常）
        // 计划目录 / 详情是独立子页，不放底栏；播放页是主页级页面，底栏照常
        val standalonePage = (onPlanTab && planRoute != "play" && !showSearch) || authRoute != null || (showMusicOverlay && musicChromeHidden) || homeLandscape
        val anyDock = showDock || showPlanDock
        LaunchedEffect(standalonePage) { if (standalonePage) chromeBottomDp = 0 }
        if (!standalonePage) Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth()
            // 实测悬浮栏顶边到屏幕最底的距离，推给网页统一避让（不再各处写死）
            .onGloballyPositioned { c ->
                val rootH = c.findRootCoordinates().size.height
                val topPx = c.positionInRoot().y
                val dp = ((rootH - topPx) / chromeDensity.density).roundToInt().coerceAtLeast(0)
                if (kotlin.math.abs(dp - chromeBottomDp) >= 1) chromeBottomDp = dp
            }) {
        Column(Modifier.fillMaxWidth()) {
            if (showDevotionalDock) {
                DevotionalDock(devotional, me.askbible.native_.ui.LocalParchment.current,
                               onOpen = { devotional.currentKey?.let { md -> devotionalDate = me.askbible.native_.data.SolidJoys.dateForKey(md) }; planRoute = "devotional" })
                Spacer(Modifier.height(ShellMetrics.tabBarDockGap.dp))
            } else if (showDock || showPlanDock) {
                // 全 App 一个播放坞（D-320，与网页同一逻辑）：同一个调用点，切页面不重建；
                // 计划播放页只把 上一 / 下一 / 播放 换成计划队列的动作（D-287：播放键没建池时从选中章起播）
                val planMode = showPlanDock
                PlaybackDock(
                    audio = audio,
                    available = if (planMode) planActiveAudioAvailable else audioUrl != null || audio.isPlaying,
                    theme = if (activeSlot.mode == "native-map" && mapCosmicStage) Parchment.dark else me.askbible.native_.ui.LocalParchment.current,
                    onSkipNext = { if (planMode) planNext() else skipNext() },
                    onSkipPrev = { if (planMode) planPrev() else skipPrev() },
                    onToggle = if (planMode) ({ planTogglePlay() }) else null,
                    // D-322：左键开目录（读经/地图槽位直接弹出选章，不强跳走）
                    onOpenCatalog = {
                        if (activeSlot.dock != "scripture") activeSlotId = slotIdFor("read", fallbackDock = "scripture")
                        (openedBook ?: targetBook)?.let { pickingBook = it; pickerShowBooks = true }
                    },
                )
                // RN shellTabBarStyles.wrap.gap：坞与 Tab 行之间 6
                Spacer(Modifier.height(ShellMetrics.tabBarDockGap.dp))
            }
            // 首页闲置收起时底栏淡出（D-28）；淡出期间点那一带只是把界面叫回来，不切 Tab
            val readerPureHidden = activeSlot.allowPureHide && me.askbible.native_.ui.ReaderChromeState.hidden.value
            val homeBarHidden = (activeSlot.mode == "native-home" && !showMusicOverlay && homeChromeHidden) || readerPureHidden
            val tabBarAlpha by androidx.compose.animation.core.animateFloatAsState(
                if (homeBarHidden) 0f else 1f, androidx.compose.animation.core.tween(300), label = "homeTabBar")
            Box {
            ShellTabBar(
                slots = slots,
                selectedSlotId = activeSlot.id,
                locale = appLocale,
                onSelectSlot = { nextSlot ->
                    drawerOverrideRoute = null
                    val extUrl = tabsConfig.externalUrl(nextSlot)
                    if (nextSlot.mode == "external" || extUrl != null) {
                        if (extUrl != null) {
                            runCatching {
                                context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(extUrl)))
                            }
                        }
                        return@ShellTabBar
                    }
                    showMusicOverlay = false
                    if (nextSlot.id == activeSlot.id && nextSlot.reselect == "catalog" && openedBook != null && !showSearch && !showFavorites) {
                        pickerShowBooks = true
                        pickingBook = openedBook
                    } else {
                        activeSlotId = nextSlot.id
                        if (nextSlot.dock == "plan") planFlowListen = true
                    }
                },
                // 羊皮底由外层 bottomScrim 连坞带导航栏一起铺；这里不再铺第二层，
                // 否则两层纹理错位会在 Tab 行底边露出一条横线
                parchmentScrim = false,
                cosmicDark = activeSlot.mode == "native-map" && mapCosmicStage,
                tabsConfig = tabsConfig,
                modifier = Modifier
                    .alpha(tabBarAlpha)
                    .padding(bottom = shellTabBarBottomInset())
                    .height(ShellMetrics.tabRowHeight.dp),
            )
            if (homeBarHidden) Box(Modifier.matchParentSize().pointerInput(Unit) {
                detectTapGestures { homeChromeHidden = false; me.askbible.native_.ui.ReaderChromeState.hidden.value = false }
            })
            }
        }
        }

        when (authRoute) {
            "login" -> LoginScreen(auth, appLocale, onBack = { authRoute = null }, onRegister = { authRoute = "register" }, onDone = { authRoute = null })
            "register" -> RegisterScreen(auth, appLocale, onBack = { authRoute = null }, onLogin = { authRoute = "login" }, onDone = { authRoute = null })
        }

        NavDrawer(
            open = showMenu,
            locale = appLocale,
            localeOverride = localeOverride,
            userName = auth.user?.let { MemberAuthRules.shortAccountName(it.name.ifEmpty { it.email }) },
            translationLabel = translation.label(appLocale),
            syncDetail = if (auth.user == null) null else syncDetailText(syncEngine, appLocale),
            versionLabel = appVersionLabel(context),
            onSetLocale = applyLocaleChoice,
            onOpenTranslations = { showMenu = false; showTranslationPanel = true },
            onLogin = { showMenu = false; authRoute = "login" },
            onRegister = { showMenu = false; authRoute = "register" },
            onLogout = { showMenu = false; scope.launch { syncEngine.prepareSignOut(); auth.signOut() } },
            onOpenMusic = { showMenu = false; showMusicOverlay = true },
            onFeedback = { showMenu = false; openSupportMail(context) },
            reminderEnabled = reminderOn,
            reminderTime = reminderTime,
            onToggleReminder = {
                if (reminderOn) {
                    ReadingReminder.apply(context, false, ReadingReminder.hour(context), ReadingReminder.minute(context))
                    reminderOn = false
                } else if (!ReadingReminder.canNotify(context) && android.os.Build.VERSION.SDK_INT >= 33) {
                    notifyPermission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    reminderOn = ReadingReminder.apply(context, true, ReadingReminder.hour(context), ReadingReminder.minute(context))
                    if (!reminderOn) toast = SiteCopy.t("native.reminderDenied", appLocale)
                }
            },
            onPickReminderTime = { showMenu = false; showReminderTime = true },
            updateDetail = updateStatusDetail,
            onCheckUpdates = {
                if (!checkingUpdates) {
                    val ver = appVersionLabel(context)
                    checkingUpdates = true
                    updateStatusDetail = "$ver · ${SiteCopy.t("native.updateChecking", appLocale)}"
                    scope.launch {
                        withContext(Dispatchers.IO) { runCatching { Endpoints.refresh() } }
                        val selfOutcome = if (BuildConfig.SELF_UPDATE) {
                            AppUpdater.checkOutcome(context, force = true)
                        } else null
                        val playOutcome = if (!BuildConfig.SELF_UPDATE) {
                            (context as? android.app.Activity)?.let { PlayUpdateGate.checkManual(it) }
                        } else null
                        val (appPackOutcome, packOutcome) = withContext(Dispatchers.IO) {
                            val ap = runCatching { AppPackStore.refreshSync(context, force = true) }.getOrNull()
                            runCatching { AppPackStore.commitPendingSwap(context) }
                            ap to PackStore.refreshInstalledPacksSync(context, force = true)
                        }
                        val totalUpdated = packOutcome.updatedCount + (if (appPackOutcome?.downloadedFiles ?: 0 > 0 || appPackOutcome?.readyToSwap == true) 1 else 0)
                        val checkedAt = formatLocalTimestamp()
                        checkingUpdates = false
                        when {
                            selfOutcome?.status == AppUpdater.CheckStatus.AVAILABLE && selfOutcome.info != null -> {
                                showMenu = false
                                updateStatusDetail = "v${selfOutcome.info.version} · $checkedAt"
                            }
                            playOutcome == PlayUpdateGate.ManualOutcome.STARTED_FLOW ||
                                playOutcome == PlayUpdateGate.ManualOutcome.COMPLETED_DOWNLOADED -> {
                                showMenu = false
                                updateStatusDetail = "$ver · $checkedAt"
                            }
                            totalUpdated > 0 -> {
                                reloadToken += 1
                                val appliedText = SiteCopy.f(
                                    "native.updatePacksApplied",
                                    mapOf("count" to "$totalUpdated"),
                                    appLocale,
                                )
                                updateStatusDetail = "$ver · $appliedText · $checkedAt"
                                toast = "$appliedText（$ver · $checkedAt）"
                            }
                            !packOutcome.catalogReachable &&
                                (selfOutcome?.status == AppUpdater.CheckStatus.NETWORK_FAILED || !BuildConfig.SELF_UPDATE) -> {
                                val failText = SiteCopy.t("native.updateCheckFailed", appLocale)
                                updateStatusDetail = "$ver · $failText · $checkedAt"
                                toast = failText
                            }
                            else -> {
                                val latestText = SiteCopy.t("native.updateUpToDate", appLocale)
                                updateStatusDetail = "$ver · $latestText · $checkedAt"
                                toast = SiteCopy.f(
                                    "native.updateUpToDateToast",
                                    mapOf("version" to "$ver · $checkedAt"),
                                    appLocale,
                                )
                            }
                        }
                    }
                }
            },
            onDeleteAccount = { showMenu = false; confirmDeleteAccount = true },
            drawerLinks = tabsConfig.drawerLinks,
            onOpenDrawerLink = { link ->
                showMenu = false
                val ext = link.externalUrl()
                if (ext != null) {
                    runCatching {
                        context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(ext)))
                    }
                } else {
                    drawerOverrideRoute = link.route
                    showMusicOverlay = false
                    tabsConfig.firstSlotByMode("web")?.let { activeSlotId = it.id }
                }
            },
            onClose = { showMenu = false },
        )

        if (highlighting && openedBook != null) {
            HighlightBar(
                locale = appLocale,
                color = highlightColor,
                erasing = erasing,
                onPickColor = { highlightColor = it; erasing = false },
                onErase = { erasing = true },
                onDone = { highlighting = false; erasing = false },
            )
        }

        if (showReminderTime) {
            TimePickerSheet(
                title = SiteCopy.t("native.reminderTitle", appLocale),
                hour = ReadingReminder.hour(context),
                minute = ReadingReminder.minute(context),
                doneTitle = SiteCopy.t("native.done", appLocale),
                onDone = { h, m ->
                    showReminderTime = false
                    reminderOn = ReadingReminder.apply(context, true, h, m)
                    reminderTime = ReadingReminder.timeLabel(context)
                    if (!reminderOn) toast = SiteCopy.t("native.reminderDenied", appLocale)
                },
                onCancel = { showReminderTime = false },
            )
        }

        if (confirmDeleteAccount) {
            // 不可逆操作走确认单（RN confirmDeleteAccount 的 Alert）
            ConfirmSheet(
                title = SiteCopy.t("native.deleteAccount", appLocale),
                message = SiteCopy.t("native.deleteAccountConfirm", appLocale),
                confirmTitle = SiteCopy.t("native.deleteAccount", appLocale),
                cancelTitle = SiteCopy.t("native.cancel", appLocale),
                onConfirm = {
                    confirmDeleteAccount = false
                    scope.launch {
                        val err = auth.deleteAccount()
                        // A rejected/offline deletion must preserve local reading
                        // data. Do not clear a new account signed in during DELETE.
                        if (err == null && auth.user == null) syncEngine.prepareSignOut()
                        toast = if (err != null) SiteCopy.localizeKnown(err, appLocale)
                                else SiteCopy.t("native.deleteAccountDone", appLocale)
                    }
                },
                onCancel = { confirmDeleteAccount = false },
            )
        }

        if (showWelcome) {
            WelcomeScreen(
                auth = auth,
                locale = appLocale,
                localeOverride = localeOverride,
                onSetLocale = applyLocaleChoice,
                onDone = { OnboardingPrefs.complete(context); showWelcome = false },
            )
        }

        pickingBook?.let { b ->
            ChapterPickerSheet(
                bookLabel = bookLabel,
                locale = readChromeLocale,
                book = b,
                chapterCount = b.chapterCount,
                currentChapter = if (openedBook?.id == b.id) chapter else null,
                initialShowBooks = pickerShowBooks,
                onPick = { n ->
                    planFlowActive = false; listenBook = null; chapterFromPlan = false; chapterFromHome = false; xrefReturnOrigin = null
                    focusVerse = null; focusKeyword = null; searchReturnQuery = null
                    chapter = n; openedBook = b; pickingBook = null; pickerShowBooks = false
                },
                onPickBookChapter = { targetBook, n ->
                    planFlowActive = false; listenBook = null; chapterFromPlan = false; chapterFromHome = false; xrefReturnOrigin = null
                    focusVerse = null; focusKeyword = null; searchReturnQuery = null
                    chapter = n; openedBook = targetBook; pickingBook = null; pickerShowBooks = false
                },
                onClose = { pickingBook = null; pickerShowBooks = false },
            )
        }

        if (showTranslationPanel) {
            TranslationPanel(
                current = translation,
                secondary = secondary,
                // 界面文案目前只有中文：面板里的译本名与分组名按中文界面走（系统英文时不混一行英文），繁体系统给繁体
                locale = appLocale, downloader = downloader, catalogRevision = catalogRevision,
                onSelect = { translation = it; translationPrefs.write(it, secondary) },
                onSelectSecondary = { secondary = it; translationPrefs.write(translation, it) },
                onClose = { showTranslationPanel = false },
            )
        }

        actionVerse?.let { v ->
            val b = book
            if (b != null) {
                val verseColors = highlights.colors(translation.id, b.id, chapter, v.number)
                val currentHex = verseColors.values.firstOrNull()
                Box(
                    Modifier
                        .fillMaxSize()
                        .clickableNoRipple { actionVerse = null }
                        .navigationBarsPadding()
                        .padding(bottom = (ShellMetrics.tabRowHeight + ShellMetrics.dockContentHeight + 22f).dp),
                    contentAlignment = Alignment.BottomCenter,
                ) {
                    InstantVerseHighlightBar(
                        verseNumber = v.number,
                        bookmarked = bookmarks.isBookmarked(translation.id, b.id, chapter, v.number),
                        currentHex = currentHex,
                        locale = appLocale,
                        onPickColor = { hex ->
                            highlights.paint(translation.id, b.id, chapter, v.number, 0 until maxOf(1, v.text.length), hex)
                            actionVerse = null
                        },
                        onCopy = {
                            copyText(context, VerseShareText.clipboard(b.name(displayLocale), chapter, v.number, v.text))
                            toast = SiteCopy.t("pages.read.verseCopied", appLocale)
                            actionVerse = null
                        },
                        onBookmark = {
                            val added = bookmarks.toggle(b.id, b.name(displayLocale), chapter, v.number, translation.id, v.text)
                            if (added) copyText(context, VerseShareText.clipboard(b.name(displayLocale), chapter, v.number, v.text))
                            toast = SiteCopy.t(if (added) "pages.read.verseBookmarkSaved" else "pages.read.verseBookmarkRemoved", appLocale)
                            actionVerse = null
                        },
                        onShareCard = {
                            shareCardPayload = VerseSharePayload(
                                reference = "${b.name(displayLocale)} $chapter:${v.number}",
                                translationName = translation.label(appLocale),
                                text = v.text.trim(),
                            )
                            actionVerse = null
                        },
                        onMultiSelect = { selectedVerses = setOf(v.number); actionVerse = null },
                        onDismiss = { actionVerse = null },
                    )
                }
            }
        }

        shareCardPayload?.let { payload ->
            VerseShareCardSheet(
                payload = payload,
                locale = appLocale,
                onCopied = { toast = SiteCopy.t("pages.read.verseCopied", appLocale) },
                onClose = { shareCardPayload = null },
            )
        }

        // 多节选择的底部卡片：画在播放坞之上
        if (selectedVerses.isNotEmpty() && openedBook != null) {
            val b = openedBook!!
            VerseSelectionSheet(
                count = selectedVerses.size,
                locale = appLocale,
                onCopy = {
                    // 多节复制：按节号顺序，每节一行「书名 章:节 正文」（RN copySelectedVerses）
                    val db = ScriptureDatabase.open(context, translation.id)
                    val name = bookLabel(b)
                    val verses = try { db?.loadChapter(b.id, chapter).orEmpty() } catch (_: Throwable) { emptyList() }
                    val lines = selectedVerses.sorted().mapNotNull { n ->
                        verses.firstOrNull { it.number == n }?.let { "$name $chapter:$n ${displayLocale.zh(it.text)}" }
                    }
                    if (lines.isNotEmpty()) {
                        copyText(context, lines.joinToString("\n"))
                        toast = SiteCopy.f("pages.read.verseSelectionCopied", mapOf("count" to "${selectedVerses.size}"), appLocale)
                    }
                    selectedVerses = emptySet()
                },
                onClear = { selectedVerses = emptySet() },
            )
        }
        toast?.let { msg ->
            // RN ReadVerseBookmarkFeedback：底部 108 + 安全区之上，居中胶囊
            Box(Modifier.fillMaxSize().navigationBarsPadding().padding(bottom = (108f + ShellMetrics.tabRowHeight + ShellMetrics.dockContentHeight).dp, start = 24.dp, end = 24.dp),
                contentAlignment = Alignment.BottomCenter) { VerseFeedbackToast(msg) }
        }

        val xd = xrefData
        if (xrefVerse != null && book != null && xd != null) {
            VerseXrefSheet(
                locale = displayLocale,
                bookName = book.name(displayLocale), chapter = chapter, xrefs = xd, size = size,
                snippet = { ref ->
                    ScriptureDatabase.open(context, translation.id)?.let { db ->
                        try { db.loadChapter(ref.bookId, ref.chapter).firstOrNull { it.number == ref.verseStart }?.text }
                        finally { db.close() }
                    }
                },
                onOpen = { ref ->
                    val orig = xrefVerse
                    xrefVerse = null
                    BibleCatalog.book(ref.bookId)?.let { b ->
                        if (orig != null) xrefReturnOrigin = Triple(book, chapter, orig)
                        focusKeyword = null
                        focusVerse = ref.verseStart
                        chapter = ref.chapter
                        openedBook = b
                    }
                },
                onClose = { xrefVerse = null },
            )
        }

        // 成就页：从探索页的等级条卡片进来，盖在最上面（返回键由 BackHandler 接）
        if (showAchievements) {
            AchievementsScreen(achievements, auth.user?.name.orEmpty(), appLocale, me.askbible.native_.ui.LocalParchment.current,
                               onBack = { showAchievements = false })
        }
        // +XP 飘字 + 勋章 / 印章 / 升级提示（Josh 2026-09-18「要感觉到 XP 一直在增加」）
        Box(Modifier.fillMaxSize().statusBarsPadding(), contentAlignment = Alignment.TopCenter) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                // 首页一律不弹（首页静默，Josh 2026-10-02「保持首页不打扰」）——事件留在 pending 里不消费，离开首页后照常补上；
                // +XP 飘字在首页直接不进队列（AchievementStore.quiet）
                if (activeSlot.mode != "native-home" || showMusicOverlay) {
                    EarnedToast(achievements, appLocale, me.askbible.native_.ui.LocalParchment.current, Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
                }
                XPFloater(achievements, Modifier.padding(top = 60.dp))
            }
        }

        if (showSleepSheet) {
            SleepTimerSheet(
                remainingLabel = audio.sleepRemainingLabel ?: music.sleepRemainingLabel,
                onPick = { m -> setSleepTimerAll(m ?: 0) },
                onClose = { showSleepSheet = false })
        }
    }
}

/** 复制到系统剪贴板 */
private fun copyText(context: android.content.Context, text: String) {
    val cm = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
    cm.setPrimaryClip(android.content.ClipData.newPlainText("verse", text))
}
