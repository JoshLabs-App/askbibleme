package me.askbible.native_.ui

import androidx.compose.foundation.border
import androidx.compose.ui.draw.shadow
import android.graphics.BitmapFactory
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.askbible.native_.audio.ChapterAudioPlayer
import me.askbible.native_.audio.LoopMode
import me.askbible.native_.data.Brand
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.ShellMetrics

/**
 * 读经播放坞。几何逐值来自 core 的 ShellMetrics（已三端对拍），图标与 RN `ReadScripturePlaybackDock` 同源：
 * 进度行 minHeight 23 / 时间 12sp 500 minWidth 36；下一行分三段，
 * 左 search 24（框 44），中段 gap 28 装「语速图 56×22 + 播放 64（图标 34）+ 循环 44（自绘 24）」，右 skip-next 36（框 48）。
 */
/**
 * 播放坞只认这几样状态：读经和灵修共用同一个坞（D-309，JOSHUA「播放器用一个」）。
 * rate / loopMode 为 null 时（灵修）语速、循环两格留空，播放键仍在正中。
 */
class DockAudio(
    val isPlaying: Boolean,
    val isLoading: Boolean,
    val wantsPlayback: Boolean,
    val currentTime: Double,
    val duration: Double,
    val errorMessage: String? = null,
    val isPreparingFirstTimeData: Boolean = false,
    val rate: Float? = null,
    val loopMode: LoopMode? = null,
    val seekTo: (Double) -> Unit,
    val toggle: () -> Unit,
    val cycleRate: () -> Unit = {},
    val cycleLoop: () -> Unit = {},
) {
    val progress: Double get() = if (duration > 0) (currentTime / duration).coerceIn(0.0, 1.0) else 0.0
}

fun ChapterAudioPlayer.dockAudio() = DockAudio(
    isPlaying = isPlaying, isLoading = isLoading, wantsPlayback = wantsPlayback,
    currentTime = currentTime, duration = duration, errorMessage = errorMessage,
    isPreparingFirstTimeData = isPreparingFirstTimeData, rate = rate, loopMode = loopMode,
    seekTo = ::seekTo, toggle = ::toggle, cycleRate = ::cycleRate, cycleLoop = ::cycleLoop,
)

@Composable
fun PlaybackDock(
    audio: ChapterAudioPlayer,
    available: Boolean,
    modifier: Modifier = Modifier,
    theme: Parchment = LocalParchment.current,
    onSearch: () -> Unit = {},
    onSkipNext: () -> Unit = {},
    /** 有值时左键为「上一章」（章页播放坞，JOSHUA 2026-12-02）；null 为搜索 */
    onSkipPrev: (() -> Unit)? = null,
    /** 播放键的自定义动作（计划播放页：没建池时从选中章起播）；null 走 audio.toggle() */
    onToggle: (() -> Unit)? = null,
    onOpenCatalog: (() -> Unit)? = null,
) = PlaybackDock(audio.dockAudio(), available, modifier, theme, onSearch, onSkipNext, onSkipPrev, onToggle, null, onOpenCatalog)

@Composable
fun PlaybackDock(
    audio: DockAudio,
    available: Boolean,
    modifier: Modifier = Modifier,
    theme: Parchment = LocalParchment.current,
    onSearch: () -> Unit = {},
    onSkipNext: () -> Unit = {},
    onSkipPrev: (() -> Unit)? = null,
    onToggle: (() -> Unit)? = null,
    /** 坞顶一行（灵修：书名 · 篇名 + ×）；null 不显示 */
    header: (@Composable () -> Unit)? = null,
    /** 方案 B（D-322）：有值时一行「目录 | 上一 · 播放 · 下一 | 调节」，语速 / 循环收进调节小卡片 */
    onOpenCatalog: (() -> Unit)? = null,
) {
    val elapsed = ChapterAudioPlayer.timeLabel(audio.currentTime)
    // RN 右侧显示总时长（formatClock(durationSec)），没有时长时是 "—:—"
    val total = if (audio.duration > 0) ChapterAudioPlayer.timeLabel(audio.duration) else "—:—"
    val ink = theme.ink.toColor()
    val density = LocalDensity.current

    // 限制播放坞内时间字号上限，避免全局特大字号下 0:00 / 5:19 比经文正文还大（对齐 iOS PlaybackDock）
    CompositionLocalProvider(LocalDensity provides Density(density.density, minOf(density.fontScale, 1.15f))) {
    // 底色由 MainActivity 连坞带底栏一起铺（bottomScrim）；这里不再单独铺一层，两层羊皮纹错位会在坞底露出一条接缝
    // 播放栏与底栏一样做成独立悬浮椭圆胶囊（对齐网页 dbac6bc8）
    val dockShape = androidx.compose.foundation.shape.RoundedCornerShape(30.dp)
    val dockDark = theme == Parchment.dark
    Box(modifier.fillMaxWidth().padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
    Column(Modifier.fillMaxWidth()
        .widthIn(max = ShellMetrics.dockMaxWidth.dp)
        .shadow(8.dp, dockShape)
        .clip(dockShape)
        .background(if (dockDark) Color(0xFF262019) else Color(0xFFEADEC8))
        .border(0.8.dp, theme.borderStrong.toColor(), dockShape)) {

        Column(
            Modifier.padding(
                top = ShellMetrics.dockPaddingTop.dp,
                start = ShellMetrics.dockPaddingH.dp,
                end = ShellMetrics.dockPaddingH.dp,
                bottom = ShellMetrics.dockMarginBottom.dp,
            )
        ) {
            header?.invoke()
            audio.errorMessage?.let {
                Text(it, color = theme.divineSpeech.toColor(), fontSize = 11.sp, maxLines = 1)
            }
            if (audio.isPreparingFirstTimeData) {
                val prepLabel = when (me.askbible.native_.data.AppLocale.current) {
                    me.askbible.native_.data.AppLocale.EN -> "First-time setup: preparing audio data…"
                    me.askbible.native_.data.AppLocale.ZH_TW -> "首次準備資料中…"
                    else -> "首次准备资料中…"
                }
                Text(
                    prepLabel,
                    color = theme.muted.toColor(),
                    fontSize = 11.sp,
                    maxLines = 1,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(bottom = 2.dp),
                )
            }

            // 进度行：44dp 拖动热区，与 iOS PlaybackDock 一致（D-283，原 28dp 已改）
            Row(
                Modifier.fillMaxWidth()
                    .defaultMinSize(minHeight = ShellMetrics.scrubberRowHeight.dp)
                    .padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(ShellMetrics.scrubberTimeGap.dp),
            ) {
                Text(elapsed, color = theme.muted.toColor(), fontSize = ShellMetrics.timeFontSize.sp,
                     fontWeight = FontWeight.Medium,
                     softWrap = false, modifier = Modifier.widthIn(min = ShellMetrics.timeLabelMinWidth.dp * LocalDensity.current.fontScale))
                var dragFraction by remember { mutableStateOf<Float?>(null) }
                var trackWidthPx by remember { mutableStateOf(0f) }
                val fraction = dragFraction ?: audio.progress.toFloat().coerceIn(0f, 1f)
                fun seekTo(x: Float) {
                    if (audio.duration > 0 && trackWidthPx > 0f) {
                        audio.seekTo((x / trackWidthPx).coerceIn(0f, 1f) * audio.duration)
                    }
                }
                Box(
                    Modifier.weight(1f).height(44.dp)
                        .onSizeChanged { trackWidthPx = it.width.toFloat() }
                        .pointerInput(Unit) {
                            detectHorizontalDragGestures(
                                onDragStart = { dragFraction = (it.x / size.width).coerceIn(0f, 1f) },
                                onDragEnd = {
                                    dragFraction?.let { f -> seekTo(f * trackWidthPx) }
                                    dragFraction = null
                                },
                                onDragCancel = { dragFraction = null },
                            ) { change, _ ->
                                dragFraction = (change.position.x / size.width).coerceIn(0f, 1f)
                            }
                        }
                        .pointerInput(Unit) {
                            detectTapGestures { seekTo(it.x) }
                        },
                    contentAlignment = Alignment.CenterStart,
                ) {
                    Box(
                        Modifier.fillMaxWidth().height(3.dp).clip(CircleShape)
                            .background(if (theme == Parchment.dark) Color(0x47EDE2CF) else Color(0x385C4030))
                    ) {
                        Box(Modifier.fillMaxWidth(fraction).height(3.dp)
                            .clip(CircleShape).background(Brand.logo.toColor()))
                    }
                }
                Text(total, color = theme.muted.toColor(), fontSize = ShellMetrics.timeFontSize.sp,
                     fontWeight = FontWeight.Medium, textAlign = TextAlign.End,
                     softWrap = false, modifier = Modifier.widthIn(min = ShellMetrics.timeLabelMinWidth.dp * androidx.compose.ui.platform.LocalDensity.current.fontScale))
            }

            if (onOpenCatalog != null) {
                DockRowB(audio, available, theme, ink, onOpenCatalog, onSkipPrev, onSkipNext, onToggle)
            } else
            // 传输控制：经典 5 键对称布局（左：搜索 · 语速 | 正中：播放 | 右：循环 · 下一章）
            Row(
                Modifier.fillMaxWidth().padding(start = 4.dp, end = 4.dp, top = ShellMetrics.dockMarginBottom.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // 五格等宽：播放键永远在正中（原来左右键宽度不同把播放键挤偏）
                Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                if (onSkipPrev != null) {
                    GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.skipIconSize, MI.SKIP_PREVIOUS, ink.copy(alpha = if (available) 1f else 0.35f)) {
                        if (available) onSkipPrev()
                    }
                } else {
                    GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.loopIconSize, MI.SEARCH, ink, onSearch)
                }
                }

                    Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                    val rate = audio.rate
                    if (rate != null) Box(
                        Modifier.defaultMinSize(minWidth = ShellMetrics.speedButtonSize.dp,
                                                minHeight = ShellMetrics.transportButtonSize.dp)
                            .clickableNoRipple { audio.cycleRate() },
                        contentAlignment = Alignment.Center,
                    ) {
                        SpeedRateImage(rate.toDouble(), ink)
                    }
                    }

                    Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {

                    Box(
                        Modifier.size(ShellMetrics.playButtonSize.dp).clip(CircleShape)
                            .background(if (audio.isPlaying) Brand.logo.toColor() else ink)
                            .alpha(if (available) 1f else 0.35f)
                            .clickableNoRipple { if (available) { if (onToggle != null) onToggle() else audio.toggle() } },
                        contentAlignment = Alignment.Center,
                    ) {
                        val fg = if (audio.isPlaying) ink else theme.surfaceSolid.toColor()
                        if (audio.isLoading && audio.wantsPlayback) {
                            CircularProgressIndicator(color = fg, strokeWidth = 2.dp, modifier = Modifier.size(24.dp))
                        } else {
                            MaterialIcon(
                                if (audio.isPlaying) MI.PAUSE else MI.PLAY_ARROW,
                                ShellMetrics.playIconSize, fg,
                                modifier = Modifier.offset(x = if (audio.isPlaying) 0.dp else ShellMetrics.playIconNudge.dp),
                            )
                        }
                    }

                    }

                    Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                    val loopMode = audio.loopMode
                    if (loopMode != null) Box(
                        Modifier.size(ShellMetrics.loopButtonSize.dp).clip(CircleShape)
                            .background(
                                if (loopMode != LoopMode.FORWARD)
                                    (if (theme == Parchment.dark) Color(0x2EEDE2CF) else Color(0x1A5C4030))
                                else Color.Transparent
                            )
                            .clickableNoRipple { audio.cycleLoop() },
                        contentAlignment = Alignment.Center,
                    ) {
                        // 与其它键同一套 Material 实心字形：本章「repeat_one」，本书「repeat」+ B 角标，往前为淡色 repeat
                        val loopTint = if (loopMode == LoopMode.FORWARD) theme.muted.toColor() else ink
                        MaterialIcon(if (loopMode.badge == "1") MI.REPEAT_ONE else MI.REPEAT, ShellMetrics.skipIconSize * 0.8f, loopTint)
                        if (loopMode.badge != null && loopMode.badge != "1") {
                            Text(loopMode.badge!!, color = loopTint, fontSize = 9.sp, fontWeight = FontWeight.Bold,
                                 modifier = Modifier.align(Alignment.TopEnd))
                        }
                    }
                    }

                Box(Modifier.weight(1f).alpha(if (available) 1f else 0.35f), contentAlignment = Alignment.Center) {
                    GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.skipIconSize, MI.SKIP_NEXT, ink) {
                        if (available) onSkipNext()
                    }
                }
            }
        }
    }
    }
    }
}

/** 方案 B 传输行（D-322，对齐网页 ReadScripturePlaybackDock onOpenCatalog）：五格等宽，播放键正中 */
@Composable
private fun DockRowB(
    audio: DockAudio,
    available: Boolean,
    theme: Parchment,
    ink: Color,
    onOpenCatalog: () -> Unit,
    onSkipPrev: (() -> Unit)?,
    onSkipNext: () -> Unit,
    onToggle: (() -> Unit)?,
) {
    val dim = ink.copy(alpha = if (available) 1f else 0.35f)
    Row(
        Modifier.fillMaxWidth().padding(start = 4.dp, end = 4.dp, top = ShellMetrics.dockMarginBottom.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.loopIconSize, MI.MENU_BOOK, ink, onOpenCatalog)
        }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.skipIconSize, MI.SKIP_PREVIOUS, dim) {
                if (available) onSkipPrev?.invoke()
            }
        }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Box(
                Modifier.size(ShellMetrics.playButtonSize.dp).clip(CircleShape)
                    .background(if (audio.isPlaying) Brand.logo.toColor() else ink)
                    .alpha(if (available) 1f else 0.35f)
                    .clickableNoRipple { if (available) { if (onToggle != null) onToggle() else audio.toggle() } },
                contentAlignment = Alignment.Center,
            ) {
                val fg = if (audio.isPlaying) ink else theme.surfaceSolid.toColor()
                if (audio.isLoading && audio.wantsPlayback) {
                    CircularProgressIndicator(color = fg, strokeWidth = 2.dp, modifier = Modifier.size(24.dp))
                } else {
                    MaterialIcon(
                        if (audio.isPlaying) MI.PAUSE else MI.PLAY_ARROW,
                        ShellMetrics.playIconSize, fg,
                        modifier = Modifier.offset(x = if (audio.isPlaying) 0.dp else ShellMetrics.playIconNudge.dp),
                    )
                }
            }
        }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.skipIconSize, MI.SKIP_NEXT, dim) {
                if (available) onSkipNext()
            }
        }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            if (audio.rate != null || audio.loopMode != null) DockSettingsButton(audio, theme, ink)
        }
    }
}

/** 调节键 + 小卡片：倍速 / 重复，点一行轮换，非默认值金色，点别处关（D-322） */
@Composable
private fun DockSettingsButton(audio: DockAudio, theme: Parchment, ink: Color) {
    var open by remember { mutableStateOf(false) }
    val zh = me.askbible.native_.data.AppLocale.current != me.askbible.native_.data.AppLocale.EN
    val tw = me.askbible.native_.data.AppLocale.current == me.askbible.native_.data.AppLocale.ZH_TW
    val gold = Brand.logo.toColor()
    Box {
        GlyphBox(ShellMetrics.transportButtonSize, ShellMetrics.loopIconSize, MI.TUNE, ink) { open = !open }
        androidx.compose.material3.DropdownMenu(
            expanded = open,
            onDismissRequest = { open = false },
            containerColor = theme.surfaceSolid.toColor(),
        ) {
            audio.rate?.let { r ->
                SettingRow(if (zh) "倍速" else "Speed", "${if (r % 1f == 0f) r.toInt().toString() else r.toString()}×", r != 1f, ink, gold) { audio.cycleRate() }
            }
            audio.loopMode?.let { m ->
                val v = when (m.badge) {
                    null -> if (!zh) "Off" else if (tw) "不重複" else "不重复"
                    "1" -> if (zh) "本章" else "Chapter"
                    else -> if (zh) "本卷" else "Book"
                }
                SettingRow(if (!zh) "Repeat" else if (tw) "重複" else "重复", v, m != LoopMode.FORWARD, ink, gold) { audio.cycleLoop() }
            }
        }
    }
}

@Composable
private fun SettingRow(label: String, value: String, on: Boolean, ink: Color, gold: Color, onClick: () -> Unit) {
    Row(
        Modifier.widthIn(min = 200.dp).defaultMinSize(minHeight = 44.dp).clickableNoRipple(onClick).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = ink, fontSize = 15.sp, modifier = Modifier.weight(1f))
        Text(value, color = if (on) gold else ink.copy(alpha = 0.6f), fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun GlyphBox(box: Float, icon: Float, glyph: String, tint: Color, onClick: () -> Unit) {
    Box(Modifier.size(box.dp).clickableNoRipple(onClick), contentAlignment = Alignment.Center) {
        MaterialIcon(glyph, icon, tint)
    }
}

/** 语速档位用 RN 同一套预渲染图（scripture-speed-*.png，56×22，tint 成 ink），不受系统字体大小影响 */
@Composable
fun SpeedRateImage(rate: Double, color: Color) {
    val key = when (Math.round(rate * 100).toInt()) {
        75 -> "075"; 125 -> "125"; 150 -> "15"; 175 -> "175"; 200 -> "2"; else -> "1"
    }
    val context = LocalContext.current
    val bitmap = remember(key) {
        runCatching {
            context.assets.open("images/scripture-speed-$key.png").use { BitmapFactory.decodeStream(it) }
        }.getOrNull()?.asImageBitmap()
    }
    if (bitmap != null) {
        Image(
            bitmap, contentDescription = null,
            modifier = Modifier.size(ShellMetrics.speedButtonSize.dp, (ShellMetrics.speedButtonSize * 22f / 56f).dp),
            contentScale = ContentScale.Fit,
            colorFilter = ColorFilter.tint(color),
        )
    } else {
        Text(if (key == "1") "1x" else "${rate}x", color = color, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

/** RN `MusicRepeatAllIcon` / `MusicRepeatOneIcon`（react-native-svg 手绘）：24 格里两段圆角箭头，描边 1.6 圆头；单章版中间一个 8sp 粗体 "1" */
@Composable
/** 角标：本章「1」、本书「B」、继续往前 null */
fun RepeatGlyph(badge: String?, color: Color, size: Float = 24f) {
    val s = size / 24f
    Box(Modifier.size(size.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(size.dp)) {
            val u = this.size.width / 24f
            val p = Path().apply {
                // M7 7h8a4 4 0 0 1 4 4v1（四分之一圆用三次贝塞尔近似，k = 0.5523 × 4）
                moveTo(7 * u, 7 * u); lineTo(15 * u, 7 * u)
                cubicTo(17.21f * u, 7 * u, 19 * u, 8.79f * u, 19 * u, 11 * u)
                lineTo(19 * u, 12 * u)
                // M17 17H9a4 4 0 0 1-4-4v-1
                moveTo(17 * u, 17 * u); lineTo(9 * u, 17 * u)
                cubicTo(6.79f * u, 17 * u, 5 * u, 15.21f * u, 5 * u, 13 * u)
                lineTo(5 * u, 12 * u)
                // M7 4 4 7l3 3   M17 20l3-3-3-3
                moveTo(7 * u, 4 * u); lineTo(4 * u, 7 * u); lineTo(7 * u, 10 * u)
                moveTo(17 * u, 20 * u); lineTo(20 * u, 17 * u); lineTo(17 * u, 14 * u)
            }
            drawPath(p, color, style = Stroke(width = 1.6f * u, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
        if (badge != null) {
            Text(badge, color = color, fontSize = (8 * s).sp, fontWeight = FontWeight.Bold,
                 modifier = Modifier.offset(y = (0.3f * s).dp))
        }
    }
}
