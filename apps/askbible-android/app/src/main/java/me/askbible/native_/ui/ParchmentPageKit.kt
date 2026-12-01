package me.askbible.native_.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.askbible.native_.data.Brand
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.ShellMetrics

/**
 * AskBible.me 全站唯一羊皮卷页面骨架与原子组件真源（Android）：
 * - 除首页（全屏场景图）外，所有业务页面统一复用本骨架、页头、卡片、胶囊按钮与输入规范；
 * - 输入框一律采用 `heightIn(min = 48.dp)` + 显式中文舒适行高 + `includeFontPadding = false`，
 *   支持系统/应用大字号无损撑高，杜绝固定死高度导致的文字挤压或截断。
 */
object ParchmentMetrics {
    val HorizontalPadding = 20.dp
    val TopPadding = 16.dp
    val CardRadius = 16.dp
    val SubCardRadius = 12.dp
    val InputRadius = 12.dp
    val InputMinHeight = 48.dp
    val PillRadius = 999.dp
}

/** 统一输入框文字排版样式：关闭 Android 额外字体上下留白，锁死舒适行高，兼容 1.0x–1.6x 字号缩放。 */
fun parchmentInputTextStyle(
    color: Color,
    fontSize: TextUnit = 16.sp,
    lineHeight: TextUnit = 23.sp,
    fontWeight: FontWeight = FontWeight.Normal,
): TextStyle = TextStyle(
    color = color,
    fontSize = fontSize,
    lineHeight = lineHeight,
    fontWeight = fontWeight,
    platformStyle = PlatformTextStyle(includeFontPadding = false),
)

/** 唯一非首页页面壳：锁死纹理羊皮卷底 + 安全区 + 底栏渐隐避让 + 软键盘平滑避让。 */
@Composable
fun ParchmentScreenScaffold(
    theme: Parchment = LocalParchment.current,
    extraBottomPadding: Dp = 0.dp,
    listState: LazyListState = rememberLazyListState(),
    content: LazyListScope.() -> Unit,
) {
    val insets = WindowInsets.systemBars.asPaddingValues()
    val bottom = shellTabBarBottomInset() +
        (ShellMetrics.tabRowHeight + ShellMetrics.tabBarDockGap + 40f).dp +
        extraBottomPadding

    Box(Modifier.fillMaxSize()) {
        ParchmentBackground(theme = theme)
        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .imePadding()
                .parchmentFade(ParchmentFadePreset.TABBAR),
            contentPadding = PaddingValues(
                start = ParchmentMetrics.HorizontalPadding,
                end = ParchmentMetrics.HorizontalPadding,
                top = ParchmentMetrics.TopPadding + insets.calculateTopPadding(),
                bottom = bottom,
            ),
            content = content,
        )
    }
}

/** 唯一页面大标题行（28.sp Bold + 13.5.sp 副标题 + 可选右侧胶囊动作，与「今日同行」完全一致）。 */
@Composable
fun ParchmentPageHeader(
    title: String,
    subtitle: String? = null,
    theme: Parchment = LocalParchment.current,
    trailing: (@Composable () -> Unit)? = null,
) {
    val ink = theme.ink.toColor()
    val muted = theme.muted.toColor()
    Row(
        Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                title,
                color = ink,
                fontSize = 28.sp,
                lineHeight = 34.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    subtitle,
                    color = muted,
                    fontSize = 13.5.sp,
                    lineHeight = 19.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(top = 3.dp),
                )
            }
        }
        if (trailing != null) {
            trailing()
        }
    }
}

/** 唯一分组抬头（18.sp Bold + 可选右侧辅助信息或主按钮）。 */
@Composable
fun ParchmentSectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    theme: Parchment = LocalParchment.current,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            title,
            color = theme.ink.toColor(),
            fontSize = 18.sp,
            lineHeight = 24.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.weight(1f),
        )
        if (trailing != null) {
            trailing()
        }
    }
}

/** 唯一胶囊按钮（纸面边框 / 琥珀主色两种唯一语义，保证 >=36dp 易点高度）。 */
@Composable
fun ParchmentPillButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    primary: Boolean = false,
    active: Boolean = false,
    theme: Parchment = LocalParchment.current,
    leading: (@Composable RowScope.() -> Unit)? = null,
) {
    val accent = theme.accentOt.toColor()
    val bg = when {
        primary -> accent
        active -> accent.copy(alpha = if (theme.isDark) 0.22f else 0.14f)
        else -> theme.surface.toColor()
    }
    val fg = when {
        primary -> Color(0xFFFFFBF4)
        active -> if (theme.isDark) Brand.logoTextAccent.toColor() else accent
        else -> theme.ink.toColor()
    }
    val borderColor = if (active) accent.copy(alpha = 0.55f) else theme.borderStrong.toColor()
    val base = modifier
        .heightIn(min = 36.dp)
        .clip(RoundedCornerShape(ParchmentMetrics.PillRadius))
        .background(bg)
        .let {
            if (primary) it else it.border(1.dp, borderColor, RoundedCornerShape(ParchmentMetrics.PillRadius))
        }
        .clickableNoRipple(onClick)
        .padding(horizontal = if (primary) 14.dp else 13.dp, vertical = 7.dp)

    Row(
        modifier = base,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        if (leading != null) leading()
        Text(
            label,
            color = fg,
            fontSize = 13.sp,
            lineHeight = 18.sp,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

/** 唯一羊皮纸内容卡片容器（锁死 16.dp 圆角、纸面透明度与高亮边框）。 */
@Composable
fun ParchmentCard(
    modifier: Modifier = Modifier,
    active: Boolean = false,
    theme: Parchment = LocalParchment.current,
    contentPadding: PaddingValues = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val surface = theme.surface.toColor()
    val accent = theme.accentOt.toColor()
    val shape = RoundedCornerShape(ParchmentMetrics.CardRadius)
    val base = modifier
        .fillMaxWidth()
        .clip(shape)
        .background(if (active) surface else surface.copy(alpha = 0.68f))
        .border(
            if (active) 1.dp else 0.75.dp,
            if (active) accent.copy(alpha = 0.55f) else theme.border.toColor(),
            shape,
        )
        .let { if (onClick != null) it.clickableNoRipple(onClick) else it }
        .padding(contentPadding)

    Column(modifier = base, content = content)
}

/** 唯一羊皮纸检索输入框（最小高度 48dp + 23sp 舒适行高 + 大字号自适应撑高 + 圆钮清除）。 */
@Composable
fun ParchmentSearchBar(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    clearLabel: String,
    modifier: Modifier = Modifier,
    focusRequester: FocusRequester? = null,
    onSearch: (() -> Unit)? = null,
    theme: Parchment = LocalParchment.current,
) {
    val ink = theme.ink.toColor()
    val muted = theme.muted.toColor()
    val faint = theme.faint.toColor()
    val accent = theme.accentOt.toColor()
    val shape = RoundedCornerShape(ParchmentMetrics.InputRadius)

    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = ParchmentMetrics.InputMinHeight)
            .clip(shape)
            .background(theme.surface.toColor())
            .border(1.dp, theme.borderStrong.toColor(), shape)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        MaterialIcon(MI.SEARCH, 19f, muted)
        Box(
            modifier = Modifier.weight(1f),
            contentAlignment = Alignment.CenterStart,
        ) {
            if (value.isEmpty()) {
                Text(
                    placeholder,
                    style = parchmentInputTextStyle(
                        color = faint,
                        fontSize = 15.sp,
                        lineHeight = 22.sp,
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                textStyle = parchmentInputTextStyle(
                    color = ink,
                    fontSize = 16.sp,
                    lineHeight = 23.sp,
                ),
                cursorBrush = SolidColor(accent),
                keyboardOptions = KeyboardOptions(
                    imeAction = ImeAction.Search,
                    autoCorrect = false,
                ),
                keyboardActions = KeyboardActions(
                    onSearch = { onSearch?.invoke() },
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .let { if (focusRequester != null) it.focusRequester(focusRequester) else it },
            )
        }
        if (value.isNotEmpty()) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .semantics { contentDescription = clearLabel }
                    .clickableNoRipple { onValueChange("") },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .background(faint.copy(alpha = 0.24f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    MaterialIcon(MI.CLOSE, 13f, theme.surfaceSolid.toColor())
                }
            }
        }
    }
}
