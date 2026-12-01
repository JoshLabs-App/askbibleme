package me.askbible.native_.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import me.askbible.native_.audio.AudioFastStart
import me.askbible.native_.audio.DevotionalPlayer
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.MusicAudioSource
import me.askbible.native_.data.Parchment
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

data class CompanionChadaoData(
    val theme: String,
    val questions: List<String>,
)

data class CompanionTingdaoLesson(
    val key: String,
    val title: String,
    val speaker: String,
    val audioUrl: String,
    val hasTranscript: Boolean,
    val badge: String?,
)

data class CompanionTingdaoData(
    val bookKey: String,
    val total: Int,
    val lessons: List<CompanionTingdaoLesson>,
)

data class CompanionChapterData(
    val chadao: CompanionChadaoData?,
    val tingdao: CompanionTingdaoData?,
)

object CompanionModulesPrefs {
    private const val PREFS_NAME = "selah_companion_modules_v1"
    private const val KEY_CHADAO = "chadao"
    private const val KEY_TINGDAO = "tingdao"
    private const val KEY_DISMISSED = "hint_dismissed"

    private var loaded = false
    var chadao by mutableStateOf(false); private set
    var tingdao by mutableStateOf(false); private set
    var hintDismissed by mutableStateOf(false); private set

    fun ensureLoaded(ctx: Context) {
        if (loaded) return
        loaded = true
        val sp = ctx.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        chadao = sp.getBoolean(KEY_CHADAO, false)
        tingdao = sp.getBoolean(KEY_TINGDAO, false)
        hintDismissed = sp.getBoolean(KEY_DISMISSED, false)
    }

    fun toggleChadao(ctx: Context) {
        ensureLoaded(ctx)
        chadao = !chadao
        ctx.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_CHADAO, chadao).apply()
    }

    fun toggleTingdao(ctx: Context) {
        ensureLoaded(ctx)
        tingdao = !tingdao
        ctx.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_TINGDAO, tingdao).apply()
    }

    fun dismissHint(ctx: Context) {
        ensureLoaded(ctx)
        hintDismissed = true
        ctx.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_DISMISSED, true).apply()
    }
}

object CompanionIndexRepo {
    @Volatile private var bundledChapters: JSONObject? = null
    private val remoteBookCache = mutableMapOf<String, JSONObject>()

    private fun parseEntry(obj: JSONObject?): CompanionChapterData? {
        if (obj == null) return null
        val cdObj = obj.optJSONObject("cd")
        val cd = cdObj?.let {
            val qsArr = it.optJSONArray("qs")
            val qs = if (qsArr != null) {
                (0 until qsArr.length()).mapNotNull { i -> qsArr.optString(i).takeIf { s -> s.isNotBlank() } }
            } else emptyList()
            CompanionChadaoData(it.optString("t", ""), qs)
        }
        val tdObj = obj.optJSONObject("td")
        val td = tdObj?.let {
            val lsArr = it.optJSONArray("ls")
            val lessons = if (lsArr != null) {
                (0 until lsArr.length()).mapNotNull { i ->
                    val l = lsArr.optJSONObject(i) ?: return@mapNotNull null
                    val k = l.optString("k", "")
                    val u = l.optString("u", "")
                    if (k.isBlank() || u.isBlank()) return@mapNotNull null
                    CompanionTingdaoLesson(
                        key = k,
                        title = l.optString("t", ""),
                        speaker = l.optString("s", ""),
                        audioUrl = u,
                        hasTranscript = l.optInt("ts", 0) == 1,
                        badge = l.optString("b", "").takeIf { b -> b.isNotBlank() },
                    )
                }
            } else emptyList()
            CompanionTingdaoData(
                bookKey = it.optString("bk", ""),
                total = it.optInt("total", lessons.size),
                lessons = lessons,
            )
        }
        return CompanionChapterData(cd, td)
    }

    private fun ensureBundled(ctx: Context): JSONObject? {
        bundledChapters?.let { return it }
        return runCatching {
            val raw = ctx.applicationContext.assets.open("companion-index.json").bufferedReader().use { it.readText() }
            JSONObject(raw).optJSONObject("chapters")?.also { bundledChapters = it }
        }.getOrNull()
    }

    suspend fun load(ctx: Context, bookId: String, chapter: Int): CompanionChapterData? = withContext(Dispatchers.IO) {
        val normBook = bookId.trim().uppercase()
        val chStr = chapter.toString()
        synchronized(remoteBookCache) { remoteBookCache[normBook] }?.let { cached ->
            parseEntry(cached.optJSONObject(chStr))?.let { return@withContext it }
        }
        val cacheFile = File(ctx.applicationContext.cacheDir, "companion-$normBook.json")
        val netBook = runCatching {
            val conn = URL("https://askbible.me/read/companion/$normBook.json").openConnection() as HttpURLConnection
            conn.connectTimeout = 5000
            conn.readTimeout = 5000
            try {
                if (conn.responseCode == 200) {
                    val txt = conn.inputStream.bufferedReader().use { it.readText() }
                    cacheFile.writeText(txt)
                    JSONObject(txt)
                } else null
            } finally {
                conn.disconnect()
            }
        }.getOrNull() ?: runCatching {
            if (cacheFile.exists()) JSONObject(cacheFile.readText()) else null
        }.getOrNull()

        if (netBook != null) {
            synchronized(remoteBookCache) { remoteBookCache[normBook] = netBook }
            parseEntry(netBook.optJSONObject(chStr))?.let { return@withContext it }
        }
        val bundled = ensureBundled(ctx)
        parseEntry(bundled?.optJSONObject("$normBook.$chapter"))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CompanionDrawerRow(locale: AppLocale, theme: Parchment) {
    val ctx = LocalContext.current
    LaunchedEffect(Unit) { CompanionModulesPrefs.ensureLoaded(ctx) }
    val title = when (locale) {
        AppLocale.EN -> "Companion modules"
        AppLocale.ZH_TW -> "章末伴讀輕模組"
        else -> "章末伴读轻模块"
    }
    val cdLabel = when (locale) {
        AppLocale.EN -> "Chadao"
        AppLocale.ZH_TW -> "查到 · 提問"
        else -> "查到 · 提问"
    }
    val tdLabel = when (locale) {
        AppLocale.EN -> "Tingdao"
        AppLocale.ZH_TW -> "聽到 · 講道"
        else -> "听到 · 讲道"
    }
    Column(Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
        Text(title, color = theme.ink.toColor(), fontSize = 15.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(8.dp))
        FlowRow(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            CompanionChip(cdLabel, CompanionModulesPrefs.chadao, theme) { CompanionModulesPrefs.toggleChadao(ctx) }
            CompanionChip(tdLabel, CompanionModulesPrefs.tingdao, theme) { CompanionModulesPrefs.toggleTingdao(ctx) }
        }
    }
}

@Composable
private fun CompanionChip(label: String, selected: Boolean, theme: Parchment, onClick: () -> Unit) {
    val bg = if (selected) theme.accentOt.toColor().copy(alpha = 0.16f) else theme.border.toColor().copy(alpha = 0.22f)
    val border = if (selected) theme.borderStrong.toColor() else theme.border.toColor()
    val fg = if (selected) theme.ink.toColor() else theme.muted.toColor()
    Row(
        Modifier
            .clip(CircleShape)
            .background(bg)
            .border(1.dp, border, CircleShape)
            .clickableNoRipple(onClick)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        MaterialIcon(if (selected) MI.CHECK else MI.ADD, 13f, fg)
        Text(label, color = fg, fontSize = 13.sp, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal)
    }
}

@Composable
private fun ArrowUpRightGlyph(color: Color) {
    Canvas(Modifier.size(13.dp)) {
        val w = size.width
        val h = size.height
        val sw = 1.7.dp.toPx()
        drawLine(color, Offset(w * 0.25f, h * 0.75f), Offset(w * 0.78f, h * 0.22f), strokeWidth = sw, cap = StrokeCap.Round)
        drawLine(color, Offset(w * 0.36f, h * 0.22f), Offset(w * 0.78f, h * 0.22f), strokeWidth = sw, cap = StrokeCap.Round)
        drawLine(color, Offset(w * 0.78f, h * 0.22f), Offset(w * 0.78f, h * 0.64f), strokeWidth = sw, cap = StrokeCap.Round)
    }
}

@Composable
private fun ChevronVerticalGlyph(up: Boolean, color: Color) {
    Canvas(Modifier.size(13.dp)) {
        val w = size.width
        val h = size.height
        val sw = 1.75.dp.toPx()
        val yEdge = if (up) h * 0.66f else h * 0.34f
        val yTip = if (up) h * 0.32f else h * 0.68f
        drawLine(color, Offset(w * 0.2f, yEdge), Offset(w * 0.5f, yTip), strokeWidth = sw, cap = StrokeCap.Round)
        drawLine(color, Offset(w * 0.5f, yTip), Offset(w * 0.8f, yEdge), strokeWidth = sw, cap = StrokeCap.Round)
    }
}

private fun formatSecClock(ms: Long): String {
    val sec = (ms / 1000L).coerceAtLeast(0L)
    val m = sec / 60L
    val s = sec % 60L
    return "$m:${s.toString().padStart(2, '0')}"
}

private const val TINGDAO_PACKAGE = "app.joshlabs.tingdao"
private const val TINGDAO_INSTALL_URL = "https://td-media.askbible.me/download.html"
private const val CHADAO_PACKAGE = "app.joshlabs.chadao"
private const val CHADAO_INSTALL_URL = "https://cd.askbible.me/download"

private fun isPackageInstalled(ctx: Context, pkg: String): Boolean {
    val foundByInfo = runCatching {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
            ctx.packageManager.getPackageInfo(pkg, android.content.pm.PackageManager.PackageInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            ctx.packageManager.getPackageInfo(pkg, 0)
        }
        true
    }.getOrDefault(false)
    return foundByInfo || ctx.packageManager.getLaunchIntentForPackage(pkg) != null
}

private fun openExternalUrl(ctx: Context, url: String) {
    runCatching {
        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}

private fun openTingdaoOrInstall(
    ctx: Context,
    queryWithoutLeadingQuestionMark: String,
) {
    if (isPackageInstalled(ctx, TINGDAO_PACKAGE)) {
        val deepUri = Uri.parse("tingdao://open?$queryWithoutLeadingQuestionMark")
        val deepIntent = Intent(Intent.ACTION_VIEW, deepUri).apply {
            setPackage(TINGDAO_PACKAGE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val openedDeep = runCatching { ctx.startActivity(deepIntent); true }.getOrDefault(false)
        if (openedDeep) return
        val launchIntent = ctx.packageManager.getLaunchIntentForPackage(TINGDAO_PACKAGE)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            putExtra("tingdao_deep_url", "https://td.askbible.me/index.html?$queryWithoutLeadingQuestionMark")
        }
        if (launchIntent != null && runCatching { ctx.startActivity(launchIntent); true }.getOrDefault(false)) {
            return
        }
    }
    openExternalUrl(ctx, TINGDAO_INSTALL_URL)
}

private fun openChadaoOrInstall(ctx: Context, bookId: String, chapter: Int, refParam: String) {
    if (isPackageInstalled(ctx, CHADAO_PACKAGE)) {
        val launchIntent = ctx.packageManager.getLaunchIntentForPackage(CHADAO_PACKAGE)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            putExtra("chadao_deep_hash", "#/${bookId.uppercase()}/$chapter?tab=study&from=askbible&ref=$refParam")
        }
        if (launchIntent != null && runCatching { ctx.startActivity(launchIntent); true }.getOrDefault(false)) {
            return
        }
    }
    openExternalUrl(ctx, CHADAO_INSTALL_URL)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CompanionModulesSection(
    bookId: String,
    chapter: Int,
    locale: AppLocale,
    theme: Parchment,
    sermonPlayer: DevotionalPlayer? = null,
) {
    val ctx = LocalContext.current
    LaunchedEffect(Unit) { CompanionModulesPrefs.ensureLoaded(ctx) }

    val chadaoOn = CompanionModulesPrefs.chadao
    val tingdaoOn = CompanionModulesPrefs.tingdao
    val anyOn = chadaoOn || tingdaoOn
    var data by remember(bookId, chapter) { mutableStateOf<CompanionChapterData?>(null) }
    var sermonsExpanded by remember(bookId, chapter) { mutableStateOf(false) }

    LaunchedEffect(bookId, chapter, anyOn) {
        if (anyOn) {
            data = CompanionIndexRepo.load(ctx, bookId, chapter)
        }
    }

    LaunchedEffect(tingdaoOn, data) {
        if (!tingdaoOn) return@LaunchedEffect
        // 讲道 m4a 首部 moov 约 270KB，提前静默预热前 3 篇首段 384KB 进本地 SimpleCache，点一下即刻出声
        data?.tingdao?.lessons?.take(3)?.forEach { lesson ->
            AudioFastStart.prefetchHead(
                ctx,
                lesson.audioUrl,
                MusicAudioSource.USER_AGENT,
                maxBytes = 393_216L,
            )
        }
    }

    val ink = theme.ink.toColor()
    val muted = theme.muted.toColor()
    val faint = theme.faint.toColor()
    val accent = theme.accentOt.toColor()
    val cardShape = RoundedCornerShape(16.dp)
    val refParam = "${bookId.uppercase()}.$chapter"

    if (!anyOn) {
        if (CompanionModulesPrefs.hintDismissed) return
        Column(
            Modifier
                .fillMaxWidth()
                .padding(top = 14.dp, bottom = 6.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(theme.surface.toColor().copy(alpha = 0.62f))
                .border(1.dp, theme.border.toColor(), RoundedCornerShape(14.dp))
                .padding(horizontal = 14.dp, vertical = 11.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    AppLocale.pick("自由组合伴读轻模块", "Companion modules (optional)", locale),
                    color = muted,
                    fontSize = 12.5.sp,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .clickableNoRipple { CompanionModulesPrefs.dismissHint(ctx) },
                    contentAlignment = Alignment.Center,
                ) {
                    MaterialIcon(MI.CLOSE, 15f, faint)
                }
            }
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                CompanionChip(
                    AppLocale.pick("查到 · 查经提问", "Chadao Questions", locale),
                    false,
                    theme,
                ) { CompanionModulesPrefs.toggleChadao(ctx) }
                CompanionChip(
                    AppLocale.pick("听到 · 讲道伴听", "Tingdao Sermons", locale),
                    false,
                    theme,
                ) { CompanionModulesPrefs.toggleTingdao(ctx) }
            }
        }
        return
    }

    Column(
        Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                AppLocale.pick("伴读轻模块", "Companion modules", locale),
                color = muted,
                fontSize = 12.5.sp,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                CompanionChip(
                    AppLocale.pick("查到 · 提问", "Chadao", locale),
                    chadaoOn,
                    theme,
                ) { CompanionModulesPrefs.toggleChadao(ctx) }
                CompanionChip(
                    AppLocale.pick("听到 · 讲道", "Tingdao", locale),
                    tingdaoOn,
                    theme,
                ) { CompanionModulesPrefs.toggleTingdao(ctx) }
            }
        }

        val cd = if (chadaoOn) data?.chadao else null
        if (chadaoOn && cd != null && cd.questions.isNotEmpty()) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(cardShape)
                    .background(theme.surface.toColor())
                    .border(1.dp, theme.border.toColor(), cardShape)
                    .padding(15.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    AppLocale.pick("查到 · 本章思考提问", "Chadao · Inductive Study", locale),
                    color = accent,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                if (cd.theme.isNotBlank()) {
                    Text(
                        locale.zh(cd.theme),
                        color = ink,
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        lineHeight = 22.sp,
                    )
                }
                cd.questions.forEachIndexed { idx, q ->
                    Text(
                        "${idx + 1}. ${locale.zh(q)}",
                        color = muted,
                        fontSize = 14.sp,
                        lineHeight = 21.sp,
                    )
                }
                Box(Modifier.fillMaxWidth().padding(top = 4.dp).height(0.5.dp).background(theme.border.toColor()))
                Row(
                    Modifier
                        .clickableNoRipple {
                            openChadaoOrInstall(ctx, bookId, chapter, refParam)
                        }
                        .padding(top = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        AppLocale.pick("去查到看完整讲义与小组带查", "Open full study guide in Chadao", locale),
                        color = accent,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                    )
                    ArrowUpRightGlyph(accent)
                }
            }
        }

        if (tingdaoOn) {
            val td = data?.tingdao
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(cardShape)
                    .background(theme.surface.toColor())
                    .border(1.dp, theme.border.toColor(), cardShape)
                    .padding(15.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    AppLocale.pick("听到 · 本章讲道伴听", "Tingdao · Chapter Sermons", locale),
                    color = accent,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                if (td != null && td.lessons.isNotEmpty()) {
                    val defaultCount = 3
                    val hasMoreToExpand = td.lessons.size > defaultCount
                    val visibleLessons = if (sermonsExpanded) td.lessons else td.lessons.take(defaultCount)
                    visibleLessons.forEach { lesson ->
                        val pKey = "td:${lesson.key}"
                        val isCurrent = sermonPlayer?.currentKey == pKey
                        val isPlayingNow = isCurrent && sermonPlayer?.isPlaying == true
                        val isWantsPlay = isCurrent && sermonPlayer?.wantsPlayback == true
                        val isActive = isPlayingNow || isWantsPlay
                        val isBuffering = isWantsPlay && !isPlayingNow && sermonPlayer?.failed != true
                        val isFailed = isCurrent && sermonPlayer?.failed == true
                        val seekSec = if (isCurrent && (sermonPlayer?.positionMs ?: 0L) > 3000L) {
                            "&t=${(sermonPlayer?.positionMs ?: 0L) / 1000L}"
                        } else ""
                        val enQuery = if (lesson.badge == "英文原声") "&en=1" else ""
                        val transcriptQuery =
                            "l=${Uri.encode(lesson.key)}&from=askbible&ref=$refParam$seekSec$enQuery&open=transcript"

                        val metaParts = buildList {
                            if (lesson.speaker.isNotBlank()) add(locale.zh(lesson.speaker))
                            if (!lesson.badge.isNullOrBlank()) add(locale.zh(lesson.badge))
                            if (isBuffering) {
                                add(AppLocale.pick("正在加载音频…", "Loading audio…", locale))
                            } else if (isFailed) {
                                add(AppLocale.pick("加载失败，点击重试", "Failed, tap to retry", locale))
                            } else if (isCurrent && (sermonPlayer?.durationMs ?: 0L) > 0L) {
                                add("${formatSecClock(sermonPlayer?.positionMs ?: 0L)} / ${formatSecClock(sermonPlayer?.durationMs ?: 0L)}")
                            } else if (lesson.hasTranscript) {
                                add(AppLocale.pick("附文字版", "Transcript", locale))
                            }
                        }

                        val toggleLessonPlay = {
                            if (isActive) {
                                sermonPlayer?.pause()
                            } else {
                                sermonPlayer?.play(
                                    key = pKey,
                                    url = lesson.audioUrl,
                                    title = locale.zh(lesson.title),
                                    artist = locale.zh(lesson.speaker),
                                )
                            }
                        }

                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(theme.border.toColor().copy(alpha = 0.16f))
                                .border(0.5.dp, theme.border.toColor(), RoundedCornerShape(12.dp))
                                .padding(horizontal = 10.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(if (isActive) ink else accent.copy(alpha = 0.16f))
                                    .border(1.dp, if (isActive) ink else theme.borderStrong.toColor(), CircleShape)
                                    .clickableNoRipple { toggleLessonPlay() },
                                contentAlignment = Alignment.Center,
                            ) {
                                if (isBuffering) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(16.dp),
                                        color = theme.surface.toColor(),
                                        strokeWidth = 1.8.dp,
                                    )
                                } else {
                                    MaterialIcon(
                                        if (isActive) MI.PAUSE else MI.PLAY_ARROW,
                                        18f,
                                        if (isActive) theme.surface.toColor() else accent,
                                    )
                                }
                            }
                            Spacer(Modifier.width(10.dp))
                            Column(
                                Modifier
                                    .weight(1f)
                                    .clickableNoRipple { toggleLessonPlay() },
                            ) {
                                Text(
                                    locale.zh(lesson.title),
                                    color = ink,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    lineHeight = 19.sp,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (metaParts.isNotEmpty()) {
                                    Text(
                                        metaParts.joinToString(" · "),
                                        color = muted,
                                        fontSize = 12.sp,
                                        lineHeight = 16.sp,
                                    )
                                }
                            }
                            Spacer(Modifier.width(8.dp))
                            Row(
                                Modifier
                                    .clip(CircleShape)
                                    .background(theme.surface.toColor())
                                    .border(1.dp, theme.border.toColor(), CircleShape)
                                    .clickableNoRipple {
                                        if (sermonPlayer?.isPlaying == true) sermonPlayer.pause()
                                        openTingdaoOrInstall(ctx, transcriptQuery)
                                    }
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(3.dp),
                            ) {
                                Text(
                                    AppLocale.pick("文稿与笔记", "Transcript", locale),
                                    color = ink,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                                ArrowUpRightGlyph(ink)
                            }
                        }
                    }
                    if (hasMoreToExpand) {
                        val remainCount = td.lessons.size - defaultCount
                        Box(Modifier.fillMaxWidth().height(0.5.dp).background(theme.border.toColor()))
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clickableNoRipple { sermonsExpanded = !sermonsExpanded }
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Text(
                                if (sermonsExpanded) {
                                    AppLocale.pick("收起更多讲道", "Show fewer sermons", locale)
                                } else {
                                    AppLocale.pick(
                                        "展开更多讲道（还有 $remainCount 篇）",
                                        "Show $remainCount more sermons",
                                        locale,
                                    )
                                },
                                color = accent,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                            )
                            ChevronVerticalGlyph(up = sermonsExpanded, color = accent)
                        }
                    }
                    if (sermonsExpanded && td.total > td.lessons.size && td.bookKey.isNotBlank()) {
                        Row(
                            Modifier.clickableNoRipple {
                                if (sermonPlayer?.isPlaying == true) sermonPlayer.pause()
                                openTingdaoOrInstall(
                                    ctx,
                                    "b=${Uri.encode(td.bookKey)}&ch=$chapter&from=askbible&ref=$refParam",
                                )
                            },
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                AppLocale.pick(
                                    "在听到查看本章全部 ${td.total} 篇讲道",
                                    "All ${td.total} sermons in Tingdao",
                                    locale,
                                ),
                                color = accent,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                            )
                            ArrowUpRightGlyph(accent)
                        }
                    }
                } else {
                    Row(
                        Modifier.clickableNoRipple {
                            if (sermonPlayer?.isPlaying == true) sermonPlayer.pause()
                            openTingdaoOrInstall(ctx, "from=askbible&ref=$refParam")
                        },
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            AppLocale.pick("去听到按书卷与专题收听讲道", "Browse sermons by book in Tingdao", locale),
                            color = accent,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                        )
                        ArrowUpRightGlyph(accent)
                    }
                }
            }
        }
    }
}
