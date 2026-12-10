package me.askbible.native_.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.AppPackManifestRules
import me.askbible.native_.data.Brand
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.ShellMetrics

enum class ShellTab { HOME, MAP, MUSIC, PLAN, READ, EXPLORE }

@Composable
fun shellTabBarBottomInset(): Dp {
    val nav = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    return maxOf(nav, ShellMetrics.tabBarMinBottomInset.dp)
}

private fun defaultSlotGlyph(id: String): String = when (id) {
    "home" -> MI.HOME
    "panorama" -> MI.MAP
    "plan" -> MI.TODAY
    "read" -> MI.MENU_BOOK
    else -> MI.EXPLORE
}

private fun defaultSlotLabel(id: String, locale: AppLocale): String = when (id) {
    "home" -> AppLocale.pick("首页", "Home", locale)
    "panorama" -> AppLocale.pick("地图", "Atlas", locale)
    "plan" -> AppLocale.pick("今日", "Today", locale)
    "read" -> AppLocale.pick("圣经", "Bible", locale)
    else -> AppLocale.pick("探索", "Explore", locale)
}

/**
 * 中性 1–7 栏羊皮纸胶囊底栏（与 iOS ShellTabBar 对齐，由 `ShellTabsConfig.slots` 属性驱动，不写死业务语义）。
 */
@Composable
fun ShellTabBar(
    slots: List<AppPackManifestRules.ShellSlotSpec>,
    selectedSlotId: String,
    locale: AppLocale = AppLocale.current,
    onSelectSlot: (AppPackManifestRules.ShellSlotSpec) -> Unit,
    modifier: Modifier = Modifier,
    parchmentScrim: Boolean = false,
    cosmicDark: Boolean = false,
    tabsConfig: AppPackManifestRules.ShellTabsConfig = AppPackManifestRules.ShellTabsConfig.EMPTY,
) {
    val theme = LocalParchment.current
    val dark = theme == Parchment.dark || cosmicDark
    val pillBg = when {
        cosmicDark -> Color(0xF014110E)
        dark -> Color(0xFF262019)
        else -> Color(0xFFEADEC8)
    }
    val pillBorder = if (cosmicDark) Brand.logo.toColor().copy(alpha = 0.22f) else theme.borderStrong.toColor()
    val activeInk = if (dark) Brand.logo.toColor() else Color(0xFFB55D08)
    val inactiveInk = if (dark) Color(0xFFE6DAC6).copy(alpha = 0.84f) else theme.ink.toColor().copy(alpha = 0.82f)
    val count = maxOf(1, slots.size)
    val iconSize = when {
        count >= 7 -> 21f
        count == 6 -> 23f
        tabsConfig.showLabel -> 22f
        else -> 27f
    }
    // 同心圆角：左右与上下一样 4dp，外框与选中块两段弧同圆心（JOSHUA 2026-12-09）
    val rowPaddingH = 4.dp
    val boxPaddingH = if (count >= 6) 10.dp else 16.dp

    Box(modifier.fillMaxWidth().padding(horizontal = boxPaddingH), contentAlignment = Alignment.Center) {
        if (parchmentScrim) ParchmentBackground(fillScreen = false, modifier = Modifier.matchParentSize())
        Row(
            Modifier
                .widthIn(max = 420.dp)
                .fillMaxWidth()
                .height(58.dp)
                .clip(CircleShape)
                .background(pillBg)
                .border(0.8.dp, pillBorder, CircleShape)
                .padding(horizontal = rowPaddingH, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (count >= 6) 1.dp else 2.dp),
        ) {
            for (slot in slots) {
                val glyph = tabsConfig.glyphFor(slot, defaultSlotGlyph(slot.id))
                val label = tabsConfig.labelFor(slot, locale.tag, defaultSlotLabel(slot.id, locale))
                TabPillItem(
                    glyph = glyph,
                    iconSvgPath = slot.iconSvgPath,
                    iconSvgFill = slot.iconSvgFill,
                    label = label,
                    iconSize = iconSize,
                    showLabel = tabsConfig.showLabel,
                    active = selectedSlotId == slot.id,
                    activeInk = activeInk,
                    inactiveInk = inactiveInk,
                    dark = dark,
                    modifier = Modifier.weight(1f),
                ) { onSelectSlot(slot) }
            }
        }
    }
}

@Composable
private fun TabPillItem(
    glyph: String,
    iconSvgPath: String?,
    iconSvgFill: Boolean,
    label: String,
    iconSize: Float,
    showLabel: Boolean,
    active: Boolean,
    activeInk: Color,
    inactiveInk: Color,
    dark: Boolean,
    modifier: Modifier,
    onClick: () -> Unit,
) {
    val activeFill = if (dark) Brand.logo.toColor().copy(alpha = 0.16f) else Color(0x2EB55D08)
    val tint = if (active) activeInk else inactiveInk
    val parsedSvgPath = remember(iconSvgPath) {
        val d = iconSvgPath?.trim().orEmpty()
        if (d.isEmpty()) null else runCatching { PathParser().parsePathString(d).toPath() }.getOrNull()?.takeIf { !it.isEmpty }
    }
    Column(
        modifier
            .height(50.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(if (active) activeFill else Color.Transparent)
            .semantics { contentDescription = label }
            .clickableNoRipple(onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        if (parsedSvgPath != null) {
            Canvas(Modifier.size(iconSize.dp)) {
                val factor = size.minDimension / 24f
                scale(scale = factor, pivot = Offset.Zero) {
                    drawPath(
                        path = parsedSvgPath,
                        color = tint,
                        style = if (iconSvgFill) Fill else Stroke(width = 1.85f, cap = StrokeCap.Round, join = StrokeJoin.Round),
                    )
                }
            }
        } else {
            MaterialIcon(glyph, iconSize, tint)
        }
        if (showLabel) {
            Text(
                text = label,
                color = tint,
                fontSize = 10.sp,
                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
