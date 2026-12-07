package me.askbible.native_.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.util.Log
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import me.askbible.native_.BuildConfig
import me.askbible.native_.data.SiblingVersionRules
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

/**
 * 探索页「系列软件」Android 原生能力：
 * 1. 查询兄弟 App 本机安装状态与 versionCode（靠 Manifest `<queries>` 合规查询）；
 * 2. 拉取各 App 线上 `version.json` 对比是否可更新；
 * 3. 仅官网直装版（`BuildConfig.SELF_UPDATE == true`）提供应用内下载、校验并唤起系统安装器；
 *    Google Play 版（`SELF_UPDATE == false`）绝不触碰下载与安装权限，由前端走合规外链。
 */
object SiblingAppManager {

    private const val TAG = "SiblingAppManager"
    private const val CACHE_TTL_MS = 5 * 60 * 1000L

    private data class CachedRemote(
        val fetchedAtMs: Long,
        val info: SiblingVersionRules.SiblingRemoteVersion?,
    )

    private data class DownloadState(
        val downloading: Boolean,
        val progress: Int,
        val phase: String,
    )

    private data class LocalPackageState(
        val installed: Boolean,
        val versionCode: Long?,
        val versionName: String?,
    )

    private val remoteCache = ConcurrentHashMap<String, CachedRemote>()
    private val activeDownloads = ConcurrentHashMap<String, DownloadState>()

    suspend fun queryStatuses(
        context: Context,
        items: JSONArray,
        forceRefresh: Boolean = false,
    ): JSONObject = coroutineScope {
        val appContext = context.applicationContext
        val tasks = (0 until items.length()).mapNotNull { idx ->
            val obj = items.optJSONObject(idx) ?: return@mapNotNull null
            val id = obj.optString("id", "").trim()
            if (id.isEmpty()) return@mapNotNull null
            val pkg = obj.optString("androidPackage", "").trim()
            val versionUrl = obj.optString("androidVersionUrl", "").trim()
            val apkUrl = obj.optString("androidApkUrl", "").trim()
            async(Dispatchers.IO) {
                val local = if (pkg.isNotEmpty()) readLocalPackage(appContext, pkg) else LocalPackageState(false, null, null)
                val remote = if (versionUrl.isNotEmpty()) fetchRemoteVersion(versionUrl, forceRefresh) else null
                val resolvedApkUrl = remote?.apkUrl ?: apkUrl.takeIf { SiblingVersionRules.isTrustedApkUrl(it) } ?: ""
                val action = SiblingVersionRules.resolveAction(
                    installed = local.installed,
                    localVersionCode = local.versionCode,
                    remoteVersionCode = remote?.versionCode,
                )
                val dl = activeDownloads[id]
                val statusObj = JSONObject()
                    .put("installed", local.installed)
                    .put("localVersionCode", local.versionCode ?: JSONObject.NULL)
                    .put("localVersionName", local.versionName ?: JSONObject.NULL)
                    .put("remoteVersionCode", remote?.versionCode ?: JSONObject.NULL)
                    .put("remoteVersionName", remote?.version?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                    .put("apkUrl", resolvedApkUrl.ifBlank { JSONObject.NULL })
                    .put("apkSize", remote?.apkSize ?: 0L)
                    .put("apkSha256", remote?.apkSha256?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                    .put("downloadUrl", remote?.downloadUrl?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                    .put("action", action)
                    .put("downloading", dl?.downloading == true)
                    .put("progress", dl?.progress ?: 0)
                id to statusObj
            }
        }
        val appsMap = JSONObject()
        for ((id, statusObj) in tasks.awaitAll()) {
            appsMap.put(id, statusObj)
        }
        JSONObject()
            .put("canDirectInstall", BuildConfig.SELF_UPDATE)
            .put("apps", appsMap)
    }

    fun openApp(context: Context, packageName: String): JSONObject {
        val pkg = packageName.trim()
        if (pkg.isEmpty()) return JSONObject().put("ok", false).put("reason", "missing_package")
        val launch = context.packageManager.getLaunchIntentForPackage(pkg)
            ?: return JSONObject().put("ok", false).put("reason", "not_installed")
        val launched = runCatching {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launch)
            true
        }.getOrDefault(false)
        return JSONObject().put("ok", launched)
    }

    suspend fun installOrUpdate(
        context: Context,
        params: JSONObject,
        onProgress: (JSONObject) -> Unit,
    ): JSONObject {
        val appContext = context.applicationContext
        if (!BuildConfig.SELF_UPDATE) {
            return JSONObject().put("ok", false).put("reason", "play_channel")
        }
        val id = params.optString("id", "").trim()
        if (id.isEmpty()) {
            return JSONObject().put("ok", false).put("reason", "missing_id")
        }
        if (AppUpdater.needsInstallPermission(appContext)) {
            AppUpdater.openInstallPermission(appContext)
            return JSONObject().put("ok", false).put("reason", "need_install_permission")
        }

        val prev = activeDownloads.putIfAbsent(id, DownloadState(downloading = true, progress = 0, phase = "downloading"))
        if (prev != null) {
            return JSONObject().put("ok", false).put("reason", "already_downloading")
        }

        try {
            val versionUrl = params.optString("androidVersionUrl", "").trim()
            var apkUrl = params.optString("apkUrl", "").trim()
            var apkSize = params.optLong("apkSize", 0L)
            var apkSha256 = params.optString("apkSha256", "").trim().lowercase()
            var remoteVersionCode = params.optInt("remoteVersionCode", 0)

            if (versionUrl.isNotEmpty() && (apkUrl.isEmpty() || remoteVersionCode <= 0)) {
                val remote = fetchRemoteVersion(versionUrl, forceRefresh = true)
                if (remote != null) {
                    apkUrl = remote.apkUrl
                    apkSize = remote.apkSize
                    apkSha256 = remote.apkSha256
                    remoteVersionCode = remote.versionCode
                }
            }
            if (apkUrl.isEmpty()) {
                apkUrl = params.optString("androidApkUrl", "").trim()
            }
            if (!SiblingVersionRules.isTrustedApkUrl(apkUrl)) {
                emitProgress(id, "error", 0, onProgress)
                return JSONObject().put("ok", false).put("reason", "untrusted_or_missing_url")
            }
            if (apkSize > SiblingVersionRules.MAX_SIBLING_APK_BYTES) {
                emitProgress(id, "error", 0, onProgress)
                return JSONObject().put("ok", false).put("reason", "apk_too_large")
            }

            val safeId = id.replace(Regex("[^a-zA-Z0-9_-]"), "")
            val verTag = if (remoteVersionCode > 0) "v$remoteVersionCode" else "latest"
            val downloadsDir = appContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
            if (downloadsDir == null) {
                emitProgress(id, "error", 0, onProgress)
                return JSONObject().put("ok", false).put("reason", "storage_unavailable")
            }
            downloadsDir.mkdirs()
            val target = File(downloadsDir, "sibling-$safeId-$verTag.apk")

            val ready = withContext(Dispatchers.IO) {
                if (verTag != "latest" && isValidApkFile(target, apkSize, apkSha256)) {
                    return@withContext true
                }
                downloadsDir.listFiles()?.forEach { f ->
                    if (f.name.startsWith("sibling-$safeId-")) f.delete()
                }
                downloadAndVerifyApk(
                    id = id,
                    apkUrl = apkUrl,
                    target = target,
                    expectedSize = apkSize,
                    expectedSha256 = apkSha256,
                    onProgress = onProgress,
                )
            }

            if (!ready) {
                emitProgress(id, "error", 0, onProgress)
                return JSONObject().put("ok", false).put("reason", "download_failed")
            }

            emitProgress(id, "installing", 100, onProgress)
            val launched = runCatching {
                val uri = FileProvider.getUriForFile(appContext, "${appContext.packageName}.updates", target)
                appContext.startActivity(
                    Intent(Intent.ACTION_VIEW)
                        .setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                )
                true
            }.getOrDefault(false)

            return if (launched) {
                JSONObject().put("ok", true)
            } else {
                emitProgress(id, "error", 0, onProgress)
                JSONObject().put("ok", false).put("reason", "installer_launch_failed")
            }
        } finally {
            activeDownloads.remove(id)
        }
    }

    private fun readLocalPackage(context: Context, packageName: String): LocalPackageState = runCatching {
        val info = context.packageManager.getPackageInfo(packageName, 0)
        LocalPackageState(
            installed = true,
            versionCode = PackageInfoCompat.getLongVersionCode(info),
            versionName = info.versionName,
        )
    }.getOrElse {
        LocalPackageState(installed = false, versionCode = null, versionName = null)
    }

    private fun fetchRemoteVersion(
        rawUrl: String,
        forceRefresh: Boolean,
    ): SiblingVersionRules.SiblingRemoteVersion? {
        if (!SiblingVersionRules.isTrustedApkUrl(rawUrl)) return null
        val now = System.currentTimeMillis()
        if (!forceRefresh) {
            val cached = remoteCache[rawUrl]
            if (cached != null && now - cached.fetchedAtMs < CACHE_TTL_MS) {
                return cached.info
            }
        }
        val sep = if (rawUrl.contains("?")) "&" else "?"
        val reqUrl = "${rawUrl}${sep}t=${now / 1000L}"
        val parsed = runCatching {
            val conn = (URL(reqUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 6_000
                readTimeout = 6_000
                useCaches = false
                setRequestProperty("Cache-Control", "no-store, no-cache")
            }
            try {
                if (conn.responseCode != 200) null
                else SiblingVersionRules.parseVersionJson(conn.inputStream.bufferedReader().readText())
            } finally {
                conn.disconnect()
            }
        }.getOrNull()
        if (parsed != null) {
            remoteCache[rawUrl] = CachedRemote(now, parsed)
        }
        return parsed
    }

    private fun downloadAndVerifyApk(
        id: String,
        apkUrl: String,
        target: File,
        expectedSize: Long,
        expectedSha256: String,
        onProgress: (JSONObject) -> Unit,
    ): Boolean {
        val part = File(target.parentFile, "${target.name}.part")
        part.delete()
        emitProgress(id, "downloading", 0, onProgress)
        val ok = runCatching {
            val conn = (URL(apkUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 45_000
                useCaches = false
                instanceFollowRedirects = true
            }
            try {
                if (conn.responseCode != 200) return@runCatching false
                val finalUrl = conn.url?.toString().orEmpty()
                if (finalUrl.isNotEmpty() && !SiblingVersionRules.isTrustedApkUrl(finalUrl)) {
                    Log.w(TAG, "rejected redirected apk host: $finalUrl")
                    return@runCatching false
                }
                val declared = conn.contentLengthLong
                val maxAllowed = if (expectedSize > 0L) expectedSize else SiblingVersionRules.MAX_SIBLING_APK_BYTES
                if (declared > SiblingVersionRules.MAX_SIBLING_APK_BYTES) return@runCatching false
                if (expectedSize > 0L && declared > 0L && declared != expectedSize) return@runCatching false
                val totalExpected = when {
                    expectedSize > 0L -> expectedSize
                    declared > 0L -> declared
                    else -> 0L
                }

                var downloaded = 0L
                var lastPct = -1
                var lastPushMs = 0L
                conn.inputStream.use { input ->
                    part.outputStream().use { out ->
                        val buf = ByteArray(64 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            downloaded += n
                            if (downloaded > maxAllowed) return@runCatching false
                            out.write(buf, 0, n)
                            if (totalExpected > 0L) {
                                val pct = ((downloaded * 100L) / totalExpected).toInt().coerceIn(0, 99)
                                val now = System.currentTimeMillis()
                                if (pct - lastPct >= 2 || now - lastPushMs >= 200L) {
                                    lastPct = pct
                                    lastPushMs = now
                                    emitProgress(id, "downloading", pct, onProgress)
                                }
                            }
                        }
                    }
                }
                emitProgress(id, "verifying", 99, onProgress)
                if (!part.renameTo(target)) return@runCatching false
                isValidApkFile(target, expectedSize, expectedSha256)
            } finally {
                conn.disconnect()
            }
        }.getOrDefault(false)

        part.delete()
        if (!ok) target.delete()
        return ok
    }

    private fun isValidApkFile(file: File, expectedSize: Long, expectedSha256: String): Boolean {
        if (!file.isFile) return false
        val len = file.length()
        if (len <= 4L || len > SiblingVersionRules.MAX_SIBLING_APK_BYTES) return false
        if (expectedSize > 0L && len != expectedSize) return false
        val header = ByteArray(2)
        val headerRead = runCatching {
            file.inputStream().use { it.read(header) }
        }.getOrDefault(0)
        if (headerRead != 2 || header[0] != 'P'.code.toByte() || header[1] != 'K'.code.toByte()) {
            return false
        }
        if (expectedSha256.isNotBlank()) {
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
            if (!hex.equals(expectedSha256, ignoreCase = true)) return false
        }
        return true
    }

    private fun emitProgress(
        id: String,
        phase: String,
        progress: Int,
        onProgress: (JSONObject) -> Unit,
    ) {
        activeDownloads[id] = DownloadState(
            downloading = phase == "downloading" || phase == "verifying",
            progress = progress,
            phase = phase,
        )
        onProgress(
            JSONObject()
                .put("id", id)
                .put("phase", phase)
                .put("progress", progress)
        )
    }
}
