package me.askbible.native_.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.BibleBookIntroductions
import me.askbible.native_.data.BibleCatalog
import me.askbible.native_.data.BiblePanorama
import me.askbible.native_.data.BookRef
import me.askbible.native_.data.PanoramaReadingGuide
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.name

/**
 * 救赎全景（100% 原生 Jetpack Compose 羊皮卷版面，彻底移除旧 WebView 网页胶囊）：
 * - 顶栏「救赎全景」+ 右上「书卷速查」胶囊：点击「书卷速查」直接在同一原生页面展开 66 卷总览并聚焦 48dp 原生检索框，
 *   输入法弹起时零挤压、零跳页；
 * - 置顶「你正在这一幕」续读定位卡 + 六幕救赎故事线描插图、导读提示、关键经文关联与书卷选章网格。
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BiblePanoramaScreen(
    locale: AppLocale,
    currentBook: String?,
    currentChapter: Int,
    locateRequest: Int,
    onReturnReading: () -> Unit,
    onRead: (String, Int) -> Unit,
    musicPlaying: Boolean = false,
    onToggleMusic: () -> Unit = {},
    theme: Parchment = LocalParchment.current,
) {
    val ink = theme.ink.toColor()
    val muted = theme.muted.toColor()
    val faint = theme.faint.toColor()
    val accent = theme.accentOt.toColor()
    val surface = theme.surface.toColor()
    val border = theme.border.toColor()

    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val searchFocusRequester = remember { FocusRequester() }
    val listState = rememberLazyListState()

    val resolvedChapter = maxOf(1, currentChapter)
    val currentLocation = remember(currentBook, resolvedChapter) {
        currentBook?.let { BiblePanorama.location(it, resolvedChapter) }
    }
    val currentBookObj = remember(currentBook) { currentBook?.let { BibleCatalog.book(it) } }

    var expandedActIndex by remember { mutableIntStateOf(currentLocation?.first ?: 0) }
    var expandedSpanKey by remember { mutableStateOf<String?>(null) }
    var finderMode by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }

    LaunchedEffect(locateRequest, currentLocation) {
        val targetAct = currentLocation?.first ?: return@LaunchedEffect
        expandedActIndex = targetAct
        if (locateRequest > 0) {
            finderMode = false
            query = ""
            listState.animateScrollToItem((targetAct + 3).coerceAtLeast(0))
        }
    }

    val allBooks = remember { BibleCatalog.groups.flatMap { it.books } }
    val trimmedQuery = query.trim()
    val showingFinder = finderMode || trimmedQuery.isNotEmpty()
    val matchedBooks = remember(trimmedQuery, locale) {
        if (trimmedQuery.isEmpty()) allBooks
        else {
            val q = trimmedQuery.lowercase()
            allBooks.filter { b ->
                val introObj = BibleBookIntroductions.get(b.id)
                val introZh = locale.zh(introObj.zh).lowercase()
                val introEn = introObj.en.lowercase()
                b.name(locale).lowercase().contains(q) ||
                    b.name(AppLocale.ZH_CN).lowercase().contains(q) ||
                    b.name(AppLocale.ZH_TW).lowercase().contains(q) ||
                    b.name(AppLocale.EN).lowercase().contains(q) ||
                    b.id.lowercase().contains(q) ||
                    introZh.contains(q) ||
                    introEn.contains(q)
            }
        }
    }

    val heroActIdx = currentLocation?.first ?: 0
    val heroAct = BiblePanorama.acts.getOrElse(heroActIdx) { BiblePanorama.acts.first() }
    val heroSection = currentLocation?.second ?: heroAct.sections.first()

    ParchmentScreenScaffold(theme = theme, listState = listState) {
        item(key = "header") {
            ParchmentPageHeader(
                title = AppLocale.pick("救赎全景", "Redemption Story", locale),
                subtitle = AppLocale.pick(
                    "在完整的救赎故事中，读懂每一卷书在写什么",
                    "Understand every book of Scripture within one redemptive story",
                    locale,
                ),
                theme = theme,
                trailing = {
                    ParchmentPillButton(
                        label = if (showingFinder) {
                            AppLocale.pick("返回六幕", "Six Acts", locale)
                        } else {
                            AppLocale.pick("书卷速查", "66 Books", locale)
                        },
                        active = showingFinder,
                        theme = theme,
                        leading = {
                            MaterialIcon(
                                if (showingFinder) MI.CLOSE else MI.SEARCH,
                                15f,
                                if (showingFinder) {
                                    if (theme.isDark) me.askbible.native_.data.Brand.logoTextAccent.toColor() else accent
                                } else accent,
                            )
                        },
                        onClick = {
                            if (showingFinder) {
                                finderMode = false
                                query = ""
                                focusManager.clearFocus()
                            } else {
                                finderMode = true
                                scope.launch {
                                    listState.animateScrollToItem(0)
                                    delay(80)
                                    runCatching { searchFocusRequester.requestFocus() }
                                }
                            }
                        },
                    )
                },
            )
            Spacer(Modifier.height(14.dp))
        }

        item(key = "search_bar") {
            ParchmentSearchBar(
                value = query,
                onValueChange = { next ->
                    query = next
                    if (next.isNotEmpty()) finderMode = true
                },
                placeholder = AppLocale.pick(
                    "搜 66 卷书名或主题关键词…",
                    "Search book name or theme…",
                    locale,
                ),
                clearLabel = AppLocale.pick("清除搜索", "Clear search", locale),
                focusRequester = searchFocusRequester,
                onSearch = {
                    matchedBooks.firstOrNull()?.let { first ->
                        focusManager.clearFocus()
                        onRead(first.id, if (first.id == currentBook) resolvedChapter else 1)
                    }
                },
                theme = theme,
            )
            Spacer(Modifier.height(16.dp))
        }

        if (showingFinder) {
            item(key = "finder_header") {
                ParchmentSectionHeader(
                    title = if (trimmedQuery.isEmpty()) {
                        AppLocale.pick("66 卷书都在写什么", "66 Books Overview", locale)
                    } else {
                        AppLocale.pick("匹配书卷", "Matching Books", locale)
                    },
                    modifier = Modifier.padding(bottom = 10.dp),
                    theme = theme,
                    trailing = {
                        Text(
                            if (locale.isZh) "共 ${matchedBooks.size} 卷" else "${matchedBooks.size} books",
                            color = muted,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    },
                )
            }

            if (matchedBooks.isEmpty()) {
                item(key = "finder_empty") {
                    ParchmentCard(theme = theme) {
                        Text(
                            AppLocale.pick(
                                "未找到匹配的书卷，请换个书名、简称或主题词试试。",
                                "No matching books found. Try another book name or keyword.",
                                locale,
                            ),
                            color = muted,
                            fontSize = 14.5.sp,
                            lineHeight = 22.sp,
                            modifier = Modifier.padding(vertical = 8.dp),
                        )
                    }
                }
            } else {
                itemsIndexed(matchedBooks, key = { _, b -> "finder_${b.id}" }) { _, book ->
                    PanoramaFinderBookCard(
                        book = book,
                        locale = locale,
                        isCurrent = book.id == currentBook,
                        currentChapter = if (book.id == currentBook) resolvedChapter else 1,
                        expanded = expandedSpanKey == "finder:${book.id}",
                        onToggleChapters = {
                            val key = "finder:${book.id}"
                            expandedSpanKey = if (expandedSpanKey == key) null else key
                        },
                        onOpenChapter = { ch ->
                            focusManager.clearFocus()
                            onRead(book.id, ch)
                        },
                        theme = theme,
                    )
                    Spacer(Modifier.height(10.dp))
                }
            }
        } else {
            item(key = "hero_card") {
                ParchmentCard(
                    active = true,
                    theme = theme,
                    contentPadding = PaddingValues(16.dp),
                ) {
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Box(
                                Modifier
                                    .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                                    .background(accent)
                                    .padding(horizontal = 10.dp, vertical = 4.dp),
                            ) {
                                Text(
                                    if (currentBookObj != null) {
                                        AppLocale.pick(
                                            "你正在这一幕 · 第 ${heroActIdx + 1} 幕",
                                            "You are here · Act ${heroActIdx + 1}",
                                            locale,
                                        )
                                    } else {
                                        AppLocale.pick(
                                            "救赎历史起点 · 第 1 幕",
                                            "Where the story begins · Act 1",
                                            locale,
                                        )
                                    },
                                    color = Color(0xFFFFFBF4),
                                    fontSize = 11.5.sp,
                                    lineHeight = 16.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                            Text(
                                "${if (locale.isZh) locale.zh(heroAct.zh) else heroAct.en} · ${if (locale.isZh) locale.zh(heroSection.zh) else heroSection.en}",
                                color = ink,
                                fontSize = 19.sp,
                                lineHeight = 26.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(top = 9.dp),
                            )
                            Text(
                                if (locale.isZh) locale.zh(heroSection.summaryZh) else heroSection.summaryEn,
                                color = muted,
                                fontSize = 13.5.sp,
                                lineHeight = 20.sp,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.padding(top = 4.dp),
                            )
                        }
                        PanoramaSketch(
                            stage = heroActIdx,
                            modifier = Modifier.size(width = 62.dp, height = 58.dp),
                            ink = accent,
                        )
                    }

                    Spacer(Modifier.height(14.dp))
                    Row(
                        Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Row(
                            Modifier
                                .weight(1f)
                                .heightIn(min = 44.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(accent)
                                .clickableNoRipple {
                                    if (currentBookObj != null) {
                                        onReturnReading()
                                    } else {
                                        onRead("GEN", 1)
                                    }
                                }
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                if (currentBookObj != null) {
                                    AppLocale.pick(
                                        "接着阅读 · ${currentBookObj.name(locale)} 第 $resolvedChapter 章",
                                        "Continue · ${currentBookObj.name(locale)} $resolvedChapter",
                                        locale,
                                    )
                                } else {
                                    AppLocale.pick(
                                        "从起初进入 · 创世记 第 1 章",
                                        "Begin from Genesis 1",
                                        locale,
                                    )
                                },
                                color = Color(0xFFFFFBF4),
                                fontSize = 14.5.sp,
                                lineHeight = 20.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            MaterialIcon(MI.CHEVRON_RIGHT, 18f, Color(0xFFFFFBF4))
                        }

                        if (currentBookObj != null) {
                            ParchmentPillButton(
                                label = AppLocale.pick("定位本幕", "Locate", locale),
                                theme = theme,
                                onClick = {
                                    expandedActIndex = heroActIdx
                                    scope.launch {
                                        listState.animateScrollToItem((heroActIdx + 4).coerceAtLeast(0))
                                    }
                                },
                            )
                        }
                    }
                }
                Spacer(Modifier.height(18.dp))
            }

            item(key = "acts_heading") {
                ParchmentSectionHeader(
                    title = AppLocale.pick("六幕救赎脉络", "Six Acts of Scripture", locale),
                    modifier = Modifier.padding(bottom = 10.dp),
                    theme = theme,
                    trailing = {
                        Text(
                            AppLocale.pick("点选书卷进入阅读", "Tap a book to read", locale),
                            color = muted,
                            fontSize = 12.5.sp,
                        )
                    },
                )
            }

            itemsIndexed(BiblePanorama.acts, key = { idx, act -> "act_${idx}_${act.en}" }) { index, act ->
                val isExpanded = expandedActIndex == index
                val isCurrentAct = currentLocation?.first == index
                val actTitle = if (locale.isZh) locale.zh(act.zh) else act.en
                val actSubtitle = if (locale.isZh) locale.zh(act.subtitleZh) else act.subtitleEn
                val bookCount = remember(act) { act.sections.flatMap { it.spans }.map { it.bookId }.distinct().size }

                ParchmentCard(active = isExpanded || isCurrentAct, theme = theme) {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clickableNoRipple { expandedActIndex = if (isExpanded) -1 else index },
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            Modifier
                                .size(28.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(
                                    if (isExpanded || isCurrentAct) accent
                                    else accent.copy(alpha = 0.14f),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                "${index + 1}",
                                color = if (isExpanded || isCurrentAct) Color(0xFFFFFBF4) else accent,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        PanoramaSketch(
                            stage = index,
                            modifier = Modifier.size(width = 38.dp, height = 38.dp),
                            ink = accent,
                        )
                        Column(Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Text(
                                    actTitle,
                                    color = ink,
                                    fontSize = 17.sp,
                                    lineHeight = 23.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                if (isCurrentAct && !isExpanded) {
                                    Text(
                                        AppLocale.pick("当前所在", "Here", locale),
                                        color = accent,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                                            .background(accent.copy(alpha = 0.14f))
                                            .padding(horizontal = 7.dp, vertical = 2.dp),
                                    )
                                }
                            }
                            Text(
                                "$actSubtitle · ${if (locale.isZh) "$bookCount 卷" else "$bookCount books"}",
                                color = muted,
                                fontSize = 13.sp,
                                lineHeight = 18.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.padding(top = 2.dp),
                            )
                        }
                        MaterialIcon(
                            if (isExpanded) MI.EXPAND_LESS else MI.EXPAND_MORE,
                            20f,
                            if (isExpanded) accent else muted,
                        )
                    }

                    AnimatedVisibility(visible = isExpanded) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(top = 14.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            act.sections.forEach { section ->
                                val isCurrentSection = currentLocation?.second?.id == section.id
                                val secTitle = if (locale.isZh) locale.zh(section.zh) else section.en
                                val secSummary = if (locale.isZh) locale.zh(section.summaryZh) else section.summaryEn
                                val guideNote = PanoramaReadingGuide.notes[section.id]

                                Column(
                                    Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(ParchmentMetrics.SubCardRadius))
                                        .background(theme.canvas.toColor().copy(alpha = if (theme.isDark) 0.42f else 0.52f))
                                        .border(
                                            0.75.dp,
                                            if (isCurrentSection) accent.copy(alpha = 0.55f) else border.copy(alpha = 0.75f),
                                            RoundedCornerShape(ParchmentMetrics.SubCardRadius),
                                        )
                                        .padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        secTitle,
                                        color = if (isCurrentSection) accent else ink,
                                        fontSize = 15.sp,
                                        lineHeight = 21.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        secSummary,
                                        color = muted,
                                        fontSize = 13.5.sp,
                                        lineHeight = 20.sp,
                                    )

                                    if (guideNote != null) {
                                        Column(
                                            Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(accent.copy(alpha = if (theme.isDark) 0.12f else 0.09f))
                                                .border(0.6.dp, border, RoundedCornerShape(10.dp))
                                                .padding(10.dp),
                                            verticalArrangement = Arrangement.spacedBy(7.dp),
                                        ) {
                                            Text(
                                                if (locale.isZh) locale.zh(guideNote.zh) else guideNote.en,
                                                color = theme.inkSoft.toColor(),
                                                fontSize = 13.sp,
                                                lineHeight = 19.5.sp,
                                            )
                                            guideNote.links.forEach { lk ->
                                                val linkBook = BibleCatalog.book(lk.bookId)
                                                val refLabel = "${linkBook?.name(locale) ?: lk.bookId} ${lk.chapter}" +
                                                    if (lk.verses.isNotEmpty()) ":${lk.verses}" else ""
                                                Row(
                                                    Modifier
                                                        .fillMaxWidth()
                                                        .clip(RoundedCornerShape(9.dp))
                                                        .background(surface)
                                                        .border(0.6.dp, border, RoundedCornerShape(9.dp))
                                                        .clickableNoRipple { onRead(lk.bookId, lk.chapter) }
                                                        .padding(horizontal = 10.dp, vertical = 8.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                ) {
                                                    Box(
                                                        Modifier
                                                            .width(3.dp)
                                                            .height(24.dp)
                                                            .clip(RoundedCornerShape(999.dp))
                                                            .background(accent),
                                                    )
                                                    Column(Modifier.weight(1f)) {
                                                        Text(
                                                            "${if (locale.isZh) locale.zh(lk.kindZh) else lk.kindEn} · $refLabel",
                                                            color = ink,
                                                            fontSize = 13.sp,
                                                            lineHeight = 18.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                        )
                                                        Text(
                                                            if (locale.isZh) locale.zh(lk.reasonZh) else lk.reasonEn,
                                                            color = muted,
                                                            fontSize = 12.sp,
                                                            lineHeight = 17.sp,
                                                            modifier = Modifier.padding(top = 2.dp),
                                                        )
                                                    }
                                                    MaterialIcon(MI.CHEVRON_RIGHT, 16f, accent)
                                                }
                                            }
                                        }
                                    }

                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        section.spans.forEach { span ->
                                            val b = BibleCatalog.book(span.bookId) ?: return@forEach
                                            val spanKey = "${section.id}:${b.id}:${span.first}-${span.last}"
                                            val spanOpen = expandedSpanKey == spanKey
                                            val isHere = b.id == currentBook && resolvedChapter in span.first..span.last
                                            val intro = BibleBookIntroductions.get(b.id)
                                            val rangeLabel = when {
                                                span.first == 1 && span.last == b.chapterCount ->
                                                    if (locale.isZh) "共 ${b.chapterCount} 章" else "${b.chapterCount} chs"
                                                span.first == span.last ->
                                                    if (locale.isZh) "第 ${span.first} 章" else "Ch. ${span.first}"
                                                else ->
                                                    if (locale.isZh) "第 ${span.first}–${span.last} 章" else "Ch. ${span.first}–${span.last}"
                                            }

                                            Column(
                                                Modifier
                                                    .fillMaxWidth()
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(
                                                        if (isHere) accent.copy(alpha = if (theme.isDark) 0.16f else 0.11f)
                                                        else surface,
                                                    )
                                                    .border(
                                                        if (isHere) 1.dp else 0.75.dp,
                                                        if (isHere) accent else border,
                                                        RoundedCornerShape(12.dp),
                                                    )
                                                    .padding(12.dp),
                                            ) {
                                                Row(
                                                    Modifier
                                                        .fillMaxWidth()
                                                        .clickableNoRipple {
                                                            onRead(b.id, if (isHere) resolvedChapter else span.first)
                                                        },
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                ) {
                                                    Row(
                                                        Modifier.weight(1f),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    ) {
                                                        Text(
                                                            b.name(locale),
                                                            color = ink,
                                                            fontSize = 15.5.sp,
                                                            lineHeight = 22.sp,
                                                            fontWeight = FontWeight.Bold,
                                                        )
                                                        Text(
                                                            rangeLabel,
                                                            color = accent,
                                                            fontSize = 11.5.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                            modifier = Modifier
                                                                .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                                                                .background(accent.copy(alpha = 0.13f))
                                                                .padding(horizontal = 7.dp, vertical = 2.dp),
                                                        )
                                                        if (isHere) {
                                                            Text(
                                                                AppLocale.pick("在读", "Reading", locale),
                                                                color = Color(0xFFFFFBF4),
                                                                fontSize = 11.sp,
                                                                fontWeight = FontWeight.Bold,
                                                                modifier = Modifier
                                                                    .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                                                                    .background(accent)
                                                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                                                            )
                                                        }
                                                    }

                                                    Row(
                                                        Modifier
                                                            .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                                                            .background(accent.copy(alpha = 0.10f))
                                                            .clickableNoRipple {
                                                                expandedSpanKey = if (spanOpen) null else spanKey
                                                            }
                                                            .padding(horizontal = 9.dp, vertical = 4.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                                                    ) {
                                                        Text(
                                                            if (spanOpen) AppLocale.pick("收起", "Hide", locale)
                                                            else AppLocale.pick("选章", "Chapters", locale),
                                                            color = accent,
                                                            fontSize = 12.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                        )
                                                        MaterialIcon(
                                                            if (spanOpen) MI.EXPAND_LESS else MI.EXPAND_MORE,
                                                            15f,
                                                            accent,
                                                        )
                                                    }
                                                }

                                                Text(
                                                    intro.text(locale),
                                                    color = theme.inkSoft.toColor(),
                                                    fontSize = 13.5.sp,
                                                    lineHeight = 20.sp,
                                                    modifier = Modifier
                                                        .padding(top = 6.dp)
                                                        .clickableNoRipple {
                                                            onRead(b.id, if (isHere) resolvedChapter else span.first)
                                                        },
                                                )

                                                AnimatedVisibility(visible = spanOpen) {
                                                    Column(Modifier.fillMaxWidth().padding(top = 10.dp)) {
                                                        if (intro.references.isNotEmpty()) {
                                                            Text(
                                                                AppLocale.pick(
                                                                    "核心经文线索：${intro.references}",
                                                                    "Key passages: ${intro.references}",
                                                                    locale,
                                                                ),
                                                                color = muted,
                                                                fontSize = 12.sp,
                                                                lineHeight = 17.sp,
                                                                modifier = Modifier.padding(bottom = 8.dp),
                                                            )
                                                        }
                                                        FlowRow(
                                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                            verticalArrangement = Arrangement.spacedBy(6.dp),
                                                        ) {
                                                            for (ch in span.first..span.last) {
                                                                val isCurrentCh = isHere && resolvedChapter == ch
                                                                Box(
                                                                    Modifier
                                                                        .width(44.dp)
                                                                        .height(38.dp)
                                                                        .clip(RoundedCornerShape(9.dp))
                                                                        .background(
                                                                            if (isCurrentCh) accent
                                                                            else theme.chapterCellPressed.toColor(),
                                                                        )
                                                                        .border(
                                                                            if (isCurrentCh) 1.2.dp else 0.6.dp,
                                                                            if (isCurrentCh) accent else theme.chapterCellBorder.toColor(),
                                                                            RoundedCornerShape(9.dp),
                                                                        )
                                                                        .clickableNoRipple { onRead(b.id, ch) },
                                                                    contentAlignment = Alignment.Center,
                                                                ) {
                                                                    Text(
                                                                        "$ch",
                                                                        color = if (isCurrentCh) Color(0xFFFFFBF4) else ink,
                                                                        fontSize = 14.sp,
                                                                        fontWeight = if (isCurrentCh) FontWeight.Bold else FontWeight.SemiBold,
                                                                    )
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
            }

            item(key = "footer_note") {
                Text(
                    AppLocale.pick(
                        "六幕为灵修导览脉络，帮助你在救赎历史中读懂每一卷书在写什么。",
                        "The six acts serve as a devotional story guide introducing what every book of Scripture is about.",
                        locale,
                    ),
                    color = faint,
                    fontSize = 12.5.sp,
                    lineHeight = 19.sp,
                    modifier = Modifier.padding(top = 8.dp, start = 2.dp, end = 2.dp),
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PanoramaFinderBookCard(
    book: BookRef,
    locale: AppLocale,
    isCurrent: Boolean,
    currentChapter: Int,
    expanded: Boolean,
    onToggleChapters: () -> Unit,
    onOpenChapter: (Int) -> Unit,
    theme: Parchment,
) {
    val ink = theme.ink.toColor()
    val muted = theme.muted.toColor()
    val faint = theme.faint.toColor()
    val accent = theme.accentOt.toColor()
    val intro = remember(book.id, locale) { BibleBookIntroductions.get(book.id) }

    ParchmentCard(
        active = isCurrent,
        theme = theme,
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .clickableNoRipple { onOpenChapter(currentChapter) },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                book.displayNumber,
                Modifier.width(26.dp),
                color = if (isCurrent) accent else faint,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.Bold,
            )
            Column(Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        book.name(locale),
                        color = ink,
                        fontSize = 16.sp,
                        lineHeight = 22.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        if (locale.isZh) "${book.chapterCount} 章" else "${book.chapterCount} chs",
                        color = muted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
                Text(
                    intro.text(locale),
                    color = muted,
                    fontSize = 13.5.sp,
                    lineHeight = 20.sp,
                    modifier = Modifier.padding(top = 3.dp),
                )
            }
            Row(
                Modifier
                    .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
                    .background(accent.copy(alpha = 0.12f))
                    .clickableNoRipple(onToggleChapters)
                    .padding(horizontal = 10.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(
                    if (expanded) AppLocale.pick("收起", "Hide", locale)
                    else AppLocale.pick("选章", "Chs", locale),
                    color = accent,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                MaterialIcon(if (expanded) MI.EXPAND_LESS else MI.EXPAND_MORE, 15f, accent)
            }
        }

        AnimatedVisibility(visible = expanded) {
            FlowRow(
                modifier = Modifier.fillMaxWidth().padding(top = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                for (ch in 1..book.chapterCount) {
                    val activeCh = isCurrent && currentChapter == ch
                    Box(
                        Modifier
                            .width(44.dp)
                            .height(38.dp)
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (activeCh) accent else theme.chapterCellPressed.toColor())
                            .border(
                                if (activeCh) 1.2.dp else 0.6.dp,
                                if (activeCh) accent else theme.chapterCellBorder.toColor(),
                                RoundedCornerShape(9.dp),
                            )
                            .clickableNoRipple { onOpenChapter(ch) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            "$ch",
                            color = if (activeCh) Color(0xFFFFFBF4) else ink,
                            fontSize = 14.sp,
                            fontWeight = if (activeCh) FontWeight.Bold else FontWeight.SemiBold,
                        )
                    }
                }
            }
        }
    }
}
