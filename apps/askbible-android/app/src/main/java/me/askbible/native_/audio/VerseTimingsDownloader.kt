package me.askbible.native_.audio

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import me.askbible.native_.data.Endpoints
import me.askbible.native_.data.SQLiteDownload
import java.io.File
import java.util.concurrent.CopyOnWriteArrayList

/**
 * 整章朗读逐节时间轴库（`verse-timings.sqlite`）首次播放按需下载器。
 * 安装包不再随包内置 6.5MB 时间轴库；用户第一次点击播放时显示「首次准备资料中…」，
 * 后台静默拉取至 `filesDir/verse-timings.sqlite`，完成后永久离线 0ms 可用。
 */
object VerseTimingsDownloader {
    private val R2_URL: String get() = Endpoints.mediaBase + "/bible/verse-timings.sqlite"

    sealed class State {
        object Idle : State()
        data class Downloading(val progress: Double) : State()
        object Done : State()
        data class Failed(val message: String) : State()
    }

    var state: State by mutableStateOf(State.Idle)
        private set

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var job: Job? = null
    private val readyCallbacks = CopyOnWriteArrayList<() -> Unit>()

    fun localFile(context: Context): File = File(context.applicationContext.filesDir, "verse-timings.sqlite")

    fun isInstalled(context: Context): Boolean = SQLiteDownload.isComplete(localFile(context))

    fun download(context: Context, onReady: (() -> Unit)? = null) {
        val app = context.applicationContext
        if (isInstalled(app)) {
            state = State.Done
            onReady?.invoke()
            return
        }
        if (onReady != null) readyCallbacks.add(onReady)
        if (job?.isActive == true) return
        state = State.Downloading(0.0)
        job = scope.launch {
            val dest = localFile(app)
            try {
                SQLiteDownload.install(R2_URL, dest) { progress ->
                    state = State.Downloading(progress)
                }
                withContext(Dispatchers.Main.immediate) {
                    state = State.Done
                    val cbs = readyCallbacks.toList()
                    readyCallbacks.clear()
                    cbs.forEach { runCatching { it() } }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main.immediate) {
                    state = State.Failed(e.message ?: "download failed")
                    readyCallbacks.clear()
                }
            }
        }
    }
}
