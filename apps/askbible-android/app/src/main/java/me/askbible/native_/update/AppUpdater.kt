package me.askbible.native_.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.provider.Settings
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import me.askbible.native_.BuildConfig
import me.askbible.native_.data.AppUpdatePolicy
import me.askbible.native_.data.Endpoints
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * 站外分发（从下载页装的包）的自助更新。
 *
 * 只在 `web` 变体里生效（BuildConfig.SELF_UPDATE）——Play 版严禁自带下载安装逻辑，
 * 商店渠道的更新由 Play 自己推。真源是 deploy_android.py 每次发版写的
 * 桶根的 `version.json`（走当前 media 线路，见 Endpoints.kt）。
 *
 * 流程（JOSHUA 2026-12-02 定，D-296；2026-12-07 节流收口）：打开 App 发现新版 → 顶部一行小提示
 * 「发现新版 x · 14.3 MB，正在后台下载」→ 后台静默下载（不进通知栏），严格核对大小（= version.json 的 apkSize，
 * 且 ≤ [MAX_APK_BYTES]）和 sha256 → 下好后顶部提示「新版 x 已下载好 · 14.3 MB　立即更新」，点了才拉起系统安装器。
 * 后台自动检查按 6 小时节流；点「以后再说」对同版本持久化静默 24 小时（出现更新版本号或手动点击「检查更新」立即解除）。
 */
object AppUpdater {

    private const val TAG = "AppUpdater"
    val VERSION_URL: String get() = Endpoints.mediaBase + "/version.json"

    data class Info(
        val version: String,
        val versionCode: Int,
        val apkUrl: String,
        val notes: String,
        /** APK 字节数（deploy_android.py 写进 version.json）；0 = 老格式没写 */
        val apkSize: Long = 0L,
        /** APK 的 sha256 十六进制；空 = 老格式没写 */
        val apkSha256: String = "",
    )

    /** 安装包硬上限，与 .android-deploy.json 的 max_apk_mb（18）一致：超过就不下、不装 */
    const val MAX_APK_BYTES: Long = 18L * 1024 * 1024

    enum class Phase { IDLE, DOWNLOADING, READY }

    /** 后台下载阶段；UpdateGate 据此显示「正在后台下载」/「已下载好 · 立即更新」 */
    var phase by mutableStateOf(Phase.IDLE)
        private set
    /** 用户点了「以后再说」：本次运行不再提示，同时持久化记住跳过时间，24 小时内同版本不重复提示 */
    var bannerDismissed by mutableStateOf(false)
    private var readyFile: File? = null
    private var readyVersionCode: Int = 0

    fun formatSize(bytes: Long): String = String.format(java.util.Locale.US, "%.1f MB", bytes / 1024.0 / 1024.0)

    enum class CheckStatus {
        DISABLED,
        THROTTLED,
        SNOOZED,
        UP_TO_DATE,
        AVAILABLE,
        NETWORK_FAILED,
    }

    data class CheckOutcome(
        val status: CheckStatus,
        val info: Info? = null,
    )

    /** 全局可观察待装版本：后台自检与手动「检查更新」共用同一弹窗 */
    var pendingInfo by mutableStateOf<Info?>(null)

    private val bgScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private const val PREFS = "app_update"
    private const val KEY_LAST_CHECK = "last_check_at"
    private const val KEY_SNOOZED_VERSION_CODE = "snoozed_version_code"
    private const val KEY_SNOOZED_AT = "snoozed_at_ms"

    /** 启动或回前台时静默自检；若刚冷启动网络尚未就绪，6 秒后自动补检一次 */
    fun checkInBackground(context: Context) {
        if (!BuildConfig.SELF_UPDATE) return
        val appContext = context.applicationContext
        bgScope.launch {
            val out = checkOutcome(appContext, force = false)
            if (out.status == CheckStatus.NETWORK_FAILED) {
                delay(6_000L)
                checkOutcome(appContext, force = false)
            }
        }
    }

    /** 检查版本并更新 [pendingInfo]；`force = true` 用于用户手动点击「检查更新」。 */
    suspend fun checkOutcome(context: Context, force: Boolean = false): CheckOutcome {
        if (!BuildConfig.SELF_UPDATE) return CheckOutcome(CheckStatus.DISABLED)
        val outcome = withContext(Dispatchers.IO) {
            val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            if (AppUpdatePolicy.shouldThrottleAutoCheck(force, now, prefs.getLong(KEY_LAST_CHECK, 0L))) {
                return@withContext CheckOutcome(CheckStatus.THROTTLED)
            }

            val info = fetch() ?: run {
                Log.w(TAG, "version.json unreachable across all media candidates")
                return@withContext CheckOutcome(CheckStatus.NETWORK_FAILED)
            }
            prefs.edit().putLong(KEY_LAST_CHECK, now).apply()
            Log.i(TAG, "checked version.json: remote=${info.version}(${info.versionCode}) local=${BuildConfig.VERSION_NAME}(${BuildConfig.VERSION_CODE})")
            if (info.versionCode <= BuildConfig.VERSION_CODE) {
                if (prefs.contains(KEY_SNOOZED_VERSION_CODE) || prefs.contains(KEY_SNOOZED_AT)) {
                    prefs.edit().remove(KEY_SNOOZED_VERSION_CODE).remove(KEY_SNOOZED_AT).apply()
                }
                return@withContext CheckOutcome(CheckStatus.UP_TO_DATE, info)
            }
            if (force) {
                if (prefs.contains(KEY_SNOOZED_VERSION_CODE) || prefs.contains(KEY_SNOOZED_AT)) {
                    prefs.edit().remove(KEY_SNOOZED_VERSION_CODE).remove(KEY_SNOOZED_AT).apply()
                }
            } else {
                val snoozedVersion = prefs.getInt(KEY_SNOOZED_VERSION_CODE, 0)
                val snoozedAt = prefs.getLong(KEY_SNOOZED_AT, 0L)
                if (AppUpdatePolicy.isVersionSnoozed(
                        force = false,
                        remoteVersionCode = info.versionCode,
                        snoozedVersionCode = snoozedVersion,
                        snoozedAtMs = snoozedAt,
                        nowMs = now,
                    )
                ) {
                    Log.i(TAG, "version ${info.version}(${info.versionCode}) snoozed within 24h")
                    return@withContext CheckOutcome(CheckStatus.SNOOZED, info)
                }
            }
            CheckOutcome(CheckStatus.AVAILABLE, info)
        }
        withContext(Dispatchers.Main.immediate) {
            when (outcome.status) {
                CheckStatus.AVAILABLE -> {
                    bannerDismissed = false
                    pendingInfo = outcome.info
                    outcome.info?.let { startBackgroundDownload(context.applicationContext, it) }
                }
                CheckStatus.UP_TO_DATE -> {
                    pendingInfo = null
                    readyFile = null
                    readyVersionCode = 0
                    phase = Phase.IDLE
                }
                else -> {}
            }
        }
        return outcome
    }

    /** 返回比当前包新、且用户没在静默期里压掉的版本；没有就 null。 */
    suspend fun check(context: Context, force: Boolean = false): Info? {
        val out = checkOutcome(context, force)
        return if (out.status == CheckStatus.AVAILABLE) out.info else null
    }

    /** 「以后再说」：收起当前横幅并持久化记录版本号与时间，24 小时内不再自动提示同版本 */
    fun skip(context: Context, info: Info) {
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_SNOOZED_VERSION_CODE, info.versionCode)
            .putLong(KEY_SNOOZED_AT, System.currentTimeMillis())
            .apply()
        bannerDismissed = true
    }

    fun clearPending() {
        pendingInfo = null
    }

    private fun fetch(): Info? {
        val bust = System.currentTimeMillis() / 1000L
        val bases = LinkedHashSet<String>().apply {
            add(Endpoints.mediaBase)
            for (h in Endpoints.allHosts(Endpoints.Role.MEDIA)) add(h.trimEnd('/'))
        }
        for (base in bases) {
            val info = runCatching {
                val conn = (URL("$base/version.json?t=$bust").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 8000
                    useCaches = false
                    setRequestProperty("Cache-Control", "no-store, no-cache")
                }
                conn.use {
                    if (it.responseCode != 200) null
                    else {
                        val o = JSONObject(it.inputStream.bufferedReader().readText())
                        val url = o.optString("apkUrl")
                        if (url.isBlank()) null else Info(
                            version = o.optString("version"),
                            versionCode = o.optInt("versionCode"),
                            apkUrl = Endpoints.rebasedMedia(url),
                            notes = o.optString("notes"),
                            apkSize = o.optLong("apkSize", 0L),
                            apkSha256 = o.optString("apkSha256", ""),
                        )
                    }
                }
            }.getOrNull()
            if (info != null) return info
        }
        return null
    }

    private inline fun <T> HttpURLConnection.use(block: (HttpURLConnection) -> T): T =
        try { block(this) } finally { disconnect() }

    /** Android 8+ 装未知来源包要逐 App 授权；没授权先把用户送去开关页。 */
    fun needsInstallPermission(context: Context): Boolean =
        !context.packageManager.canRequestPackageInstalls()

    fun openInstallPermission(context: Context) {
        context.startActivity(
            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }

    private fun apkFile(context: Context, info: Info): File =
        File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "AskBible-${info.version}-${info.versionCode}.apk")

    /** 已下好的包是否完整：大小与 version.json 一致、不超上限、sha256 对得上 */
    private fun isValidApk(file: File, info: Info): Boolean {
        if (!file.isFile) return false
        val len = file.length()
        if (len <= 0L || len > MAX_APK_BYTES) return false
        if (info.apkSize > 0L && len != info.apkSize) return false
        if (info.apkSha256.isNotBlank()) {
            val md = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    md.update(buf, 0, n)
                }
            }
            val hex = md.digest().joinToString("") { "%02x".format(it) }
            if (!hex.equals(info.apkSha256, ignoreCase = true)) return false
        }
        return true
    }

    /**
     * 后台静默下载（自己用 HttpURLConnection 写文件，不走 DownloadManager，所以不进通知栏）。
     * 边下边数字节：超过 version.json 声明的大小或 [MAX_APK_BYTES] 立刻停下删掉；下完再核对大小和 sha256。
     * 失败不提示，下次打开再试。
     */
    fun startBackgroundDownload(context: Context, info: Info) {
        if (!BuildConfig.SELF_UPDATE || phase == Phase.DOWNLOADING) return
        if (phase == Phase.READY) {
            val existing = readyFile
            if (readyVersionCode == info.versionCode && existing != null && isValidApk(existing, info)) {
                return
            }
            readyFile = null
            readyVersionCode = 0
            phase = Phase.IDLE
        }
        if (info.apkSize > MAX_APK_BYTES) return // 声明就超上限：不下
        val target = apkFile(context, info)
        phase = Phase.DOWNLOADING
        bgScope.launch {
            val ok = withContext(Dispatchers.IO) {
                if (isValidApk(target, info)) return@withContext true
                target.parentFile?.mkdirs()
                // 清掉旧版本留下的包和半截包
                target.parentFile?.listFiles()?.forEach { f -> if (f.name.startsWith("AskBible-")) f.delete() }
                val part = File(target.parentFile, target.name + ".part")
                val limit = if (info.apkSize > 0L) info.apkSize else MAX_APK_BYTES
                val candidateUrls = LinkedHashSet<String>().apply {
                    add(info.apkUrl)
                    for (host in Endpoints.allHosts(Endpoints.Role.MEDIA)) {
                        for (known in Endpoints.allHosts(Endpoints.Role.MEDIA)) {
                            if (info.apkUrl.startsWith(known)) {
                                add(host + info.apkUrl.substring(known.length))
                            }
                        }
                    }
                }
                var downloadedOk = false
                for (dlUrl in candidateUrls) {
                    part.delete()
                    val attemptOk = runCatching {
                        Log.i(TAG, "downloading APK ${info.version} from $dlUrl")
                        val conn = (URL(dlUrl).openConnection() as HttpURLConnection).apply {
                            connectTimeout = 15_000
                            readTimeout = 45_000
                            useCaches = false
                        }
                        conn.use { c ->
                            if (c.responseCode != 200) return@runCatching false
                            val declared = c.contentLengthLong
                            if (declared > 0L && (declared > MAX_APK_BYTES || (info.apkSize > 0L && declared != info.apkSize))) {
                                return@runCatching false
                            }
                            var total = 0L
                            c.inputStream.use { input ->
                                part.outputStream().use { out ->
                                    val buf = ByteArray(64 * 1024)
                                    while (true) {
                                        val n = input.read(buf)
                                        if (n <= 0) break
                                        total += n
                                        if (total > limit) return@runCatching false
                                        out.write(buf, 0, n)
                                    }
                                }
                            }
                            part.renameTo(target) && isValidApk(target, info)
                        }
                    }.getOrDefault(false)
                    if (attemptOk) {
                        downloadedOk = true
                        Log.i(TAG, "APK ${info.version} verified and ready to install")
                        break
                    }
                }
                part.delete()
                if (!downloadedOk) target.delete()
                downloadedOk
            }
            readyFile = if (ok) target else null
            readyVersionCode = if (ok) info.versionCode else 0
            phase = if (ok) Phase.READY else Phase.IDLE
        }
    }

    /** 「立即更新」：包已下好且核对通过才拉起系统安装器 */
    fun installReady(context: Context): Boolean {
        val info = pendingInfo ?: return false
        val file = readyFile ?: return false
        if (!isValidApk(file, info)) {
            readyFile = null
            readyVersionCode = 0
            phase = Phase.IDLE
            return false
        }
        install(context, file)
        return true
    }

    private fun install(context: Context, apk: File) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", apk)
        context.startActivity(
            Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }
}
