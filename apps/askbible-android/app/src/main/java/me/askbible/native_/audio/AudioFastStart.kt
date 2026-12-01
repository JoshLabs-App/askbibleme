package me.askbible.native_.audio

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheKeyFactory
import androidx.media3.datasource.cache.CacheWriter
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.LoadControl
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import me.askbible.native_.data.Endpoints
import java.io.File
import java.util.Collections

/**
 * 原生音频极速起播与本地分片磁盘缓存底座：
 * 1. 首响缓冲阈值从 ExoPlayer 默认 2500ms 压至 450ms（重缓冲 1500ms），冷流起播减少约 1.8–2.0s 等待；
 * 2. 全局单例 256MB LRU SimpleCache，支持 HTTP 206 分片落盘与跨候选域（media.askbible.me / r2.dev）共享同一缓存键；
 * 3. 轻量首段预热（prefetchHead）：后台预拉下一首/下一章/下一句金句前 128KB 进磁盘缓存，换曲/换句 0ms 秒响。
 */
@OptIn(UnstableApi::class)
object AudioFastStart {
    private const val MAX_CACHE_BYTES = 256L * 1024L * 1024L
    private const val DEFAULT_PREFETCH_BYTES = 131_072L
    private const val CONNECT_TIMEOUT_MS = 8_000
    private const val READ_TIMEOUT_MS = 12_000

    @Volatile
    private var simpleCache: SimpleCache? = null
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val inFlightPrefetch = Collections.synchronizedSet(HashSet<String>())

    /** R2 多候选域指向同一桶，按对象路径归一缓存键，换线不丢已缓存分片 */
    private val cacheKeyFactory = CacheKeyFactory { dataSpec: DataSpec ->
        val raw = dataSpec.key ?: dataSpec.uri.toString()
        for (host in Endpoints.allHosts(Endpoints.Role.MEDIA)) {
            if (raw.startsWith(host)) {
                return@CacheKeyFactory "r2-media://" + raw.substring(host.length)
            }
        }
        raw
    }

    private fun cache(context: Context): SimpleCache {
        simpleCache?.let { return it }
        return synchronized(this) {
            simpleCache?.let { return@synchronized it }
            val appCtx = context.applicationContext
            val dir = File(appCtx.cacheDir, "askbible-audio-cache")
            SimpleCache(
                dir,
                LeastRecentlyUsedCacheEvictor(MAX_CACHE_BYTES),
                StandaloneDatabaseProvider(appCtx),
            ).also { simpleCache = it }
        }
    }

    fun loadControl(): LoadControl =
        DefaultLoadControl.Builder()
            .setBufferDurationsMs(
                /* minBufferMs = */ 15_000,
                /* maxBufferMs = */ 45_000,
                /* bufferForPlaybackMs = */ 450,
                /* bufferForPlaybackAfterRebufferMs = */ 1_500,
            )
            .build()

    private fun cacheDataSourceFactory(context: Context, userAgent: String): CacheDataSource.Factory {
        val appCtx = context.applicationContext
        val httpFactory = DefaultHttpDataSource.Factory()
            .setUserAgent(userAgent)
            .setConnectTimeoutMs(CONNECT_TIMEOUT_MS)
            .setReadTimeoutMs(READ_TIMEOUT_MS)
            .setAllowCrossProtocolRedirects(true)
        val upstreamFactory = DefaultDataSource.Factory(appCtx, httpFactory)
        return CacheDataSource.Factory()
            .setCache(cache(appCtx))
            .setCacheKeyFactory(cacheKeyFactory)
            .setUpstreamDataSourceFactory(upstreamFactory)
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
    }

    fun mediaSourceFactory(context: Context, userAgent: String): DefaultMediaSourceFactory =
        DefaultMediaSourceFactory(cacheDataSourceFactory(context, userAgent))

    /**
     * 后台静默预拉远程音频首段（默认 128KB；金句等小文件会自动在 EOF 处提前结束）。
     * 对 `asset:///` 或 `file://` 本地地址直接跳过。
     */
    fun prefetchHead(
        context: Context,
        url: String?,
        userAgent: String = "AskBible.me/1.0 (Android ExoPlayer)",
        maxBytes: Long = DEFAULT_PREFETCH_BYTES,
    ) {
        val target = url?.trim().orEmpty()
        if (!target.startsWith("https://") && !target.startsWith("http://")) return
        if (!inFlightPrefetch.add(target)) return
        val appCtx = context.applicationContext
        ioScope.launch {
            try {
                val ds = cacheDataSourceFactory(appCtx, userAgent).createDataSource()
                val spec = DataSpec.Builder()
                    .setUri(Uri.parse(target))
                    .setPosition(0)
                    .setLength(maxBytes)
                    .build()
                CacheWriter(ds, spec, null, null).cache()
            } catch (_: Throwable) {
                // 预热失败完全静默，不影响正式播放
            } finally {
                inFlightPrefetch.remove(target)
            }
        }
    }
}
