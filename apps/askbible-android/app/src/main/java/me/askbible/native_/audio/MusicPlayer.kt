package me.askbible.native_.audio

import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.SiteCopy
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.MediaSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import me.askbible.native_.data.AppPackStore
import me.askbible.native_.data.MusicAlbumRules
import me.askbible.native_.data.MusicAudioSource
import me.askbible.native_.data.MusicCatalog
import me.askbible.native_.data.MusicRepeatMode
import me.askbible.native_.data.MusicShuffleBag
import me.askbible.native_.data.MusicShuffleBagState
import me.askbible.native_.data.MusicTrack
import me.askbible.native_.data.MusicResumeState
import org.json.JSONObject

/**
 * 音乐页播放器（ExoPlayer）。与 iOS 的 MusicPlayer 对等：曲库 MusicCatalog（内置 5 首 + R2 点播），
 * 队列 = 当前专辑全部曲目；专辑规则见 MusicAlbumRules（与 RN useMusicHomeAlbum 一致）。
 *
 * 与整章朗读的 ChapterAudioPlayer 是两个独立播放器，互斥靠 onWillPlay 由 RootScreen 接线；
 * 各自一个 MediaSession（id 不同），系统媒体控制显示最近活跃的那个。
 */
class MusicPlayer(context: Context, private val scope: CoroutineScope) {
    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("music-playback", Context.MODE_PRIVATE)
    private var restoreOnOpen = false
    private var lastSaveAt = 0L

    var catalogTracks: List<MusicTrack> = loadPackTracks() ?: MusicCatalog.tracks; private set
    var album by mutableStateOf(MusicCatalog.DEFAULT_ALBUM); private set
    /** 当前曲在 `catalogTracks` 里的下标 */
    var trackIndex by mutableStateOf(0); private set
    var isPlaying by mutableStateOf(false); private set
    var isLoading by mutableStateOf(false); private set
    var currentTime by mutableStateOf(0.0); private set
    var duration by mutableStateOf(0.0); private set
    var errorMessage by mutableStateOf<String?>(null); private set
    var repeatMode by mutableStateOf(MusicRepeatMode.ALL); private set
    var sleepDeadlineMs by mutableStateOf<Long?>(null); private set
    /** 用户选的睡眠档位（0 = 未设），切专辑的联动规则要看它 */
    private var sleepMinutes = 0
    private var sleepJob: Job? = null

    /** 开播前先让别的播放器（整章朗读）停下 */
    var onWillPlay: (() -> Unit)? = null

    private var loadedId: String? = null
    private var wantsPlayback = false
    /** 被系统「永久」夺走焦点而停的（还想播）：外部声音停了 / 回前台就续播 */
    private var focusLost = false
    private var gain = 1f
    /** 读经朗读在放时音乐压到 30%（Josh 2026-09-11「读圣经时音乐降到主线程的 30%」） */
    private var ducked = false
    private val effectiveGain: Float get() = if (ducked) gain * 0.3f else gain

    /** 读经朗读开始 / 结束时由壳调用：压低或还原音乐音量 */
    fun setDucked(on: Boolean) {
        if (ducked == on) return
        ducked = on
        player.volume = effectiveGain
    }
    private var ticker: Job? = null

    private val player: ExoPlayer = ExoPlayer.Builder(context)
        .setLoadControl(AudioFastStart.loadControl())
        .setMediaSourceFactory(
            // DefaultDataSource + SimpleCache 同时认 asset:///（内置曲）与 http(s)（R2 / Hymn Commons）
            AudioFastStart.mediaSourceFactory(context, MusicAudioSource.USER_AGENT)
        )
        .build()

    private val mediaSession = PlaybackSessions.createSession(context, player, "music")
        .also { PlaybackSessions.register(it) { wantsPlayback } }

    init {
        val defaultAlbum = MusicCatalog.DEFAULT_ALBUM
        val quietIds = albumTrackIds(defaultAlbum)
        val pickedId = advanceShuffleBag(defaultAlbum, quietIds, wrap = true)
        val pickedIndex = indexForTrackId(pickedId)
            ?: catalogTracks.indexOfFirst { it.album == defaultAlbum }.takeIf { it >= 0 }
            ?: 0
        album = defaultAlbum
        trackIndex = pickedIndex
        repeatMode = MusicAlbumRules.defaultRepeatMode(defaultAlbum) ?: MusicRepeatMode.ALL
        gain = MusicAlbumRules.defaultGain(defaultAlbum)
        currentTime = 0.0
        restoreOnOpen = false
        prefs.edit().remove(MusicResumeState.STORAGE_KEY).apply()
        player.setAudioAttributes(
            AudioAttributes.Builder()
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .setUsage(C.USAGE_MEDIA)
                .build(),
            true
        )
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                this@MusicPlayer.isPlaying = playing
            }

            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
                if (playWhenReady) focusLost = false
                else if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS && wantsPlayback) focusLost = true
                // Lock-screen controls go directly through MediaSession/ExoPlayer.
                if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST ||
                    reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY) {
                    wantsPlayback = playWhenReady
                    saveResume()
                }
            }

            override fun onPlaybackStateChanged(state: Int) {
                this@MusicPlayer.isLoading = state == Player.STATE_BUFFERING
                if (state == Player.STATE_READY && this@MusicPlayer.duration <= 0) {
                    val d = player.duration
                    if (d > 0) this@MusicPlayer.duration = d / 1000.0
                    if (duration > 0 && currentTime >= duration) seekTo(0.0)
                }
                if (state == Player.STATE_ENDED) onEnded()
            }

            override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                this@MusicPlayer.errorMessage = error.errorCodeName
                this@MusicPlayer.isPlaying = false
            }
        })
    }

    // ---- 队列 ----

    /** 当前专辑的全部曲目（全曲库下标） */
    val queue: List<Int> get() = catalogTracks.indices.filter { catalogTracks[it].album == album }

    private fun albumTrackIds(targetAlbum: String): List<String> =
        catalogTracks.filter { it.album == targetAlbum }.map { it.id }

    private fun indexForTrackId(id: String?): Int? =
        id?.let { want -> catalogTracks.indexOfFirst { it.id == want }.takeIf { it >= 0 } }

    private fun loadPackTracks(): List<MusicTrack>? = runCatching {
        val raw = AppPackStore.openFile(appContext, "api-static/music-companion.json")
            ?.stream?.bufferedReader()?.use { it.readText() } ?: return null
        val arr = JSONObject(raw).optJSONArray("audioTracks") ?: return null
        val list = ArrayList<MusicTrack>(arr.length())
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val id = o.optString("id", "").trim()
            val src = o.optString("src", "").trim()
            if (id.isEmpty() || src.isEmpty()) continue
            val (titleZh, titleEn) = when (val tVal = o.opt("title")) {
                is JSONObject -> Pair(
                    tVal.optString("zh-CN", "").trim().ifEmpty { tVal.optString("en", "").trim() },
                    tVal.optString("en", "").trim().ifEmpty { tVal.optString("zh-CN", "").trim() },
                )
                is String -> Pair(tVal.trim(), tVal.trim())
                else -> Pair(id, id)
            }
            val artistStr = when (val aVal = o.opt("artist")) {
                is JSONObject -> aVal.optString("zh-CN", "").trim().ifEmpty { aVal.optString("en", "").trim() }
                is String -> aVal.trim()
                else -> ""
            }
            val tags = o.optJSONArray("tags")
            val rawTag = tags?.optString(0, "")?.trim() ?: ""
            val rawRemark = o.optString("remark", "")
                .removePrefix("专辑：").removePrefix("专辑:").trim()
            val albumName = MusicAlbumRules.normalize(rawTag.ifEmpty { rawRemark })
            list.add(
                MusicTrack(
                    id = id,
                    title = titleZh.ifEmpty { id },
                    titleEn = titleEn.ifEmpty { titleZh.ifEmpty { id } },
                    artist = artistStr,
                    album = albumName,
                    src = src,
                    durationSec = maxOf(0, o.optInt("durationSec", 0)),
                    bundled = o.optBoolean("bundled", false),
                )
            )
        }
        list.takeIf { it.isNotEmpty() }
    }.getOrNull()

    /** 热更包切换后刷新原生曲库（保留正在播放中的直传曲目不中断） */
    fun reloadCatalogFromPack() {
        val currentTrack = track
        val next = (loadPackTracks() ?: MusicCatalog.tracks).toMutableList()
        val activeId = loadedId ?: currentTrack?.id
        if (activeId != null) {
            val idx = next.indexOfFirst { it.id == activeId }
            if (idx >= 0) {
                catalogTracks = next
                trackIndex = idx
                return
            }
            if (currentTrack != null) {
                next.add(currentTrack)
                catalogTracks = next
                trackIndex = next.lastIndex
                return
            }
        }
        catalogTracks = next
        if (trackIndex !in catalogTracks.indices) {
            trackIndex = catalogTracks.indexOfFirst { it.album == album }.takeIf { it >= 0 } ?: 0
        }
    }

    private fun readShuffleState(): MusicShuffleBagState =
        MusicShuffleBagState.decode(prefs.getString(MusicShuffleBagState.STORAGE_KEY, null))

    private fun writeShuffleState(state: MusicShuffleBagState) {
        prefs.edit().putString(MusicShuffleBagState.STORAGE_KEY, state.encode()).apply()
    }

    private fun advanceShuffleBag(targetAlbum: String, trackIds: List<String>, wrap: Boolean): String? {
        val key = MusicAlbumRules.normalize(targetAlbum)
        val state = readShuffleState()
        val result = MusicShuffleBag.advance(trackIds, state.albums[key], wrap = wrap)
        state.albums[key] = result.entry
        writeShuffleState(state)
        return result.trackId
    }

    private fun retreatShuffleBag(targetAlbum: String, trackIds: List<String>): String? {
        val key = MusicAlbumRules.normalize(targetAlbum)
        val state = readShuffleState()
        val result = MusicShuffleBag.retreat(trackIds, state.albums[key])
        state.albums[key] = result.entry
        writeShuffleState(state)
        return result.trackId
    }

    private fun syncSelectedInShuffleBag(targetAlbum: String, trackIds: List<String>, selectedId: String) {
        val key = MusicAlbumRules.normalize(targetAlbum)
        val state = readShuffleState()
        state.albums[key] = MusicShuffleBag.syncSelected(trackIds, state.albums[key], selectedId)
        writeShuffleState(state)
    }

    private fun peekNextInShuffleBag(targetAlbum: String, trackIds: List<String>): String? {
        val key = MusicAlbumRules.normalize(targetAlbum)
        val state = readShuffleState()
        return MusicShuffleBag.peekNext(trackIds, state.albums[key])
    }

    val track: MusicTrack? get() = catalogTracks.getOrNull(trackIndex)

    val nextTrack: MusicTrack?
        get() = indexForTrackId(peekNextInShuffleBag(album, albumTrackIds(album)))?.let { catalogTracks[it] }

    /** 还没探到真实时长前先用曲库元数据，进度条右侧不闪「—:—」 */
    val displayDuration: Double get() = if (duration > 0) duration else (track?.durationSec ?: 0).toDouble()

    val progress: Double get() {
        val d = displayDuration
        return if (d > 0) (currentTime / d).coerceIn(0.0, 1.0) else 0.0
    }

    // ---- 专辑 ----

    /**
     * 切专辑（RN useMusicHomeAlbum.selectAlbum）：换循环模式、联动睡眠定时、换音量、
     * 跳到该专辑起播曲；正在播就接着播，不然停在暂停态。
     */
    fun selectAlbum(raw: String) {
        val next = MusicAlbumRules.normalize(raw)
        if (next == album) return
        album = next
        MusicAlbumRules.defaultRepeatMode(next)?.let { repeatMode = it }
        gain = MusicAlbumRules.defaultGain(next)
        player.volume = effectiveGain
        if (track?.album == next) return
        val ids = albumTrackIds(next)
        val pickedId = advanceShuffleBag(next, ids, wrap = true)
        val idx = indexForTrackId(pickedId) ?: queue.firstOrNull()
        if (idx != null) play(idx, isPlaying || wantsPlayback)
    }

    // ---- 传输 ----

    /**
     * 音乐页播放键（RN resolveMusicPageToggleAction）：
     * 正在播且当前曲就在选中专辑 → 暂停；否则在选中专辑里起播（当前曲在专辑内就接着它）。
     */
    fun toggle() {
        val t = track
        if ((isPlaying || wantsPlayback) && t?.album == album) { pause(); return }
        if (t != null && t.album == album) {
            if (loadedId == t.id) resume() else play(trackIndex, true)
            return
        }
        val ids = albumTrackIds(album)
        val pickedId = advanceShuffleBag(album, ids, wrap = true)
        val idx = indexForTrackId(pickedId) ?: queue.firstOrNull()
        if (idx != null) play(idx, true)
    }

    fun next() {
        val ids = albumTrackIds(album)
        if (ids.size <= 1) { seekTo(0.0); return }
        val nextId = advanceShuffleBag(album, ids, wrap = true)
        val n = indexForTrackId(nextId) ?: run { seekTo(0.0); return }
        play(n, isPlaying || wantsPlayback)
    }

    fun previous() {
        // 与常见播放器一致：播过 3 秒先回本曲开头
        if (currentTime > 3) { seekTo(0.0); return }
        val ids = albumTrackIds(album)
        if (ids.size <= 1) { seekTo(0.0); return }
        val prevId = retreatShuffleBag(album, ids)
        val p = indexForTrackId(prevId) ?: run { seekTo(0.0); return }
        play(p, isPlaying || wantsPlayback)
    }

    fun select(index: Int) {
        val target = catalogTracks.getOrNull(index) ?: return
        album = MusicAlbumRules.normalize(target.album)
        syncSelectedInShuffleBag(album, albumTrackIds(album), target.id)
        play(index, true)
    }

    /** 供统一内核直传任意曲目 URL/元数据时直接播放（新歌/新专辑无需发原生版即可上线） */
    fun playDirect(url: String, title: String = "", artist: String = "", album: String? = null, trackId: String? = null) {
        val resolvedAlbum = MusicAlbumRules.normalize(album ?: this.album)
        val cleanId = trackId?.trim()?.takeIf { it.isNotEmpty() } ?: "direct-${kotlin.math.abs(url.hashCode())}"
        val finalTitle = title.trim().ifEmpty { track?.localizedTitle ?: "AskBible" }
        val existingIdx = catalogTracks.indexOfFirst { it.id == cleanId }
        if (existingIdx >= 0 && catalogTracks[existingIdx].src == url) {
            select(existingIdx)
            return
        }
        val item = MusicTrack(
            id = cleanId,
            title = finalTitle,
            titleEn = finalTitle,
            artist = artist.trim(),
            album = resolvedAlbum,
            src = url,
            durationSec = 0,
            bundled = false,
        )
        val next = catalogTracks.toMutableList()
        if (existingIdx >= 0) {
            next[existingIdx] = item
            catalogTracks = next
            loadedId = null
            select(existingIdx)
        } else {
            next.add(item)
            catalogTracks = next
            select(next.lastIndex)
        }
    }

    fun toggleRepeatOne() { repeatMode = if (repeatMode == MusicRepeatMode.ONE) MusicRepeatMode.OFF else MusicRepeatMode.ONE; saveResume() }
    fun toggleRepeatAll() { repeatMode = if (repeatMode == MusicRepeatMode.ALL) MusicRepeatMode.OFF else MusicRepeatMode.ALL; saveResume() }

    /** 装载并（可选）起播某一首 */
    fun play(index: Int, autoPlay: Boolean) {
        val t = catalogTracks.getOrNull(index) ?: return
        val position = if (index == trackIndex) currentTime else 0.0
        trackIndex = index
        if (loadedId != t.id) load(t, position)
        if (autoPlay) resume()
        else { wantsPlayback = false; player.playWhenReady = false; saveResume() }
    }

    private fun load(t: MusicTrack, position: Double = currentTime) {
        loadedId = t.id
        errorMessage = null
        currentTime = MusicResumeState.position(position, 0.0)
        duration = 0.0
        val uri = MusicAudioSource.uri(t)
        if (uri == null) {
            errorMessage = SiteCopy.t("native.trackNoSource")
            player.stop(); player.clearMediaItems()
            return
        }
        player.setMediaItem(
            MediaItem.Builder()
                .setUri(uri)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(t.localizedTitle)
                        .setArtist(t.artist.ifEmpty { when (AppLocale.current) { AppLocale.EN -> "AskBible"; AppLocale.ZH_TW -> "尋到"; AppLocale.ZH_CN -> "寻到" } })
                        .setAlbumTitle(t.album)
                        .build())
                .build(),
            (currentTime * 1000).toLong()
        )
        player.volume = effectiveGain
        player.prepare()
        startTicker()
        nextTrack?.takeIf { !it.bundled }?.let { nxt ->
            AudioFastStart.prefetchHead(appContext, MusicAudioSource.uri(nxt), MusicAudioSource.USER_AGENT)
        }
    }

    /** 播完一首：单曲循环回头；整专辑循环洗牌推进（跨轮不连重）；不循环则洗牌到袋尾停下 */
    private fun onEnded() {
        when (repeatMode) {
            MusicRepeatMode.ONE -> { seekTo(0.0); resume() }
            MusicRepeatMode.ALL -> {
                val nextId = advanceShuffleBag(album, albumTrackIds(album), wrap = true)
                val n = indexForTrackId(nextId)
                if (n != null) play(n, true) else { seekTo(0.0); resume() }
            }
            MusicRepeatMode.OFF -> {
                val nextId = advanceShuffleBag(album, albumTrackIds(album), wrap = false)
                val n = indexForTrackId(nextId)
                if (n != null) play(n, true)
                else { wantsPlayback = false; currentTime = duration; saveResume() }
            }
        }
    }

    fun resume() {
        if (loadedId == null) { track?.let { load(it) } ?: return }
        wantsPlayback = true
        onWillPlay?.invoke()
        PlaybackSessions.ensureStarted(appContext)
        player.volume = effectiveGain
        player.playWhenReady = true
        saveResume()
    }

    fun restorePlaybackIfNeeded() {
        if (!restoreOnOpen) return
        restoreOnOpen = false
        resume()
    }

    fun saveResume() {
        val t = track ?: return
        val saved = MusicResumeState(t.id, currentTime, repeatMode.raw, wantsPlayback, sleepDeadlineMs?.div(1000.0))
        prefs.edit().putString(MusicResumeState.STORAGE_KEY, saved.encode()).apply()
        lastSaveAt = android.os.SystemClock.elapsedRealtime()
    }

    fun pause() {
        wantsPlayback = false
        focusLost = false
        player.playWhenReady = false
        if (loadedId != null) currentTime = player.currentPosition / 1000.0
        saveResume()
    }

    /** 外部声音停了 / 回到前台：永久失焦停掉的、还想播的，叫回来（RN recoverMusicPlaybackAfterBackground） */
    fun recoverAfterInterruption() {
        if (!focusLost || !wantsPlayback || isPlaying) return
        if (AudioInterruptionMonitor.callLike || AudioInterruptionMonitor.foreignAudioActive) return
        focusLost = false
        resume()
    }

    fun seekRatio(ratio: Double) {
        val d = displayDuration
        if (d <= 0) return
        seekTo(ratio.coerceIn(0.0, 1.0) * d)
    }

    fun seekTo(seconds: Double) {
        if (!seconds.isFinite()) return
        val d = displayDuration
        val clamped = if (d > 0) seconds.coerceIn(0.0, d) else maxOf(0.0, seconds)
        player.seekTo((clamped * 1000).toLong())
        currentTime = clamped
        saveResume()
    }

    // ---- 睡眠定时（与 ChapterAudioPlayer 同一套：到期只暂停） ----

    fun setSleepTimer(minutes: Int?) {
        sleepJob?.cancel(); sleepJob = null
        if (minutes == null || minutes <= 0) { sleepMinutes = 0; sleepDeadlineMs = null; saveResume(); return }
        scheduleSleepTimer(System.currentTimeMillis() + minutes * 60_000L)
        saveResume()
    }

    private fun scheduleSleepTimer(deadline: Long) {
        sleepMinutes = maxOf(1, kotlin.math.ceil((deadline - System.currentTimeMillis()) / 60_000.0).toInt())
        sleepDeadlineMs = deadline
        sleepJob = scope.launch(Dispatchers.Main) {
            delay(deadline - System.currentTimeMillis())
            sleepDeadlineMs = null
            sleepMinutes = 0
            pause()
        }
    }

    val sleepRemainingLabel: String?
        get() {
            val d = sleepDeadlineMs ?: return null
            val s = ((d - System.currentTimeMillis()) / 1000).coerceAtLeast(0)
            return "%d:%02d".format(s / 60, s % 60)
        }

    /** ExoPlayer 没有 addPeriodicTimeObserver，用协程轮询（间隔与 iOS 一致） */
    private fun startTicker() {
        ticker?.cancel()
        ticker = scope.launch(Dispatchers.Main) {
            while (true) {
                currentTime = player.currentPosition / 1000.0
                if (duration <= 0 && player.duration > 0) duration = player.duration / 1000.0
                if (android.os.SystemClock.elapsedRealtime() - lastSaveAt >= 2000) saveResume()
                delay(250)
            }
        }
    }

    fun release() {
        saveResume()
        sleepJob?.cancel()
        ticker?.cancel()
        PlaybackSessions.unregister(mediaSession)
        mediaSession.release()
        player.release()
    }
}
