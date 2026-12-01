package me.askbible.native_.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import kotlinx.coroutines.delay
import me.askbible.native_.data.AchievementStore
import me.askbible.native_.data.RemoteTranslations
import me.askbible.native_.data.SiteCopy
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.unit.Density
import me.askbible.native_.data.InfoEditionVariant
import kotlinx.coroutines.launch
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.askbible.native_.data.BibleCatalog
import me.askbible.native_.data.ChapterSegmentMeta
import me.askbible.native_.data.ChapterSegments
import me.askbible.native_.data.LoadedVerse
import me.askbible.native_.data.Parchment
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.border
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.ui.draw.drawBehind
import androidx.compose.material3.DropdownMenu
import androidx.compose.ui.draw.drawBehind
import androidx.compose.material3.DropdownMenuItem
import me.askbible.native_.data.TranslationDelivery
import me.askbible.native_.data.ScriptureTranslation
import me.askbible.native_.data.ReadChrome
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.ReadSize
import me.askbible.native_.data.ReadTypographyMetrics
import me.askbible.native_.data.ShellMetrics

/**
 * 阅读章页。版式逐项对齐 RN 的 ReadChapterScreen（verseParagraphFlow 连排模式），与 iOS 的 ChapterView 对等：
 * 「书名 第N章」标题 + 细线、按 chapter-segments 分段连排、小标题居中、段间 16 / 带小标题 22 + 96 细线、
 * 结尾「‹ 第N章 | 书名 | 第N章 ›」+ 渐变收尾。
 */
@Composable
fun ChapterScreen(
    bookId: String,
    /** 按读经展示语言取好的书名（中文译本中文名 / 英文译本英文名） */
    bookName: String,
    chapter: Int,
    /** 读经展示语言（RN readDisplayLocale）：标题格式、小标题、章末「第N章 / Chapter N」、读后两版都按它 */
    locale: AppLocale = AppLocale.ZH_CN,
    /** 界面语言（读后两版这类「只有中文内容」的模块按它决定出不出，不跟译本语言） */
    uiLocale: AppLocale = AppLocale.ZH_CN,
    /** 译本语言既不是中文也不是英文：章标题用「Génesis 1」，段落小标题不出（没有这个语种的） */
    foreignText: Boolean = false,
    /** 当前主译本 id（判断是不是下载型，给提示用） */
    translationId: String = "",
    translationLabel: String = "",
    secondaryLabel: String? = null,
    onSelectSize: (ReadSize) -> Unit = {},
    onToggleBilingual: (Boolean) -> Unit = {},
    onOpenChapterPicker: () -> Unit = {},
    xrefReturnLabel: String? = null,
    onReturnXrefOrigin: () -> Unit = {},
    /** 在线 / 下载型译本取数中 / 取不到（内置译本瞬时读库，不会看到） */
    loading: Boolean = false,
    failed: Boolean = false,
    onRetry: () -> Unit = {},
    verses: List<LoadedVerse>,
    xrefVerses: Set<Int>,
    size: ReadSize,
    activeVerse: Int?,
    /** 跟读高亮：当前节内的朗读进度（0…1），用来再插值定位到句 */
    activeVerseProgress: Double = 0.0,
    onBack: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenPanorama: () -> Unit = {},
    onSizeUp: () -> Unit,
    onSizeDown: () -> Unit,
    theme: Parchment = LocalParchment.current,
    isPlaying: Boolean = false,
    /** 副译本对照：节号 → 对照文；空则不显示 */
    contrast: Map<Int, String> = emptyMap(),
    /** 点了有串珠的节号 → 经文关联 */
    onTapVerse: (Int) -> Unit = {},
    bookmarked: Set<Int> = emptySet(),
    /** 从搜索 / 收藏跳进来要定位并标出的那节 */
    focusVerse: Int? = null,
    /** 从搜索跳进来时的关键词：那节里只标关键词，不铺整节框 */
    focusKeyword: String? = null,
    onDoubleTapVerse: (LoadedVerse) -> Unit = {},
    onLongPressVerse: (LoadedVerse) -> Unit = {},
    /** 多节选择（Josh 2026-09-11「长按要能选多节一起复制」）：非空即进入选择态，单击整节切换 */
    selectedVerses: Set<Int> = emptySet(),
    onToggleSelection: (Int) -> Unit = {},
    /** 划重点：节号 → （节内字符下标 → 颜色）+ 当前颜色 / 擦除 */
    highlights: Map<Int, Map<Int, String>> = emptyMap(),
    paintColor: String? = null,
    eraseMode: Boolean = false,
    onPaint: (Int, IntRange) -> Unit = { _, _ -> },

    onOpenSearch: () -> Unit = {},
    onOpenFavorites: () -> Unit = {},
    /** 结尾中间的书名 → 回目录 */
    onOpenCatalog: () -> Unit = {},
    /** 结尾左右的上一章 / 下一章（可跨卷） */
    onNavigate: (bookId: String, chapter: Int) -> Unit = { _, _ -> },
    /** 成就：滚到章末即算读完这一章（点亮书卷印章的唯一入口） */
    onReachedEnd: () -> Unit = {},
    /** 成就：滚过 n 节经文，给微反馈 XP（同一段只报一次） */
    onVersesRead: (Int) -> Unit = {},
    /** 成就账本：只用来接「读完这一章」那条事件，做标题亮金的专属动效 */
    achievements: AchievementStore? = null,
    /** 章末「听到」单章讲道伴听（复用人声播放器与互斥焦点） */
    sermonPlayer: me.askbible.native_.audio.DevotionalPlayer? = null,
) {
    val context = LocalContext.current
    // 章页上的界面小字（署名、上一章 / 下一章）：法语等版本用英文，别在法语经文下面写中文
    val chromeLocale = if (foreignText) AppLocale.EN else locale
    val meta = remember(bookId, chapter, locale, foreignText) {
        val m = ChapterSegments.meta(context, bookId, chapter, english = locale == AppLocale.EN)
        // 西语等版本：段落照分，小标题不出（我们只有中英两套）
        if (foreignText) ChapterSegmentMeta(emptyMap(), m.paragraphStarts) else m
    }
    val groups = remember(verses, meta) { ChapterSegments.paragraphGroups(verses, meta) }
    val neighbors = remember(bookId, chapter) { ChapterNeighbor.resolve(bookId, chapter) }
    val listState = androidx.compose.runtime.saveable.rememberSaveable(bookId, chapter, saver = androidx.compose.foundation.lazy.LazyListState.Saver) { androidx.compose.foundation.lazy.LazyListState() }

    // 「读完这一章」的专属动效：标题和细线短暂亮成金色再落回静止。
    // 刻意不弹卡片 —— 这是读经页最核心的完成时刻，语气要克制（Josh 2026-09-20 定）。
    val chapterDoneGlow = remember { Animatable(0f) }
    val pendingHead = achievements?.pending?.firstOrNull()
    LaunchedEffect(pendingHead) {
        val e = pendingHead as? AchievementStore.Event.ChapterRead ?: return@LaunchedEffect
        // 只认当前这一章；别的章的事件留给别人，不在这里消费
        if (!e.bookId.equals(bookId, ignoreCase = true) || e.chapter != chapter) return@LaunchedEffect
        achievements.consume()
        // 柔和档（Josh 2026-09-23「观感需要柔和一些」）：峰值只到 0.55，
        // 进场放慢到 0.52s、退场拉到 1.3s —— 是「被光照到」而不是「闪一下」
        chapterDoneGlow.animateTo(0.55f, tween(520))
        delay(420)
        chapterDoneGlow.animateTo(0f, tween(1300))
    }
    val glow = chapterDoneGlow.value
    // 成就上报去重：已报过的段 / 章末，换章自动作废（tag 里带卷章）
    val reportedGroups = remember { mutableStateOf(setOf<String>()) }
    val reportedEnd = remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    // 搜索定位标记：进来时亮着，用户一动某节就灭
    var searchFocus by remember(bookId, chapter, focusVerse) { mutableStateOf(focusVerse) }
    // 章末「读后两版」当前展开的是哪一版；换章清空
    var activeEdition by remember(bookId, chapter) { mutableStateOf<InfoEditionVariant?>(null) }
    var showTypographySheet by remember { mutableStateOf(false) }
    // 换章回到顶部：LazyColumn 状态跨章复用，不主动滚回去会停在上一章的位置（计划流顺章时标题在屏外）
    // Chapter-keyed saved state starts new chapters at the top and restores map returns.

    // 跟读时把当前「节」滚到可读区中心（RN scrollVerseToReadableCenter / readChapterReadableCenterFromScreen：
    // 顶栏 56 + 安全区 到 底部 72 + 安全区 + 音频条 220 之间的几何中心；偏差不到 8px 不动）。
    // 之前按「段」animateScrollToItem 只把段首顶到视口顶，长段后半的节会读到屏幕外（Josh 三星 2026-09-10）。
    // 用户手动滚动中不打断。
    val verseBounds = remember(bookId, chapter) { mutableStateMapOf<Int, Pair<Float, Float>>() }
    val rootView = LocalView.current
    val density = LocalDensity.current
    val navBarBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val sbTop = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    var appliedFocus by androidx.compose.runtime.saveable.rememberSaveable(bookId, chapter) { mutableStateOf<Int?>(null) }
    LaunchedEffect(bookId, chapter, focusVerse, groups.size) {
        // 搜索 / 收藏跳进来：先把那节所在的段滚进来，等排版报上那节的位置，再把那节对到视口中间。
        // 只按段滚的话段首顶到视口顶，长段后半的节还在屏外（Josh 2026-09-26「要拉到这个经文的地方」）
        val f = focusVerse ?: return@LaunchedEffect
        if (appliedFocus == f) return@LaunchedEffect
        val gi = groups.indexOfFirst { g -> g.any { it.number == f } }
        if (gi < 0) return@LaunchedEffect
        appliedFocus = f
        listState.scrollToItem(gi + 1)  // +1 跳过标题 item
        var b = verseBounds[f]
        var tries = 0
        while (b == null && tries < 10) { kotlinx.coroutines.delay(50); b = verseBounds[f]; tries++ }
        b ?: return@LaunchedEffect
        val target: Float = with(density) {
            val top = 56.dp.toPx() + sbTop.toPx()
            val bottom = rootView.height - 72.dp.toPx() - navBarBottom.toPx()
            top + (bottom - top) * 0.42f
        }
        val delta = (b.first + b.second) / 2 - target
        if (kotlin.math.abs(delta) >= with(density) { 8.dp.toPx() }) listState.scrollBy(delta)
    }
    LaunchedEffect(activeVerse, isPlaying) {
        val v = activeVerse ?: return@LaunchedEffect
        if (!isPlaying) return@LaunchedEffect
        val gi = groups.indexOfFirst { g -> g.any { it.number == v } }
        if (gi < 0) return@LaunchedEffect
        if (listState.isScrollInProgress) return@LaunchedEffect
        var b = verseBounds[v]
        if (b == null) {
            // 这节所在的段还没排上屏：先把段滚进来，等一帧拿到节的位置再对中
            listState.animateScrollToItem(gi + 1)  // +1 跳过标题 item
            kotlinx.coroutines.delay(80)
            b = verseBounds[v] ?: return@LaunchedEffect
        }
        val target: Float = with(density) {
            val top = 56.dp.toPx() + sbTop.toPx()
            val bottom = rootView.height - 72.dp.toPx() - navBarBottom.toPx() - 220.dp.toPx()
            (top + bottom) / 2
        }
        val delta = (b.first + b.second) / 2 - target
        if (kotlin.math.abs(delta) >= with(density) { 8.dp.toPx() }) listState.animateScrollBy(delta)
    }
    val m = size.metrics
    val statusBarTop = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val painting = paintColor != null || eraseMode
    // 各段落在这里注册回调（key = 段落首节号），外层 Box 在 Initial pass 直接同步 dispatch，零帧延迟
    val paintDispatch = remember { mutableMapOf<Int, (Offset) -> Unit>() }
    // Box 的根坐标偏移（状态栏等导致 Box 不在屏幕原点），用于把 change.position（Box 本地坐标）转成根坐标
    var boxRootOffset by remember { mutableStateOf(Offset.Zero) }

    Box(
        Modifier.fillMaxSize()
            .onGloballyPositioned { coords -> boxRootOffset = coords.positionInRoot() }
            // Initial pass：每个触点事件直接同步分发给所有段落，各段落自行判断 Y 范围后作画
            // 不 consume：点击 / 双击 / 长按等手势照常工作
            .pointerInput(painting) {
                if (!painting) return@pointerInput
                awaitPointerEventScope {
                    while (true) {
                        val ev = awaitPointerEvent(PointerEventPass.Initial)
                        val change = ev.changes.firstOrNull() ?: continue
                        if (change.pressed) {
                            val root = change.position + boxRootOffset
                            paintDispatch.values.forEach { it(root) }
                        }
                    }
                }
            }
    ) {
        ParchmentBackground(theme = theme)

        // 阅读器正文与标题统一由 Aa 7 档控制，不再叠乘全局 fontScale 导致字号与排版比例失衡（对齐 iOS ChapterView / NativeChapterText）
        CompositionLocalProvider(LocalDensity provides Density(density.density, 1f)) {
        LazyColumn(
            state = listState,
            // 划重点模式下禁止 LazyColumn 滚动，让 detectDragGestures 能抢到拖动事件（否则被 scroll 吃掉）
            userScrollEnabled = paintColor == null && !eraseMode,
            // 视口从屏幕顶开始（状态栏高度并进 contentPadding），顶部 70 渐隐才对得上 RN
            modifier = Modifier.fillMaxSize().parchmentFade(ParchmentFadePreset.CHAPTER),
            contentPadding = PaddingValues(
                start = 20.dp, end = 20.dp, top = 56.dp + statusBarTop,
                bottom = shellTabBarBottomInset() + (ShellMetrics.tabRowHeight + ShellMetrics.tabBarDockGap +
                          ShellMetrics.dockContentHeight + 44f).dp,
            ),
        ) {
            item(key = "header") {
                val displayTitle = ReadChrome.chapterTitle(bookName, chapter, chromeLocale)
                    .replace("第${chapter}章", "第\u2060${chapter}\u2060章")
                Column(Modifier.fillMaxWidth().padding(bottom = 6.dp)) {
                    me.askbible.native_.data.BiblePanorama.location(bookId, chapter)?.let { (act, section) ->
                        val a = me.askbible.native_.data.BiblePanorama.acts[act]
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clickableNoRipple(onOpenPanorama)
                                .padding(bottom = 6.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                AppLocale.pick("${a.zh} · ${section.zh}", "${a.en} · ${section.en}", uiLocale),
                                color = theme.ink.toColor().copy(alpha = 0.68f),
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Medium,
                            )
                            MaterialIcon(MI.CHEVRON_RIGHT, 15f, theme.ink.toColor().copy(alpha = 0.62f))
                        }
                    }
                    Text(
                        displayTitle,
                        Modifier.fillMaxWidth().padding(horizontal = 8.dp).padding(top = 2.dp, bottom = 16.dp),
                        color = androidx.compose.ui.graphics.lerp(
                            theme.ink.toColor(), androidx.compose.ui.graphics.Color(0xFFFFB101), glow),
                        fontSize = m.chapterTitleSize.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                    )
                    Box(
                        Modifier.fillMaxWidth().height(0.5.dp).background(
                            androidx.compose.ui.graphics.lerp(
                                theme.border.toColor(), androidx.compose.ui.graphics.Color(0xFFFFB101), glow)
                        )
                    )
                }
            }

            if (verses.isEmpty() && (loading || failed)) item(key = "status") {
                ChapterStatus(loading, ScriptureTranslation.find(translationId)?.delivery == TranslationDelivery.DOWNLOAD, theme, locale, onRetry)
            }
            itemsIndexed(groups, key = { _, g -> g.first().number }) { gi, group ->
                ParagraphBlock(group, gi, meta, locale, m, theme, xrefVerses, activeVerse, activeVerseProgress, contrast,
                    bookmarked = bookmarked, selected = selectedVerses, searchFocus = searchFocus,
                    searchKeyword = focusKeyword,
                    tapWholeVerse = selectedVerses.isNotEmpty(),
                    highlights = highlights, paintColor = paintColor, eraseMode = eraseMode, onPaint = onPaint,
                    paintDispatch = if (painting) paintDispatch else null,
                    onTapVerseNumber = { v ->
                        searchFocus = null
                        if (selectedVerses.isNotEmpty()) onToggleSelection(v) else if (v in xrefVerses) onTapVerse(v)
                    },
                    onDoubleTapVerse = { v ->
                        searchFocus = null
                        if (selectedVerses.isNotEmpty()) onToggleSelection(v)
                        else group.firstOrNull { it.number == v }?.let(onDoubleTapVerse)
                    },
                    onLongPressVerse = { v ->
                        searchFocus = null
                        if (selectedVerses.isNotEmpty()) onToggleSelection(v)
                        else group.firstOrNull { it.number == v }?.let(onLongPressVerse)
                    },
                    onVerseBounds = { b -> verseBounds.putAll(b) })
                // 这一段进过视口 = 这几节读过了（微反馈 XP）
                LaunchedEffect(bookId, chapter, gi) {
                    val tag = "$bookId:$chapter:$gi"
                    if (tag in reportedGroups.value) return@LaunchedEffect
                    reportedGroups.value = reportedGroups.value + tag
                    onVersesRead(group.size)
                }
            }

            // 在线译本的版权声明（YouVersion 条款要求展示；内置译本没有这一行）
            RemoteTranslations.attribution(translationId, chromeLocale)?.let { copyright ->
                item(key = "copyright") {
                    Text(copyright, Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 18.dp),
                         color = theme.faint.toColor(), fontSize = 12.sp, lineHeight = 16.sp)
                }
            }

            item(key = "ending") {
                // 章末这块也跟着亮一下：完成是「滚到章末」触发的，那一刻标题早滚出屏幕了，
                // 只亮标题的话用户根本看不见（2026-09-23 模拟器实测发现）。
                EndingSection(bookName, neighbors, theme, onOpenCatalog, onNavigate, chromeLocale, glow)
                // 看到章末 = 读完这一章（拖到底也算：读经本来就允许略读）
                LaunchedEffect(bookId, chapter) {
                    val tag = "$bookId:$chapter"
                    if (reportedEnd.value == tag) return@LaunchedEffect
                    reportedEnd.value = tag
                    onReachedEnd()
                }
            }
            if (!foreignText) item(key = "companion-modules") {
                CompanionModulesSection(
                    bookId = bookId,
                    chapter = chapter,
                    locale = uiLocale,
                    theme = theme,
                    sermonPlayer = sermonPlayer,
                )
            }
            // 读后两版入口：陪你探索 / 查找资料（RN ReadChapterPostReadingEditions）。
            // 库里只有中英两套：读中文版本给中文那套，读英文版本（或英文界面）给英文那套；
            // 法语 / 西语等版本没有对应语言的资料，整块不出 —— 不拿中文顶（Josh 2026-09-10：「没有语言就不展示更合适」）
            if (!foreignText) item(key = "post-reading") {
                PostReadingEditions(
                    bookId = bookId, chapter = chapter, size = size, theme = theme,
                    prev = neighbors.first, next = neighbors.second,
                    active = activeEdition, onActiveChange = { activeEdition = it },
                    english = locale == AppLocale.EN || uiLocale == AppLocale.EN,
                    onNavigate = onNavigate,
                    onBackToTop = { scope.launch { listState.animateScrollToItem(0) } },
                )
            }
        }
        }

        // 顶栏固定高度胶囊与 Aa 圆钮限制最大字号倍率，避免特大字号截断书名/译本
        CompositionLocalProvider(LocalDensity provides Density(density.density, minOf(density.fontScale, 1.08f))) {
        TopChrome(
            theme = theme,
            locale = uiLocale,
            bookName = bookName,
            chapter = chapter,
            translationLabel = translationLabel,
            bilingualLabel = secondaryLabel,
            xrefReturnLabel = xrefReturnLabel,
            onBack = onBack,
            onReturnXrefOrigin = onReturnXrefOrigin,
            onOpenChapterPicker = onOpenChapterPicker,
            onOpenSettings = onOpenSettings,
            onOpenPanorama = onOpenPanorama,
            onOpenSearch = onOpenSearch,
            onOpenFavorites = onOpenFavorites,
            onOpenTypography = { showTypographySheet = true },
        )
        }

        if (showTypographySheet) {
            ReaderTypographySheet(
                size = size,
                onSelectSize = onSelectSize,
                bilingualEnabled = secondaryLabel != null,
                secondaryLabel = secondaryLabel,
                onToggleBilingual = onToggleBilingual,
                onOpenFullTranslations = onOpenSettings,
                locale = uiLocale,
                theme = theme,
                onClose = { showTypographySheet = false },
            )
        }
    }
}

/** 一个段落：段前分隔（首段没有；带小标题时 22 高 + 96 宽细线，否则 16 空）→ 小标题 → 连排正文 → 副译本对照 */
@Composable
private fun ParagraphBlock(
    group: List<LoadedVerse>,
    index: Int,
    meta: ChapterSegmentMeta,
    locale: AppLocale,
    m: ReadTypographyMetrics,
    theme: Parchment,
    xrefVerses: Set<Int>,
    activeVerse: Int?,
    activeVerseProgress: Double,
    contrast: Map<Int, String>,
    bookmarked: Set<Int>,
    searchFocus: Int?,
    onTapVerseNumber: (Int) -> Unit,
    onDoubleTapVerse: (Int) -> Unit,
    onLongPressVerse: (Int) -> Unit,
    onVerseBounds: ((Map<Int, Pair<Float, Float>>) -> Unit)? = null,
    /** 多节选择态：单击整节都算切换选中 */
    tapWholeVerse: Boolean = false,
    /** 划重点 */
    highlights: Map<Int, Map<Int, String>> = emptyMap(),
    paintColor: String? = null,
    eraseMode: Boolean = false,
    onPaint: (Int, IntRange) -> Unit = { _, _ -> },
    paintDispatch: MutableMap<Int, (Offset) -> Unit>? = null,
    searchKeyword: String? = null,
    selected: Set<Int> = emptySet(),
) {
    val headings = (meta.headings[group.first().number] ?: emptyList()).map { locale.zh(it) }
    Column(Modifier.fillMaxWidth().padding(bottom = 14.dp)) {  // verseParagraphBlock.marginBottom
        if (index > 0) {
            if (headings.isEmpty()) {
                Spacer(Modifier.height(16.dp))
            } else {
                Box(Modifier.fillMaxWidth().height(22.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.width(96.dp).height(0.5.dp).background(theme.border.toColor(), CircleShape))
                }
            }
        }
        for (h in headings) {
            // segmentHeading：字号 +1、行高 +2、#70451F、700、字距 0.3、居中、首段上 10 其余上 18 下 12
            Text(
                h,
                Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = if (index == 0) 10.dp else 18.dp, bottom = 12.dp),
                color = Color(0xFF70451F).copy(alpha = 0.92f),
                fontSize = (m.verseFontSize + 1).sp,
                lineHeight = (m.verseLineHeight + 2).sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.3.sp,
                textAlign = TextAlign.Center,
            )
        }
        @Composable
        fun flow(verses: List<LoadedVerse>) =
            ChapterFlowParagraph(verses, m, theme, xrefVerses, activeVerse, activeVerseProgress, bookmarked, searchFocus,
                                 onTapVerseNumber, onDoubleTapVerse, onLongPressVerse, onVerseBounds,
                                 tapWholeVerse = tapWholeVerse,
                                 highlights = highlights, paintColor = paintColor, eraseMode = eraseMode, onPaint = onPaint,
                                 paintDispatch = paintDispatch, searchKeyword = searchKeyword, selected = selected)
        if (group.none { contrast[it.number] != null }) {
            flow(group)
        } else {
            // 古典旁注式双语排版（对齐 iOS NativeChapterText）：取消重复节号，左侧 2dp 暖琥珀竖线 + 12dp 缩进
            group.forEachIndexed { i, v ->
                if (i > 0) Spacer(Modifier.height(12.dp))
                flow(listOf(v))
                val line = contrast[v.number] ?: return@forEachIndexed
                val cfs = m.verseFontSize * 0.84f
                val barColor = theme.accentOt.toColor().copy(alpha = 0.55f)
                Text(
                    line,
                    Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp, start = 16.dp)
                        .drawBehind {
                            drawLine(
                                color = barColor,
                                start = Offset(-10.dp.toPx(), 4.dp.toPx()),
                                end = Offset(-10.dp.toPx(), this.size.height - 2.dp.toPx()),
                                strokeWidth = 2.dp.toPx(),
                            )
                        },
                    color = theme.muted.toColor(),
                    fontSize = cfs.sp,
                    fontWeight = FontWeight.Medium,
                    lineHeight = maxOf(m.verseLineHeight * 0.80f, cfs * 1.32f).sp,
                )
            }
        }
    }
}

/** 结尾：endNav（上 80 下 50）+ 收尾渐变（28 高，贴满屏宽）+ 段尾 30 */
/** 在线 / 下载型译本取数中或失败时的提示 */
@Composable
private fun ChapterStatus(loading: Boolean, downloading: Boolean, theme: Parchment, locale: AppLocale, onRetry: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(vertical = 40.dp, horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally,
           verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (loading) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                CircularProgressIndicator(color = theme.muted.toColor(), strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                Text(if (downloading) SiteCopy.t("native.translationDownloading", locale) else SiteCopy.t("native.chapterFetching", locale), color = theme.muted.toColor(), fontSize = 15.sp)
            }
        } else {
            Text(SiteCopy.t("native.translationOfflineHint", locale), color = theme.muted.toColor(), fontSize = 15.sp, textAlign = TextAlign.Center)
            Text(SiteCopy.t("pages.read.retry", locale), Modifier.clip(CircleShape).background(theme.surface.toColor()).border(1.dp, theme.border.toColor(), CircleShape)
                    .clickableNoRipple(onRetry).padding(horizontal = 18.dp, vertical = 9.dp),
                 color = theme.ink.toColor(), fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun EndingSection(
    bookName: String,
    neighbors: Pair<ChapterNeighbor?, ChapterNeighbor?>,
    theme: Parchment,
    onOpenCatalog: () -> Unit,
    onNavigate: (String, Int) -> Unit,
    locale: AppLocale = AppLocale.ZH_CN,
    /** 「读完这一章」的亮金进度（0…1）：章末这块也跟着亮，见 chapterDoneGlow 那段注释 */
    glow: Float = 0f,
) {
    val faint = theme.faint.toColor()
    Column(Modifier.fillMaxWidth().padding(bottom = 30.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(top = 80.dp, bottom = 50.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                neighbors.first?.let { p ->
                    Row(Modifier.clickableNoRipple { onNavigate(p.bookId, p.chapter) },
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        // RN：MaterialIcons chevron-left 16 + 13/500，颜色 breadcrumbColor = faint
                        MaterialIcon(MI.CHEVRON_LEFT, 16f, faint)
                        Text(ReadChrome.chapterLabel(p.chapter, locale), color = faint, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    }
                }
            }
            Text(
                bookName,
                Modifier.widthIn(max = 120.dp).padding(horizontal = 4.dp).clickableNoRipple(onOpenCatalog),
                color = androidx.compose.ui.graphics.lerp(
                    theme.ink.toColor(), androidx.compose.ui.graphics.Color(0xFFFFB101), glow),
                fontSize = 16.sp, fontWeight = FontWeight.SemiBold,
                textAlign = TextAlign.Center, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis,
            )
            Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
                neighbors.second?.let { n ->
                    Row(Modifier.clickableNoRipple { onNavigate(n.bookId, n.chapter) },
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(ReadChrome.chapterLabel(n.chapter, locale), color = faint, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        MaterialIcon(MI.CHEVRON_RIGHT, 16f, faint)
                    }
                }
            }
        }
        // scriptureClosingDivider：rgba(78,52,30) .22 → .14 → .07 → .03 → 0，宽 = 屏宽（越过 20 的内边距）
        Box(
            Modifier.fillMaxWidth().padding(bottom = 14.dp).height(34.dp)
                .layout { measurable, constraints ->
                    val extra = (40.dp).roundToPx()
                    val p = measurable.measure(constraints.copy(maxWidth = constraints.maxWidth + extra, minWidth = constraints.maxWidth + extra))
                    layout(constraints.maxWidth, p.height) { p.placeRelative(-extra / 2, 0) }
                },
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.fillMaxWidth().height(28.dp).background(Brush.verticalGradient(
                0f to Color(0x384E341E), 0.28f to Color(0x244E341E), 0.58f to Color(0x124E341E),
                0.82f to Color(0x084E341E), 1f to Color(0x004E341E),
            )))
        }
    }
}

/**
 * 阅读页顶部零遮挡极简栏（与 iOS ChapterView 对齐）：
 * 移除右侧竖排 5 颗白球遮挡正文，改为左上返回 + 串珠一键归位胶囊 + 中央「书名 章 · 译本 ▾」下拉菜单 + 右上「Aa」。
 */
@Composable
private fun TopChrome(
    theme: Parchment,
    locale: AppLocale,
    bookName: String,
    chapter: Int,
    translationLabel: String,
    bilingualLabel: String?,
    xrefReturnLabel: String?,
    onBack: () -> Unit,
    onReturnXrefOrigin: () -> Unit,
    onOpenChapterPicker: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenPanorama: () -> Unit,
    onOpenSearch: () -> Unit,
    onOpenFavorites: () -> Unit,
    onOpenTypography: () -> Unit,
) {
    var menuExpanded by remember { mutableStateOf(false) }
    val ink = theme.ink.toColor()
    val pillBg = theme.surface.toColor().copy(alpha = 0.90f)
    val pillBorder = theme.border.toColor()

    Row(
        Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 14.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        // 左：返回圆钮
        Box(
            Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(pillBg)
                .border(1.dp, pillBorder, CircleShape)
                .clickableNoRipple(onBack),
            contentAlignment = Alignment.Center,
        ) {
            MaterialIcon(MI.CHEVRON_LEFT, 22f, ink)
        }

        // 串珠跳转来源一键归位胶囊
        if (!xrefReturnLabel.isNullOrEmpty()) {
            Row(
                Modifier
                    .height(34.dp)
                    .clip(CircleShape)
                    .background(theme.accentOt.toColor().copy(alpha = 0.14f))
                    .border(1.dp, theme.accentOt.toColor().copy(alpha = 0.45f), CircleShape)
                    .clickableNoRipple(onReturnXrefOrigin)
                    .padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                MaterialIcon(MI.REPLAY, 14f, theme.accentOt.toColor())
                Text(
                    AppLocale.pick("回 $xrefReturnLabel", xrefReturnLabel, locale),
                    color = ink,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                )
            }
        }

        Spacer(Modifier.weight(1f))

        // 中央：「书卷 章 ▾」直达目录选书选章 + 「译本 ▾」直达译本对照
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(
                Modifier
                    .height(36.dp)
                    .clip(CircleShape)
                    .background(pillBg)
                    .border(1.dp, pillBorder, CircleShape)
                    .clickableNoRipple(onOpenChapterPicker)
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                MaterialIcon(MI.MENU_BOOK, 15f, theme.accentOt.toColor())
                Text(
                    "$bookName $chapter",
                    color = ink,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                MaterialIcon(MI.EXPAND_MORE, 15f, theme.accentOt.toColor())
            }

            val verSummary = if (bilingualLabel != null) {
                AppLocale.pick("双语", "2x", locale)
            } else {
                translationLabel.substringBefore("（").substringBefore("(").trim()
            }
            if (verSummary.isNotEmpty()) {
                Row(
                    Modifier
                        .height(36.dp)
                        .clip(CircleShape)
                        .background(pillBg)
                        .border(1.dp, pillBorder, CircleShape)
                        .clickableNoRipple(onOpenSettings)
                        .padding(horizontal = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        verSummary,
                        color = if (bilingualLabel != null) theme.accentOt.toColor() else theme.muted.toColor(),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                    )
                    MaterialIcon(MI.EXPAND_MORE, 14f, theme.muted.toColor())
                }
            }
        }

        Spacer(Modifier.weight(1f))

        // 右：收藏笔记 + 「Aa」排版与对照抽屉按钮
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(pillBg)
                    .border(1.dp, pillBorder, CircleShape)
                    .clickableNoRipple(onOpenFavorites),
                contentAlignment = Alignment.Center,
            ) {
                MaterialIcon(MI.BOOKMARK_BORDER, 18f, ink)
            }
            Box(
                Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(pillBg)
                    .border(1.dp, pillBorder, CircleShape)
                    .clickableNoRipple(onOpenTypography),
                contentAlignment = Alignment.Center,
            ) {
                Text("Aa", color = ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

/** 上一章 / 下一章（可跨卷）。对应 RN `read-chapter-neighbors.ts`：卷首的上一章是前一卷末章，卷末的下一章是后一卷首章。 */
data class ChapterNeighbor(val bookId: String, val chapter: Int) {
    companion object {
        fun resolve(bookId: String, chapter: Int): Pair<ChapterNeighbor?, ChapterNeighbor?> {
            val all = BibleCatalog.all
            val i = all.indexOfFirst { it.id == bookId.uppercase() }
            if (i < 0) return null to null
            val book = all[i]
            if (chapter < 1 || chapter > book.chapterCount) return null to null
            val prev = when {
                chapter > 1 -> ChapterNeighbor(book.id, chapter - 1)
                i > 0 -> ChapterNeighbor(all[i - 1].id, all[i - 1].chapterCount)
                else -> null
            }
            val next = when {
                chapter < book.chapterCount -> ChapterNeighbor(book.id, chapter + 1)
                i + 1 < all.size -> ChapterNeighbor(all[i + 1].id, 1)
                else -> null
            }
            return prev to next
        }
    }
}
