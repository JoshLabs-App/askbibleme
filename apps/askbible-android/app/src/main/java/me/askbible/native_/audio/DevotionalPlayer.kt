package me.askbible.native_.audio

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.MediaSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import me.askbible.native_.data.MusicAudioSource

/**
 * 每日灵修朗读：一次一篇，mp3 直接取 befaithful.net（DECISIONS D-6）。
 * 人声，和整章朗读 / 金句互斥（壳里 onWillPlay 接线）；自己持有音频焦点，挂 MediaSession 出锁屏控件、保住后台。
 */
class DevotionalPlayer(context: Context, private val scope: CoroutineScope) {
    private val appContext = context.applicationContext
    var isPlaying by mutableStateOf(false); private set
    var isLoading by mutableStateOf(false); private set
    var wantsPlayback by mutableStateOf(false); private set
    var failed by mutableStateOf(false); private set
    /** 当前装载的是哪一篇（md），界面据此判断播放条属不属于正在看的那天 */
    var currentKey by mutableStateOf<String?>(null); private set
    var positionMs by mutableStateOf(0L); private set
    var durationMs by mutableStateOf(0L); private set

    var onWillPlay: (() -> Unit)? = null
    var onStopped: (() -> Unit)? = null

    private var focusLost = false

    private val player: ExoPlayer = ExoPlayer.Builder(context)
        .setLoadControl(AudioFastStart.loadControl())
        .setMediaSourceFactory(
            AudioFastStart.mediaSourceFactory(context, MusicAudioSource.USER_AGENT)
        )
        .build()
    private val mediaSession = PlaybackSessions.createSession(context, player, "devotional")
        .also { PlaybackSessions.register(it) { wantsPlayback } }
    private var ticker: Job? = null
    private var sleepJob: Job? = null

    init {
        player.setWakeMode(C.WAKE_MODE_NETWORK)
        player.setAudioAttributes(
            AudioAttributes.Builder().setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).setUsage(C.USAGE_MEDIA).build(),
            true
        )
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                isPlaying = playing
                if (playing) startTicker() else { tick(); if (!wantsPlayback) onStopped?.invoke() }
            }
            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
                if (playWhenReady) {
                    focusLost = false
                } else if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS && wantsPlayback) {
                    focusLost = true
                }
                if (reason == Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST ||
                    reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY) {
                    wantsPlayback = playWhenReady
                    if (!playWhenReady) onStopped?.invoke()
                }
            }
            override fun onPlaybackStateChanged(state: Int) {
                isLoading = state == Player.STATE_BUFFERING
                if (state == Player.STATE_READY) durationMs = player.duration.coerceAtLeast(0)
                if (state == Player.STATE_ENDED) {
                    wantsPlayback = false
                    focusLost = false
                    player.playWhenReady = false
                    player.seekTo(0)
                    tick()
                    onStopped?.invoke()
                }
            }
            override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                // 对方网站改了路径或打不开：只停音频，文字照常能读
                failed = true; isPlaying = false; isLoading = false; wantsPlayback = false; focusLost = false
                player.playWhenReady = false
                onStopped?.invoke()
            }
        })
    }

    /** 点播放：同一篇就续播，换了一篇从头 */
    fun play(key: String, url: String, title: String, artist: String? = null) {
        wantsPlayback = true
        focusLost = false
        onWillPlay?.invoke()
        val needPrepare = currentKey != key || failed || player.playbackState == Player.STATE_IDLE
        if (currentKey != key) {
            currentKey = key; failed = false; positionMs = 0; durationMs = 0
            val resolvedArtist = artist?.takeIf { it.isNotBlank() }
                ?: me.askbible.native_.data.AppLocale.current.zh(me.askbible.native_.data.SolidJoys.TITLE)
            player.setMediaItem(
                MediaItem.Builder().setUri(url)
                    .setMediaMetadata(MediaMetadata.Builder().setTitle(title).setArtist(resolvedArtist).build())
                    .build()
            )
        }
        if (needPrepare) {
            failed = false
            isLoading = true
            player.prepare()
        }
        player.playWhenReady = true
        PlaybackSessions.ensureStarted(appContext)
    }

    fun pause() {
        wantsPlayback = false
        focusLost = false
        player.playWhenReady = false
        onStopped?.invoke()
    }

    fun recoverAfterInterruption() {
        if (!focusLost || !wantsPlayback || isPlaying) return
        if (AudioInterruptionMonitor.callLike || AudioInterruptionMonitor.foreignAudioActive) return
        focusLost = false
        if (player.playbackState == Player.STATE_IDLE) player.prepare()
        player.playWhenReady = true
    }

    fun seekTo(ms: Long) { player.seekTo(ms.coerceIn(0, maxOf(durationMs, 0))); tick() }

    fun stop() {
        wantsPlayback = false
        focusLost = false
        player.playWhenReady = false
        player.stop()
        player.clearMediaItems()
        currentKey = null; isPlaying = false; isLoading = false; positionMs = 0; durationMs = 0
        onStopped?.invoke()
    }

    private fun tick() {
        positionMs = player.currentPosition.coerceAtLeast(0)
        if (player.duration > 0) durationMs = player.duration
    }

    private fun startTicker() {
        ticker?.cancel()
        ticker = scope.launch { while (isActive && player.isPlaying) { tick(); delay(500) } }
    }

    fun setSleepTimer(minutes: Int?) {
        sleepJob?.cancel(); sleepJob = null
        if (minutes != null && minutes > 0) sleepJob = scope.launch {
            delay(minutes * 60_000L)
            pause()
        }
    }

    fun release() {
        sleepJob?.cancel()
        ticker?.cancel()
        PlaybackSessions.unregister(mediaSession)
        mediaSession.release()
        player.release()
    }
}
