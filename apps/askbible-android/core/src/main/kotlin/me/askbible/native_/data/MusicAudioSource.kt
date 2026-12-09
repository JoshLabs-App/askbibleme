package me.askbible.native_.data

import java.net.URI

/**
 * 音乐曲目音源解析。对应 RN 版 musicAudioRemote.ts + bundled-music-tracks.ts，与 iOS 的 MusicAudioSource 对等：
 * 内置曲走安装包 assets；赞美诗 Hymn Commons 直链原样用；其余 /music/uploads/… 走 R2 公网点播。
 * 禁止回落到 askbible.me（流量计费）—— 就算 src 是 askbible.me 的绝对地址也只取对象键转 R2。
 */
object MusicAudioSource {
    /** 当前 media 线路（防封换线，见 Endpoints.kt）；默认仍是 r2.dev */
    val R2_PUBLIC_BASE: String get() = Endpoints.mediaBase
    const val USER_AGENT = "AskBible.me/1.0 (Android ExoPlayer)"

    private fun parse(raw: String): URI? = try { URI(raw) } catch (_: Exception) { null }

    /** TEMP：赞美诗专辑直链 Hymn Commons 钢琴 MP3（用户指定不经 R2） */
    fun isHymnCommonsDirect(raw: String): Boolean {
        val s = raw.trim()
        val u = parse(s) ?: return false
        if (u.scheme != "https") return false
        val host = u.host?.lowercase() ?: return false
        if (host != "hymncommons.org" && !host.endsWith(".hymncommons.org")) return false
        return (u.rawPath ?: "").lowercase().endsWith(".mp3")
    }

    /** companion src 或绝对 URL → music/uploads/….mp3；拿不到对象键返回 null */
    fun objectKey(raw: String): String? {
        val s = raw.trim()
        if (s.isEmpty()) return null
        var path = s
        val lower = s.lowercase()
        if (lower.startsWith("http://") || lower.startsWith("https://")) {
            // RN 用 URL.pathname（保留百分号编码）；这里用 rawPath 同理
            path = parse(s)?.rawPath ?: return null
        }
        val cleaned = path.trimStart('/')
        if (cleaned.startsWith("music/uploads/")) return cleaned
        // 对应正则 /(music\/uploads\/[^/?#]+)$/i：取最后一次出现、且后面直到结尾不再有 / ? #
        val at = cleaned.lowercase().lastIndexOf("music/uploads/")
        if (at < 0) return null
        val tail = cleaned.substring(at + "music/uploads/".length)
        if (tail.isEmpty() || tail.any { it == '/' || it == '?' || it == '#' }) return null
        return cleaned.substring(at)
    }

    private fun isAskBibleMainHost(host: String): Boolean {
        val h = host.lowercase()
        return h == "askbible.me" || h == "www.askbible.me" || h == "xd.askbible.me"
    }

    /** 远端播放地址：主站地址强转 R2；其余合法 https 直链原样支持，相对对象键接 R2 公网 base */
    fun remoteUrl(src: String): String? {
        val trimmed = src.trim()
        if (trimmed.isEmpty()) return null
        if (isHymnCommonsDirect(trimmed)) return trimmed
        val u = parse(trimmed)
        val scheme = u?.scheme?.lowercase()
        val host = u?.host
        if (!scheme.isNullOrEmpty() && !host.isNullOrEmpty()) {
            if (isAskBibleMainHost(host)) {
                val key = objectKey(trimmed) ?: return null
                return "$R2_PUBLIC_BASE/$key"
            }
            return if (scheme == "https") trimmed else null
        }
        val key = objectKey(trimmed)
        if (key != null) return "$R2_PUBLIC_BASE/$key"
        val cleaned = trimmed.trimStart('/')
        return if (cleaned.isEmpty()) null else "$R2_PUBLIC_BASE/$cleaned"
    }

    /** 安装包内置文件（app/src/main/assets/music），ExoPlayer 的 AssetDataSource 认这个 scheme */
    fun bundledUri(track: MusicTrack): String = "asset:///music/${track.id}.mp3"

    fun uri(track: MusicTrack): String? =
        if (track.bundled) bundledUri(track) else remoteUrl(track.src)
}

/** 循环模式。与 iOS / RN 的 MusicRepeatMode 一致：off / one / all */
enum class MusicRepeatMode(val raw: String) { OFF("off"), ONE("one"), ALL("all") }

/** 专辑规则。保留「安静」「下午茶」「专注」「睡眠」，统一整专辑洗牌轮播（不默认单曲重复），与 iOS MusicAlbumRules 对等。 */
object MusicAlbumRules {
    fun defaultRepeatMode(album: String): MusicRepeatMode? = MusicRepeatMode.ALL

    fun defaultGain(album: String): Float = 1f

    fun sleepTimerOnSwitch(album: String, currentMinutes: Int): Int? = null

    /** 别名归一：已知四组保留兼容；任何热更扩展的新专辑名原样保留，仅空串回落默认「安静」 */
    fun normalize(raw: String): String {
        val s = raw.trim()
        if (s.isEmpty() || s == "安静" || s == "放松") return "安静"
        if (s == "下午茶" || s == "快乐" || s == "休闲") return "下午茶"
        if (s == "专注" || s == "专注工作" || s == "工作") return "专注"
        if (s == "睡眠") return "睡眠"
        return s
    }

    /** 心境条短名（用户可见） */
    fun shortLabel(album: String, locale: AppLocale = AppLocale.current): String = when (album) {
        "安静" -> SiteCopy.t("native.albumCalm", locale)
        "下午茶" -> SiteCopy.t("native.albumAfternoon", locale)
        "专注", "专注工作" -> SiteCopy.t("native.albumWork", locale)
        "睡眠" -> SiteCopy.t("native.albumSleep", locale)
        else -> album
    }

    /**
     * 切专辑的起播曲（当前曲已在该专辑 → null；否则优先内置曲再退到首曲）
     */
    fun startIndex(tracks: List<MusicTrack>, album: String, current: Int): Int? {
        val inAlbum = tracks.indices.filter { tracks[it].album == album }
        if (inAlbum.isEmpty()) return null
        if (current in tracks.indices && tracks[current].album == album && current in inAlbum) return null
        return inAlbum.firstOrNull { tracks[it].bundled } ?: inAlbum.first()
    }
}
