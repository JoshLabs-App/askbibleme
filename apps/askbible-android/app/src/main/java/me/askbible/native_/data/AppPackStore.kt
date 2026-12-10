package me.askbible.native_.data

import android.content.Context
import android.os.Build
import android.util.Log
import me.askbible.native_.BuildConfig
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import java.util.concurrent.Callable
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

/**
 * D-47 文件级 `pack-manifest.json` 增量热更引擎：
 * 1. 支持 `active.json`（`bundleId` / `installedOnBuiltinId` / `activatedAt`），重装新版原生包时自动淘汰旧沙盒包；
 * 2. 启动 / 回前台 / 每 30 分钟后台静默拉取 `pack-manifest.json`，比对本地已有文件 `size + sha256` 实现 0 流量复用；
 * 3. 仅下载变化文件进 `staging` 校验通过后暂存待切换，通过 `commitPendingSwap()` 原子切换，严禁弹任何更新提示弹窗。
 */
object AppPackStore {
    private const val TAG = "AskBiblePack"
    private const val PREFS = "app_pack_store"
    private const val KEY_MIN_KEY_GENERATION = "min_key_generation"
    @Volatile private var fetchedKeyGeneration = 1
    @Volatile private var fetchedMinGeneration = 1
    private const val KEY_LAST_CHECK_MS = "last_check_ms"
    private const val KEY_LAST_ERROR = "last_error"
    private const val KEY_BAD_BUNDLES = "bad_bundle_ids"
    private const val KEY_LAST_BUILTIN_ID = "last_builtin_id"
    private const val KEY_CHANNEL = "update_channel"
    const val CHECK_INTERVAL_MS = 30L * 60L * 1000L
    @Volatile
    private var refreshing = false
    private val refreshExecLock = Any()
    private const val BUILTIN_ASSET_DIR = "app-pack"

    private val lock = Any()
    @Volatile
    private var cachedSnapshot: AppPackSnapshot? = null
    @Volatile
    private var cachedShellTabs: Pair<String, AppPackManifestRules.ShellTabsConfig>? = null
    @Volatile
    private var scheduler: ScheduledExecutorService? = null

    /**
     * 强引用列表（由 MainActivity DisposableEffect.onDispose 与 NativeMediaBridge.detach 成对注销）。
     * 严禁用 WeakReference 包裹局部匿名 lambda，否则首次年轻代 GC 会把监听器提前回收导致热更完成无法通知界面。
     */
    private val readyListeners = CopyOnWriteArrayList<(String) -> Unit>()

    data class AppPackSnapshot(
        val manifest: AppPackManifestRules.PackManifest,
        val isHotPack: Boolean,
        val bundleDir: File?,
        val activeRecord: AppPackManifestRules.ActivePackRecord?,
    )

    data class OpenedPackFile(
        val stream: InputStream,
        val isHotPack: Boolean,
    )

    data class RefreshResult(
        val reachable: Boolean,
        val bundleId: String?,
        val downloadedFiles: Int,
        val reusedFiles: Int,
        val readyToSwap: Boolean,
    )

    fun rootDir(context: Context): File = File(context.applicationContext.filesDir, "app-pack")
    fun activeJsonFile(context: Context): File = File(rootDir(context), "active.json")
    fun bundlesDir(context: Context): File = File(rootDir(context), "bundles")
    fun stagingDir(context: Context): File = File(rootDir(context), "staging")
    fun pendingJsonFile(context: Context): File = File(stagingDir(context), "pending.json")

    fun addReadyToSwapListener(listener: (String) -> Unit) {
        if (!readyListeners.contains(listener)) {
            readyListeners.add(listener)
        }
    }

    fun removeReadyToSwapListener(listener: (String) -> Unit) {
        readyListeners.remove(listener)
    }

    private fun notifyReadyToSwap(bundleId: String) {
        Log.i(TAG, "notifyReadyToSwap bundleId=$bundleId listeners=${readyListeners.size}")
        for (cb in readyListeners) {
            runCatching { cb(bundleId) }
        }
    }

    /**
     * 生成当前原生壳构建标识：包含 `longVersionCode`、`lastUpdateTime` 与内置包 `bundleId`。
     * 只要重装新版原生 APK，该标识必然变化，从而自动淘汰旧沙盒包。
     */
    fun currentBuiltinId(context: Context): String {
        val appCtx = context.applicationContext
        val (versionCode, lastUpdate) = runCatching {
            val info = appCtx.packageManager.getPackageInfo(appCtx.packageName, 0)
            val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else @Suppress("DEPRECATION") info.versionCode.toLong()
            code to info.lastUpdateTime
        }.getOrDefault(0L to 0L)
        val builtinBundleId = loadBuiltinManifest(appCtx)?.bundleId ?: "none"
        return "$versionCode:$lastUpdate:$builtinBundleId"
    }

    /**
     * 检查 `active.json` 的 `installedOnBuiltinId` 是否与当前原生壳匹配；不匹配则淘汰整个沙盒 `app-pack` 目录。
     */
    fun ensureBuiltinFreshness(context: Context): Boolean {
        val appCtx = context.applicationContext
        synchronized(lock) {
            val currentBuiltin = currentBuiltinId(appCtx)
            val sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if (sp.getString(KEY_LAST_BUILTIN_ID, null) != currentBuiltin) {
                sp.edit().putString(KEY_LAST_BUILTIN_ID, currentBuiltin).remove(KEY_BAD_BUNDLES).apply()
            }
            val activeFile = activeJsonFile(appCtx)
            if (!activeFile.exists()) return false
            val active = runCatching {
                AppPackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
            }.getOrNull()
            if (active == null || AppPackManifestRules.shouldPurgeSandboxForNewBuiltin(active, currentBuiltin)) {
                deleteRecursively(rootDir(appCtx))
                cachedSnapshot = null
                return true
            }
            return false
        }
    }

    fun isBadBundleId(context: Context, bundleId: String): Boolean {
        val norm = bundleId.trim()
        if (norm.isEmpty()) return false
        val raw = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_BAD_BUNDLES, "") ?: ""
        return raw.split(',').any { it.trim() == norm }
    }

    fun markBadBundleId(context: Context, bundleId: String) {
        val norm = bundleId.trim()
        if (norm.isEmpty()) return
        val sp = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val list = (sp.getString(KEY_BAD_BUNDLES, "") ?: "")
            .split(',')
            .map { it.trim() }
            .filter { it.isNotEmpty() && it != norm }
            .toMutableList()
        list.add(norm)
        val trimmed = if (list.size > 20) list.takeLast(20) else list
        sp.edit().putString(KEY_BAD_BUNDLES, trimmed.joinToString(",")).apply()
    }

    fun getChannel(context: Context): String {
        val raw = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_CHANNEL, "stable")?.trim()?.lowercase()
        return if (raw == "preview") "preview" else "stable"
    }

    fun setChannel(context: Context, channel: String): String {
        val norm = if (channel.trim().lowercase() == "preview") "preview" else "stable"
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY_CHANNEL, norm).apply()
        return norm
    }

    fun needsBootHealthCheck(context: Context): Boolean {
        val snap = activeSnapshot(context) ?: return false
        return snap.isHotPack && snap.activeRecord?.verified == false
    }

    fun markCurrentBundleHealthy(context: Context): Boolean {
        val appCtx = context.applicationContext
        synchronized(lock) {
            val activeFile = activeJsonFile(appCtx)
            if (!activeFile.isFile) return false
            val current = runCatching {
                AppPackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
            }.getOrNull() ?: return false
            if (current.verified) return true
            val next = current.copy(verified = true)
            writeBytesAtomically(
                AppPackManifestRules.serializeActiveJson(next).toByteArray(Charsets.UTF_8),
                activeFile,
            )
            cachedSnapshot = cachedSnapshot?.let {
                if (it.isHotPack && it.activeRecord?.bundleId == next.bundleId) {
                    it.copy(activeRecord = next)
                } else {
                    it
                }
            }
            return true
        }
    }

    fun promotePendingOnBoot(context: Context): String? {
        val appCtx = context.applicationContext
        if (pendingBundleId(appCtx) == null) return null
        return commitPendingSwap(appCtx)
    }

    private fun loadBuiltinManifest(context: Context): AppPackManifestRules.PackManifest? {
        val body = runCatching {
            context.assets.open("$BUILTIN_ASSET_DIR/pack-manifest.json").bufferedReader().use { it.readText() }
        }.getOrNull() ?: return null
        return AppPackManifestRules.parseManifestJson(body)
    }

    fun activeSnapshot(context: Context): AppPackSnapshot? {
        val appCtx = context.applicationContext
        ensureBuiltinFreshness(appCtx)
        cachedSnapshot?.let { return it }
        synchronized(lock) {
            cachedSnapshot?.let { return it }
            val activeFile = activeJsonFile(appCtx)
            if (activeFile.exists()) {
                val active = runCatching {
                    AppPackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8))
                }.getOrNull()
                if (active != null && !isBadBundleId(appCtx, active.bundleId)) {
                    val bundleDir = File(bundlesDir(appCtx), active.bundleId)
                    val manifestFile = File(bundleDir, "pack-manifest.json")
                    val manifest = runCatching {
                        AppPackManifestRules.parseManifestJson(manifestFile.readText(Charsets.UTF_8))
                    }.getOrNull()
                    if (manifest != null && manifest.bundleId == active.bundleId &&
                        File(bundleDir, manifest.entry).isFile
                    ) {
                        val snap = AppPackSnapshot(
                            manifest = manifest,
                            isHotPack = true,
                            bundleDir = bundleDir,
                            activeRecord = active,
                        )
                        cachedSnapshot = snap
                        return snap
                    }
                }
                // 活跃热更槽受损或被拉黑：清理并回退内置包
                deleteRecursively(activeFile)
            }

            val builtin = loadBuiltinManifest(appCtx)
            if (builtin != null) {
                val snap = AppPackSnapshot(
                    manifest = builtin,
                    isHotPack = false,
                    bundleDir = null,
                    activeRecord = null,
                )
                cachedSnapshot = snap
                return snap
            }
            return null
        }
    }

    /** 判断本机是否存在可用的 D-47 静态内核包（热更沙盒包或内置 `assets/app-pack/`），供调用方决定是否挂载或回退。 */
    fun hasAvailablePack(context: Context): Boolean {
        val appCtx = context.applicationContext
        val snap = activeSnapshot(appCtx) ?: return false
        if (snap.isHotPack && snap.bundleDir != null) {
            return File(snap.bundleDir, snap.manifest.entry).isFile
        }
        return runCatching {
            appCtx.assets.open("$BUILTIN_ASSET_DIR/${snap.manifest.entry}").use { true }
        }.getOrDefault(false)
    }

    fun openFile(context: Context, relativePath: String): OpenedPackFile? {
        val clean = AppPackManifestRules.normalizeRelativePath(relativePath) ?: return null
        val appCtx = context.applicationContext
        val snap = activeSnapshot(appCtx)
        if (snap != null && snap.isHotPack && snap.bundleDir != null) {
            val file = File(snap.bundleDir, clean)
            if (file.isFile) {
                return OpenedPackFile(file.inputStream(), isHotPack = true)
            }
            val prevId = snap.activeRecord?.previousBundleId
            if (!prevId.isNullOrBlank() && clean != snap.manifest.entry && clean != "index.html") {
                val prevFile = File(File(bundlesDir(appCtx), prevId), clean)
                if (prevFile.isFile) {
                    return OpenedPackFile(prevFile.inputStream(), isHotPack = true)
                }
            }
        }
        return runCatching {
            OpenedPackFile(appCtx.assets.open("$BUILTIN_ASSET_DIR/$clean"), isHotPack = false)
        }.getOrNull()
    }

    /** D-355 读取当前生效包（热更沙盒优先，回退内置）的 `api-static/shell-tabs.json` 软配置。 */
    fun loadShellTabsConfig(context: Context): AppPackManifestRules.ShellTabsConfig {
        val appCtx = context.applicationContext
        val bundleId = activeSnapshot(appCtx)?.manifest?.bundleId ?: "builtin"
        cachedShellTabs?.let { (cachedId, cfg) ->
            if (cachedId == bundleId) return cfg
        }
        val parsed = runCatching {
            openFile(appCtx, "api-static/shell-tabs.json")?.stream?.bufferedReader()?.use { it.readText() }
                ?.let { AppPackManifestRules.parseShellTabsJson(it) }
        }.getOrNull() ?: AppPackManifestRules.ShellTabsConfig.EMPTY
        cachedShellTabs = bundleId to parsed
        return parsed
    }

    fun pendingBundleId(context: Context): String? {
        val file = pendingJsonFile(context.applicationContext)
        if (!file.isFile) return null
        val pending = runCatching {
            AppPackManifestRules.parsePendingJson(file.readText(Charsets.UTF_8))
        }.getOrNull() ?: return null
        val stagedDir = File(stagingDir(context.applicationContext), pending.bundleId)
        val manifestFile = File(stagedDir, "pack-manifest.json")
        return if (manifestFile.isFile) pending.bundleId else null
    }

    fun startPeriodicPolling(context: Context) {
        val appCtx = context.applicationContext
        synchronized(lock) {
            if (scheduler != null) return
            val exec = Executors.newSingleThreadScheduledExecutor { r ->
                Thread(r, "app-pack-poller").apply { isDaemon = true }
            }
            exec.scheduleWithFixedDelay(
                { runCatching { refreshSync(appCtx, force = false) } },
                CHECK_INTERVAL_MS,
                CHECK_INTERVAL_MS,
                TimeUnit.MILLISECONDS,
            )
            scheduler = exec
        }
    }

    fun stopPeriodicPolling() {
        synchronized(lock) {
            scheduler?.shutdownNow()
            scheduler = null
        }
    }

    fun refreshInBackground(context: Context, force: Boolean = false) {
        val appCtx = context.applicationContext
        thread(name = "app-pack-refresh", isDaemon = true) {
            val res = runCatching { refreshSync(appCtx, force) }.getOrNull()
            // 冷启动网络尚未就绪时（如刚连上 Wi-Fi / TLS 首次握手超时），6 秒后静默补检一次
            if (res != null && !res.reachable) {
                runCatching {
                    Thread.sleep(6_000L)
                    refreshSync(appCtx, force = true)
                }
            }
        }
    }

    /**
     * 后台静默拉取 `pack-manifest.json`，仅下载变更文件进 `staging` 并做 `size + sha256` 校验。
     * 校验全部通过后写 `staging/pending.json` 并回调 `pack.readyToSwap`，绝不弹任何更新提示。
     */
    fun refreshSync(context: Context, force: Boolean = false): RefreshResult {
        val appCtx = context.applicationContext
        ensureBuiltinFreshness(appCtx)

        if (!force) {
            synchronized(lock) {
                if (refreshing) {
                    return RefreshResult(
                        reachable = true,
                        bundleId = activeSnapshot(appCtx)?.manifest?.bundleId,
                        downloadedFiles = 0,
                        reusedFiles = 0,
                        readyToSwap = pendingBundleId(appCtx) != null,
                    )
                }
            }
        }

        return synchronized(refreshExecLock) {
            synchronized(lock) { refreshing = true }
            try {
                performRefreshLocked(appCtx)
            } finally {
                synchronized(lock) { refreshing = false }
            }
        }
    }

    private fun performRefreshLocked(appCtx: Context): RefreshResult {
        val sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()

        val manifest = fetchManifest(appCtx) ?: run {
            Log.w(TAG, "manifest unreachable")
            sp.edit().putString(KEY_LAST_ERROR, "manifest_unreachable").apply()
            return RefreshResult(
                reachable = false,
                bundleId = null,
                downloadedFiles = 0,
                reusedFiles = 0,
                readyToSwap = pendingBundleId(appCtx) != null,
            )
        }
        sp.edit().putLong(KEY_LAST_CHECK_MS, now).remove(KEY_LAST_ERROR).apply()

        if (!AppPackManifestRules.isCompatibleProtocol(manifest)) {
            Log.w(TAG, "incompatible shellProtocolVersion=${manifest.shellProtocolVersion} (supported=${AppPackManifestRules.SUPPORTED_SHELL_PROTOCOL_VERSION})")
            sp.edit().putString(KEY_LAST_ERROR, "incompatible_protocol:${manifest.shellProtocolVersion}").apply()
            return RefreshResult(
                reachable = true,
                bundleId = activeSnapshot(appCtx)?.manifest?.bundleId,
                downloadedFiles = 0,
                reusedFiles = 0,
                readyToSwap = false,
            )
        }

        // 防回滚：比当前在用包（或内置包）更旧的清单一律不装——挡住重放旧的合法签名清单，也挡住新装 App 被线上旧包降级
        // 换了更高代际的钥匙（作废泄露的旧钥）时不套用旧的防回滚线；只有 stable 通道才提升代际
        val rotatingKey = fetchedKeyGeneration > fetchedMinGeneration
        if (rotatingKey && getChannel(appCtx) == "stable") {
            appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_MIN_KEY_GENERATION, fetchedKeyGeneration).apply()
        }
        val floorBuiltAt = maxOf(activeSnapshot(appCtx)?.manifest?.builtAt ?: "", loadBuiltinManifest(appCtx)?.builtAt ?: "")
        if (!rotatingKey && manifest.builtAt < floorBuiltAt) {
            Log.w(TAG, "skip stale manifest builtAt=${manifest.builtAt} < $floorBuiltAt")
            sp.edit().putString(KEY_LAST_ERROR, "stale_manifest:${manifest.builtAt}").apply()
            return RefreshResult(
                reachable = true,
                bundleId = activeSnapshot(appCtx)?.manifest?.bundleId,
                downloadedFiles = 0,
                reusedFiles = 0,
                readyToSwap = false,
            )
        }

        if (isBadBundleId(appCtx, manifest.bundleId)) {
            Log.w(TAG, "skip bad bundleId=${manifest.bundleId}")
            return RefreshResult(
                reachable = true,
                bundleId = manifest.bundleId,
                downloadedFiles = 0,
                reusedFiles = 0,
                readyToSwap = false,
            )
        }

        val currentSnap = activeSnapshot(appCtx)
        if (currentSnap?.manifest?.bundleId == manifest.bundleId) {
            Log.i(TAG, "up-to-date bundleId=${manifest.bundleId} isHot=${currentSnap.isHotPack}")
            return RefreshResult(
                reachable = true,
                bundleId = manifest.bundleId,
                downloadedFiles = 0,
                reusedFiles = manifest.files.size,
                readyToSwap = false,
            )
        }

        if (pendingBundleId(appCtx) == manifest.bundleId) {
            notifyReadyToSwap(manifest.bundleId)
            return RefreshResult(
                reachable = true,
                bundleId = manifest.bundleId,
                downloadedFiles = 0,
                reusedFiles = manifest.files.size,
                readyToSwap = true,
            )
        }

        val stagedBundleDir = File(stagingDir(appCtx), manifest.bundleId)
        if (!stagedBundleDir.isDirectory && !stagedBundleDir.mkdirs()) {
            return RefreshResult(reachable = true, bundleId = manifest.bundleId, downloadedFiles = 0, reusedFiles = 0, readyToSwap = false)
        }

        val plan = AppPackManifestRules.planIncrementalFiles(manifest) { relPath, entry ->
            val stagedFile = File(stagedBundleDir, relPath)
            verifyFile(stagedFile, entry)
        }

        val reusedAtomic = AtomicInteger(plan.reusablePaths.size)
        val downloadedAtomic = AtomicInteger(0)
        val failedPathRef = AtomicReference<String?>(null)
        val activeDir = currentSnap?.bundleDir

        if (plan.downloadPaths.isNotEmpty()) {
            // 预先建好各子目录，避免多线程并发 mkdirs 竞态
            for (relPath in plan.downloadPaths) {
                File(stagedBundleDir, relPath).parentFile?.mkdirs()
            }
            val workerCount = minOf(6, plan.downloadPaths.size)
            val pool = Executors.newFixedThreadPool(workerCount)
            try {
                val tasks = plan.downloadPaths.map { relPath ->
                    Callable {
                        if (failedPathRef.get() != null) return@Callable
                        val entry = manifest.files[relPath] ?: return@Callable
                        val destFile = File(stagedBundleDir, relPath)

                        // 1. 先尝试从当前活跃沙盒包 0 流量复用（size + sha256 命中即本地拷贝）
                        val activeCandidate = activeDir?.let { File(it, relPath) }
                        if (activeCandidate != null && verifyFile(activeCandidate, entry)) {
                            val copied = runCatching {
                                copyAtomically(activeCandidate, destFile)
                                verifyFile(destFile, entry)
                            }.getOrDefault(false)
                            if (copied) {
                                reusedAtomic.incrementAndGet()
                                return@Callable
                            }
                        }

                        // 2. 再尝试从内置 APK assets/app-pack 0 流量复用
                        val builtinBytes = runCatching {
                            appCtx.assets.open("$BUILTIN_ASSET_DIR/$relPath").use { it.readBytes() }
                        }.getOrNull()
                        if (builtinBytes != null &&
                            builtinBytes.size.toLong() == entry.size &&
                            sha256Hex(builtinBytes) == entry.sha256
                        ) {
                            val copied = runCatching {
                                writeBytesAtomically(builtinBytes, destFile)
                                true
                            }.getOrDefault(false)
                            if (copied) {
                                reusedAtomic.incrementAndGet()
                                return@Callable
                            }
                        }

                        // 3. 仅下载变化的单文件（优先 mediaBase + 全部 r2.dev 候选域名 + 主站兜底）
                        val urls = AppPackManifestRules.candidateAssetUrls(
                            relativePath = relPath,
                            mediaBases = listOf(Endpoints.mediaBase) + Endpoints.allHosts(Endpoints.Role.MEDIA),
                            siteBases = listOf(Endpoints.siteBase) + Endpoints.allHosts(Endpoints.Role.SITE),
                        )
                        var fileReady = false
                        for (url in urls) {
                            val ok = runCatching {
                                downloadAndVerifyFile(url, destFile, entry)
                                true
                            }.getOrDefault(false)
                            if (ok) {
                                fileReady = true
                                downloadedAtomic.incrementAndGet()
                                break
                            }
                        }
                        if (!fileReady) {
                            failedPathRef.compareAndSet(null, relPath)
                        }
                    }
                }
                pool.invokeAll(tasks).forEach { fut ->
                    runCatching { fut.get() }.onFailure {
                        failedPathRef.compareAndSet(null, "worker_error")
                    }
                }
            } finally {
                pool.shutdownNow()
            }
        }

        val reusedCount = reusedAtomic.get()
        val downloadedCount = downloadedAtomic.get()
        val firstFailed = failedPathRef.get()
        if (firstFailed != null) {
            sp.edit().putString(KEY_LAST_ERROR, "file_failed:$firstFailed").apply()
            return RefreshResult(
                reachable = true,
                bundleId = manifest.bundleId,
                downloadedFiles = downloadedCount,
                reusedFiles = reusedCount,
                readyToSwap = false,
            )
        }

        // 所有文件均已入 staging 并通过校验，落盘清单与待切换标志
        val stagedManifestFile = File(stagedBundleDir, "pack-manifest.json")
        val pendingFile = pendingJsonFile(appCtx)
        val ok = runCatching {
            writeBytesAtomically(
                AppPackManifestRules.serializeManifestJson(manifest).toByteArray(Charsets.UTF_8),
                stagedManifestFile,
            )
            writeBytesAtomically(
                AppPackManifestRules.serializePendingJson(
                    AppPackManifestRules.PendingPackRecord(
                        bundleId = manifest.bundleId,
                        stagedAt = MemberAuthRules.isoNow(),
                    ),
                ).toByteArray(Charsets.UTF_8),
                pendingFile,
            )
            true
        }.getOrDefault(false)

        if (ok) {
            // 严禁在当前 WebView 运行期间原地切换并删旧目录（会导致未加载的懒分包如地图/子页 404 白屏）；
            // 仅通知上层进入后台或下次冷启动时安全原子切换。
            Log.i(TAG, "staged ${manifest.bundleId} (downloaded=$downloadedCount reused=$reusedCount), ready to swap")
            notifyReadyToSwap(manifest.bundleId)
        }
        return RefreshResult(
            reachable = true,
            bundleId = manifest.bundleId,
            downloadedFiles = downloadedCount,
            reusedFiles = reusedCount,
            readyToSwap = ok,
        )
    }

    /**
     * 原子切换已暂存的 `staging` 包为活跃版本：写入 `active.json`（含 `bundleId` / `installedOnBuiltinId` / `activatedAt`），
     * 清理旧包与缓存。严禁弹任何更新提示。
     */
    fun commitPendingSwap(context: Context): String? {
        val appCtx = context.applicationContext
        synchronized(lock) {
            ensureBuiltinFreshness(appCtx)
            val pendingFile = pendingJsonFile(appCtx)
            if (!pendingFile.isFile) return null
            val pending = runCatching {
                AppPackManifestRules.parsePendingJson(pendingFile.readText(Charsets.UTF_8))
            }.getOrNull() ?: run {
                pendingFile.delete()
                return null
            }

            val stagedDir = File(stagingDir(appCtx), pending.bundleId)
            val stagedManifestFile = File(stagedDir, "pack-manifest.json")
            val manifest = runCatching {
                AppPackManifestRules.parseManifestJson(stagedManifestFile.readText(Charsets.UTF_8))
            }.getOrNull()
            if (manifest == null || manifest.bundleId != pending.bundleId) {
                deleteRecursively(stagedDir)
                pendingFile.delete()
                return null
            }
            if (!AppPackManifestRules.isCompatibleProtocol(manifest) || isBadBundleId(appCtx, manifest.bundleId)) {
                deleteRecursively(stagedDir)
                pendingFile.delete()
                return null
            }

            for ((relPath, entry) in manifest.files) {
                val f = File(stagedDir, relPath)
                if (!f.isFile || f.length() != entry.size) {
                    return null
                }
            }

            val bundles = bundlesDir(appCtx)
            if (!bundles.isDirectory && !bundles.mkdirs()) return null
            val targetDir = File(bundles, manifest.bundleId)
            if (targetDir.exists()) deleteRecursively(targetDir)

            val moved = runCatching {
                Files.move(
                    stagedDir.toPath(),
                    targetDir.toPath(),
                    StandardCopyOption.ATOMIC_MOVE,
                    StandardCopyOption.REPLACE_EXISTING,
                )
                true
            }.getOrElse {
                runCatching {
                    stagedDir.renameTo(targetDir)
                }.getOrDefault(false)
            }
            if (!moved || !File(targetDir, manifest.entry).isFile) return null

            val prevHotBundleId = activeSnapshot(appCtx)
                ?.takeIf { it.isHotPack && it.manifest.bundleId != manifest.bundleId }
                ?.manifest?.bundleId

            val activeRecord = AppPackManifestRules.ActivePackRecord(
                bundleId = manifest.bundleId,
                installedOnBuiltinId = currentBuiltinId(appCtx),
                activatedAt = MemberAuthRules.isoNow(),
                previousBundleId = prevHotBundleId,
                verified = false,
                channel = getChannel(appCtx),
            )
            writeBytesAtomically(
                AppPackManifestRules.serializeActiveJson(activeRecord).toByteArray(Charsets.UTF_8),
                activeJsonFile(appCtx),
            )
            pendingFile.delete()

            // 保留当前激活包与上一版运行中分包（previousBundleId），避免极短切换窗口内懒分包 404，并支持看门狗无缝回滚
            bundles.listFiles()?.forEach { child ->
                if (child.name != manifest.bundleId && child.name != prevHotBundleId) {
                    deleteRecursively(child)
                }
            }
            stagingDir(appCtx).listFiles()?.forEach { child ->
                if (child.name != "pending.json") deleteRecursively(child)
            }

            cachedSnapshot = AppPackSnapshot(
                manifest = manifest,
                isHotPack = true,
                bundleDir = targetDir,
                activeRecord = activeRecord,
            )
            return manifest.bundleId
        }
    }

    /** 看门狗回滚：将故障热更 `bundleId` 拉黑，优先回滚至上一版可用热更包 `previousBundleId`，否则回退到内置包 */
    fun rollbackHotAppPack(context: Context) {
        val appCtx = context.applicationContext
        synchronized(lock) {
            val activeSnap = cachedSnapshot?.takeIf { it.isHotPack }
            val activeFile = activeJsonFile(appCtx)
            val record = activeSnap?.activeRecord ?: runCatching {
                if (activeFile.isFile) AppPackManifestRules.parseActiveJson(activeFile.readText(Charsets.UTF_8)) else null
            }.getOrNull()
            record?.bundleId?.let { badId ->
                markBadBundleId(appCtx, badId)
                deleteRecursively(File(bundlesDir(appCtx), badId))
            }
            val prevId = record?.previousBundleId?.takeIf { it.isNotBlank() && !isBadBundleId(appCtx, it) }
            val prevDir = prevId?.let { File(bundlesDir(appCtx), it) }
            val prevManifest = prevDir?.let { File(it, "pack-manifest.json") }?.takeIf { it.isFile }?.let { mf ->
                runCatching { AppPackManifestRules.parseManifestJson(mf.readText(Charsets.UTF_8)) }.getOrNull()
            }
            if (prevId != null && prevDir != null && prevManifest != null && File(prevDir, prevManifest.entry).isFile) {
                val restored = AppPackManifestRules.ActivePackRecord(
                    bundleId = prevManifest.bundleId,
                    installedOnBuiltinId = currentBuiltinId(appCtx),
                    activatedAt = MemberAuthRules.isoNow(),
                    previousBundleId = null,
                    verified = true,
                    channel = record?.channel ?: getChannel(appCtx),
                )
                runCatching {
                    writeBytesAtomically(
                        AppPackManifestRules.serializeActiveJson(restored).toByteArray(Charsets.UTF_8),
                        activeFile,
                    )
                    cachedSnapshot = AppPackSnapshot(
                        manifest = prevManifest,
                        isHotPack = true,
                        bundleDir = prevDir,
                        activeRecord = restored,
                    )
                    return
                }
            }
            activeFile.delete()
            cachedSnapshot = null
        }
    }

    fun statusJson(context: Context): JSONObject {
        val appCtx = context.applicationContext
        val snap = activeSnapshot(appCtx)
        val pendingId = pendingBundleId(appCtx)
        val sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val lastMs = sp.getLong(KEY_LAST_CHECK_MS, 0L)
        return JSONObject().apply {
            put("platform", "android")
            put("appVersion", BuildConfig.VERSION_NAME)
            put("versionCode", BuildConfig.VERSION_CODE)
            put("bundleId", snap?.manifest?.bundleId ?: JSONObject.NULL)
            put("activeBundleId", snap?.manifest?.bundleId ?: JSONObject.NULL)
            put("builtAt", snap?.manifest?.builtAt?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
            put("builtinId", currentBuiltinId(appCtx))
            put("installedOnBuiltinId", snap?.activeRecord?.installedOnBuiltinId ?: JSONObject.NULL)
            put("activatedAt", snap?.activeRecord?.activatedAt ?: JSONObject.NULL)
            put("pendingBundleId", pendingId ?: JSONObject.NULL)
            put("readyToSwap", pendingId != null)
            put("hasPendingSwap", pendingId != null)
            put("isHotPack", snap?.isHotPack == true)
            put("channel", getChannel(appCtx))
            put("verified", if (snap?.isHotPack == true) (snap.activeRecord?.verified != false) else true)
            put("shellProtocolVersion", AppPackManifestRules.SUPPORTED_SHELL_PROTOCOL_VERSION)
            put("packTrack", "v4")
            put("lastCheckedAt", if (lastMs > 0L) java.time.Instant.ofEpochMilli(lastMs).toString() else JSONObject.NULL)
            put("lastError", sp.getString(KEY_LAST_ERROR, null) ?: JSONObject.NULL)
        }
    }

    private fun fetchManifest(appCtx: Context): AppPackManifestRules.PackManifest? {
        val bust = System.currentTimeMillis() / 1000L
        val candidates = AppPackManifestRules.candidateManifestUrls(
            mediaBases = listOf(Endpoints.mediaBase) + Endpoints.allHosts(Endpoints.Role.MEDIA),
            siteBases = listOf(Endpoints.siteBase) + Endpoints.allHosts(Endpoints.Role.SITE),
            channel = getChannel(appCtx),
        )
        for (raw in candidates) {
            val sep = if (raw.contains('?')) '&' else '?'
            val urlWithBust = "$raw${sep}t=$bust"
            val parsed = runCatching {
                val conn = (URL(urlWithBust).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 12_000
                    readTimeout = 12_000
                    useCaches = false
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Cache-Control", "no-store, no-cache")
                }
                val body = try {
                    if (conn.responseCode != HttpURLConnection.HTTP_OK) return@runCatching null
                    conn.inputStream.bufferedReader().use { it.readText() }
                } finally {
                    conn.disconnect()
                }
                // O-71：验签不过（含已作废的低代际钥匙）一律当作取不到，换下一条线
                val sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                val minGen = maxOf(1, sp.getInt(KEY_MIN_KEY_GENERATION, 1))
                AppPackSignature.verify(body, minGen)?.let { v ->
                    AppPackManifestRules.parseManifestJson(v.payload)
                        // 远超当前时间的 builtAt 视为伪造（防泄露的钥匙签「未来」包把之后的正常包全挡住）
                        ?.takeIf { AppPackSignature.isPlausibleBuiltAt(it.builtAt) }
                        ?.also { fetchedKeyGeneration = v.keyGeneration; fetchedMinGeneration = minGen }
                }
            }.getOrNull()
            if (parsed != null) return parsed
        }
        return null
    }

    private fun downloadAndVerifyFile(
        url: String,
        destination: File,
        expected: AppPackManifestRules.ManifestFileEntry,
    ) {
        val parent = destination.absoluteFile.parentFile ?: throw IOException("Missing staging parent")
        if (!parent.isDirectory && !parent.mkdirs()) throw IOException("Cannot create staging dir")
        val tmp = File.createTempFile("part-", ".tmp", parent)
        var conn: HttpURLConnection? = null
        try {
            val c = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                useCaches = false
                setRequestProperty("Cache-Control", "no-cache")
            }
            conn = c
            if (c.responseCode != HttpURLConnection.HTTP_OK) throw IOException("HTTP ${c.responseCode}")
            val bytes = c.inputStream.use { it.readBytes() }
            if (bytes.size.toLong() != expected.size) {
                throw IOException("Size mismatch: ${bytes.size}/${expected.size}")
            }
            val actualSha = sha256Hex(bytes)
            if (actualSha != expected.sha256) {
                throw IOException("SHA-256 mismatch")
            }
            tmp.writeBytes(bytes)
            Files.move(
                tmp.toPath(),
                destination.toPath(),
                StandardCopyOption.ATOMIC_MOVE,
                StandardCopyOption.REPLACE_EXISTING,
            )
        } finally {
            conn?.disconnect()
            tmp.delete()
        }
    }

    private fun copyAtomically(src: File, dst: File) {
        val parent = dst.absoluteFile.parentFile ?: throw IOException("Missing parent")
        if (!parent.isDirectory && !parent.mkdirs()) throw IOException("Cannot create parent")
        val tmp = File.createTempFile("copy-", ".tmp", parent)
        try {
            src.inputStream().use { input -> tmp.outputStream().use { output -> input.copyTo(output, 1 shl 16) } }
            Files.move(tmp.toPath(), dst.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        } finally {
            tmp.delete()
        }
    }

    private fun writeBytesAtomically(bytes: ByteArray, dst: File) {
        val parent = dst.absoluteFile.parentFile ?: throw IOException("Missing parent")
        if (!parent.isDirectory && !parent.mkdirs()) throw IOException("Cannot create parent")
        val tmp = File.createTempFile("write-", ".tmp", parent)
        try {
            tmp.writeBytes(bytes)
            Files.move(tmp.toPath(), dst.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
        } finally {
            tmp.delete()
        }
    }

    private fun verifyFile(file: File, expected: AppPackManifestRules.ManifestFileEntry): Boolean {
        if (!file.isFile || file.length() != expected.size) return false
        return SQLiteDownload.sha256Hex(file) == expected.sha256
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { "%02x".format(it) }
    }

    private fun deleteRecursively(target: File) {
        if (!target.exists()) return
        if (target.isDirectory) {
            target.listFiles()?.forEach { deleteRecursively(it) }
        }
        target.delete()
    }
}
