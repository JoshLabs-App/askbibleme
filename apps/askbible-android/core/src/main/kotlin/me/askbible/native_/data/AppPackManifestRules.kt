package me.askbible.native_.data

import org.json.JSONObject

/**
 * D-47 统一静态内核 `pack-manifest.json` 增量热更规则与 `NativeBridge` 契约常量（纯 JVM，供 `:core:test` 与 `:app` 共用）。
 */
object AppPackManifestRules {
    const val SCHEMA_VERSION = 1
    const val SUPPORTED_SHELL_PROTOCOL_VERSION = 1
    const val PACK_TRACK_PATH = "v4/app-pack"

    data class ManifestFileEntry(
        val size: Long,
        val sha256: String,
    )

    data class PackManifest(
        val schemaVersion: Int,
        val shellProtocolVersion: Int = SUPPORTED_SHELL_PROTOCOL_VERSION,
        val bundleId: String,
        val builtAt: String,
        val entry: String,
        val files: Map<String, ManifestFileEntry>,
    )

    data class ActivePackRecord(
        val bundleId: String,
        val installedOnBuiltinId: String,
        val activatedAt: String,
        val previousBundleId: String? = null,
        val verified: Boolean = true,
        val channel: String = "stable",
    )

    data class PendingPackRecord(
        val bundleId: String,
        val stagedAt: String,
    )

    data class IncrementalPlan(
        val reusablePaths: List<String>,
        val downloadPaths: List<String>,
    )

    private val SHA256_RE = Regex("^[0-9a-f]{64}$")

    fun normalizeRelativePath(raw: String): String? {
        val trimmed = raw.trim().replace('\\', '/').trimStart('/')
        if (trimmed.isEmpty()) return null
        val segments = trimmed.split('/')
        if (segments.any { it.isEmpty() || it == "." || it == ".." || it.contains('\u0000') }) {
            return null
        }
        return segments.joinToString("/")
    }

    fun parseManifestJson(body: String): PackManifest? = runCatching {
        val root = JSONObject(body)
        val schemaVersion = root.optInt("schemaVersion", SCHEMA_VERSION)
        val shellProtocolVersion = root.optInt("shellProtocolVersion", 1)
        val bundleId = root.optString("bundleId", "").trim()
        if (bundleId.isEmpty()) return@runCatching null
        val builtAt = root.optString("builtAt", "").trim()
        val rawEntry = root.optString("entry", "index.html")
        val entry = normalizeRelativePath(rawEntry) ?: return@runCatching null
        val filesObj = root.optJSONObject("files") ?: return@runCatching null
        if (filesObj.length() == 0) return@runCatching null

        val files = LinkedHashMap<String, ManifestFileEntry>(filesObj.length())
        val keys = filesObj.keys()
        while (keys.hasNext()) {
            val rawKey = keys.next()
            val path = normalizeRelativePath(rawKey) ?: return@runCatching null
            val item = filesObj.optJSONObject(rawKey) ?: return@runCatching null
            val size = item.optLong("size", -1L)
            val sha = item.optString("sha256", "").trim().lowercase()
            if (size < 0L || !SHA256_RE.matches(sha)) return@runCatching null
            files[path] = ManifestFileEntry(size = size, sha256 = sha)
        }
        if (!files.containsKey(entry)) return@runCatching null

        PackManifest(
            schemaVersion = schemaVersion,
            shellProtocolVersion = shellProtocolVersion,
            bundleId = bundleId,
            builtAt = builtAt,
            entry = entry,
            files = files,
        )
    }.getOrNull()

    fun isCompatibleProtocol(manifest: PackManifest): Boolean =
        manifest.shellProtocolVersion in 1..SUPPORTED_SHELL_PROTOCOL_VERSION

    fun serializeManifestJson(manifest: PackManifest): String {
        val filesObj = JSONObject()
        for ((path, entry) in manifest.files) {
            filesObj.put(
                path,
                JSONObject()
                    .put("size", entry.size)
                    .put("sha256", entry.sha256),
            )
        }
        return JSONObject()
            .put("schemaVersion", manifest.schemaVersion)
            .put("shellProtocolVersion", manifest.shellProtocolVersion)
            .put("bundleId", manifest.bundleId)
            .put("builtAt", manifest.builtAt)
            .put("entry", manifest.entry)
            .put("files", filesObj)
            .toString()
    }

    fun parseActiveJson(body: String): ActivePackRecord? = runCatching {
        val root = JSONObject(body)
        val bundleId = root.optString("bundleId", "").trim()
        val builtinId = root.optString("installedOnBuiltinId", "").trim()
        val activatedAt = root.optString("activatedAt", "").trim()
        if (bundleId.isEmpty() || builtinId.isEmpty()) return@runCatching null
        val prevId = root.optString("previousBundleId", "").trim().ifEmpty { null }
        val verified = if (root.has("verified")) root.optBoolean("verified", true) else true
        val channel = root.optString("channel", "stable").trim().ifEmpty { "stable" }
        ActivePackRecord(
            bundleId = bundleId,
            installedOnBuiltinId = builtinId,
            activatedAt = activatedAt,
            previousBundleId = prevId,
            verified = verified,
            channel = channel,
        )
    }.getOrNull()

    fun serializeActiveJson(record: ActivePackRecord): String =
        JSONObject()
            .put("bundleId", record.bundleId)
            .put("installedOnBuiltinId", record.installedOnBuiltinId)
            .put("activatedAt", record.activatedAt)
            .put("verified", record.verified)
            .put("channel", record.channel)
            .apply {
                if (!record.previousBundleId.isNullOrBlank()) {
                    put("previousBundleId", record.previousBundleId)
                }
            }
            .toString()

    fun parsePendingJson(body: String): PendingPackRecord? = runCatching {
        val root = JSONObject(body)
        val bundleId = root.optString("bundleId", "").trim()
        val stagedAt = root.optString("stagedAt", "").trim()
        if (bundleId.isEmpty()) return@runCatching null
        PendingPackRecord(bundleId = bundleId, stagedAt = stagedAt)
    }.getOrNull()

    fun serializePendingJson(record: PendingPackRecord): String =
        JSONObject()
            .put("bundleId", record.bundleId)
            .put("stagedAt", record.stagedAt)
            .toString()

    /**
     * 重装新版原生壳时，若 `installedOnBuiltinId != currentBuiltinId`，自动淘汰旧沙盒包改用新版内置包。
     */
    fun shouldPurgeSandboxForNewBuiltin(active: ActivePackRecord?, currentBuiltinId: String): Boolean {
        if (active == null) return false
        val cleanBuiltin = currentBuiltinId.trim()
        if (cleanBuiltin.isEmpty()) return false
        return active.installedOnBuiltinId != cleanBuiltin
    }

    /**
     * 比对目标清单与本地已有文件（`size + sha256`）：命中的直接 0 流量复用，仅列出需要下载的变更文件。
     */
    fun planIncrementalFiles(
        manifest: PackManifest,
        hasVerifiedFile: (path: String, entry: ManifestFileEntry) -> Boolean,
    ): IncrementalPlan {
        val reusable = ArrayList<String>(manifest.files.size)
        val download = ArrayList<String>()
        for ((path, entry) in manifest.files) {
            if (hasVerifiedFile(path, entry)) {
                reusable.add(path)
            } else {
                download.add(path)
            }
        }
        return IncrementalPlan(reusablePaths = reusable, downloadPaths = download)
    }

    fun candidateManifestUrls(mediaBase: String, siteBase: String, channel: String = "stable"): List<String> =
        candidateManifestUrls(listOf(mediaBase), listOf(siteBase), channel)

    fun candidateManifestUrls(mediaBases: List<String>, siteBases: List<String>, channel: String = "stable"): List<String> {
        // O-71：新壳只拉签名清单
        val manifestFile = if (channel == "preview") "pack-manifest-preview.signed.json" else "pack-manifest.signed.json"
        return (mediaBases + siteBases)
            .map { it.trim().trimEnd('/') }
            .filter { it.isNotEmpty() }
            .map { "$it/$PACK_TRACK_PATH/$manifestFile" }
            .distinct()
    }

    fun candidateAssetUrls(relativePath: String, mediaBase: String, siteBase: String): List<String> =
        candidateAssetUrls(relativePath, listOf(mediaBase), listOf(siteBase))

    fun candidateAssetUrls(relativePath: String, mediaBases: List<String>, siteBases: List<String>): List<String> {
        val clean = normalizeRelativePath(relativePath) ?: return emptyList()
        return (mediaBases + siteBases)
            .map { it.trim().trimEnd('/') }
            .filter { it.isNotEmpty() }
            .map { "$it/$PACK_TRACK_PATH/$clean" }
            .distinct()
    }

    const val MAX_SHELL_SLOTS = 7

    data class ShellSlotSpec(
        val slot: Int,
        val id: String,
        val mode: String = "web",
        val route: String? = null,
        val dock: String = "playing-only",
        val reselect: String = "none",
        val allowPureHide: Boolean = false,
        val labels: Map<String, String> = emptyMap(),
        val iconCodepoint: String? = null,
        val iconSvgPath: String? = null,
        val iconSvgFill: Boolean = false,
    )

    data class ShellDrawerLink(
        val id: String,
        val route: String,
        val section: String = "support",
        val labels: Map<String, String> = emptyMap(),
    ) {
        fun labelFor(localeTag: String): String {
            val direct = labels[localeTag]?.trim()
            if (!direct.isNullOrEmpty()) return direct
            if (localeTag.equals("zh-TW", ignoreCase = true)) {
                val zhCn = labels["zh-CN"]?.trim()
                if (!zhCn.isNullOrEmpty()) return zhCn
            }
            return id
        }

        fun externalUrl(): String? {
            val raw = route.trim()
            return if (raw.startsWith("https://") || raw.startsWith("http://")) raw else null
        }
    }

    data class ShellTabOverride(
        val route: String? = null,
        val labels: Map<String, String> = emptyMap(),
        val iconCodepoint: String? = null,
    )

    data class ShellTabsConfig(
        val showLabel: Boolean = false,
        val maxSlots: Int = MAX_SHELL_SLOTS,
        val slots: List<ShellSlotSpec> = emptyList(),
        val drawerLinks: List<ShellDrawerLink> = emptyList(),
        val tabs: Map<String, ShellTabOverride> = emptyMap(),
    ) {
        fun resolvedSlots(): List<ShellSlotSpec> {
            val cap = maxSlots.coerceIn(1, MAX_SHELL_SLOTS)
            if (slots.isNotEmpty()) {
                return slots
                    .filter { it.id.isNotBlank() }
                    .sortedBy { if (it.slot > 0) it.slot else 99 }
                    .take(cap)
            }
            if (tabs.isNotEmpty()) {
                return DEFAULT_SLOTS.map { def ->
                    val over = tabs[def.id] ?: return@map def
                    def.copy(
                        route = over.route ?: def.route,
                        labels = if (over.labels.isNotEmpty()) over.labels else def.labels,
                        iconCodepoint = over.iconCodepoint ?: def.iconCodepoint,
                    )
                }.take(cap)
            }
            return DEFAULT_SLOTS.take(cap)
        }

        fun slotById(id: String): ShellSlotSpec? = resolvedSlots().firstOrNull { it.id == id }
        fun firstSlotByMode(mode: String): ShellSlotSpec? = resolvedSlots().firstOrNull { it.mode == mode }
        fun firstSlotByDock(dock: String): ShellSlotSpec? = resolvedSlots().firstOrNull { it.dock == dock }

        fun glyphFor(slot: ShellSlotSpec, fallback: String): String =
            decodeMaterialCodepoint(slot.iconCodepoint) ?: fallback

        fun labelFor(slot: ShellSlotSpec, localeTag: String, fallback: String): String {
            val direct = slot.labels[localeTag]?.trim()
            if (!direct.isNullOrEmpty()) return direct
            if (localeTag.equals("zh-TW", ignoreCase = true)) {
                val zhCn = slot.labels["zh-CN"]?.trim()
                if (!zhCn.isNullOrEmpty()) return zhCn
            }
            return fallback
        }

        fun resolveRoute(slot: ShellSlotSpec, bookId: String, chapter: Int): String? {
            val raw = slot.route?.trim() ?: return null
            if (!raw.startsWith("/")) return null
            return raw
                .replace("{book}", bookId)
                .replace("{chapter}", maxOf(1, chapter).toString())
        }

        fun externalUrl(slot: ShellSlotSpec): String? {
            val raw = slot.route?.trim() ?: return null
            return if (raw.startsWith("https://") || raw.startsWith("http://")) raw else null
        }

        companion object {
            val DEFAULT_SLOTS = listOf(
                ShellSlotSpec(1, "home", mode = "native-home", dock = "playing-only", iconCodepoint = "e88a", labels = mapOf("zh-CN" to "首页", "zh-TW" to "首頁", "en" to "Home")),
                ShellSlotSpec(2, "panorama", mode = "native-map", route = "/panorama", dock = "scripture", iconCodepoint = "e55b", labels = mapOf("zh-CN" to "地图", "zh-TW" to "地圖", "en" to "Atlas")),
                ShellSlotSpec(3, "plan", mode = "web", route = "/plan", dock = "plan", iconCodepoint = "e8df", labels = mapOf("zh-CN" to "今日", "zh-TW" to "今日", "en" to "Today")),
                ShellSlotSpec(4, "read", mode = "web", route = "/read/{book}/{chapter}", dock = "scripture", reselect = "catalog", allowPureHide = true, iconCodepoint = "ea19", labels = mapOf("zh-CN" to "圣经", "zh-TW" to "聖經", "en" to "Bible")),
                ShellSlotSpec(5, "explore", mode = "web", route = "/explore", dock = "playing-only", iconCodepoint = "e87a", labels = mapOf("zh-CN" to "探索", "zh-TW" to "探索", "en" to "Explore")),
            )
            val EMPTY = ShellTabsConfig(slots = DEFAULT_SLOTS)
        }
    }

    fun decodeMaterialCodepoint(hex: String?): String? {
        val clean = hex?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val code = clean.toIntOrNull(16) ?: return null
        if (code <= 0 || code > 0x10FFFF || (code in 0xD800..0xDFFF)) return null
        return String(Character.toChars(code))
    }

    private fun parseLabelsObj(obj: JSONObject?): Map<String, String> {
        if (obj == null) return emptyMap()
        val labels = LinkedHashMap<String, String>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val lk = keys.next()
            val lv = obj.optString(lk, "").trim()
            if (lv.isNotEmpty()) labels[lk] = lv
        }
        return labels
    }

    fun parseShellTabsJson(body: String): ShellTabsConfig = runCatching {
        val root = JSONObject(body)
        val showLabel = root.optBoolean("showLabel", false)
        val maxSlots = root.optInt("maxSlots", MAX_SHELL_SLOTS).coerceIn(1, MAX_SHELL_SLOTS)

        val slotsArr = root.optJSONArray("slots")
        val slots = if (slotsArr != null && slotsArr.length() > 0) {
            val list = ArrayList<ShellSlotSpec>(slotsArr.length())
            for (i in 0 until slotsArr.length()) {
                val obj = slotsArr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "").trim()
                if (id.isEmpty()) continue
                list.add(
                    ShellSlotSpec(
                        slot = obj.optInt("slot", i + 1),
                        id = id,
                        mode = obj.optString("mode", "web").trim().ifEmpty { "web" },
                        route = obj.optString("route", "").trim().ifEmpty { null },
                        dock = obj.optString("dock", "playing-only").trim().ifEmpty { "playing-only" },
                        reselect = obj.optString("reselect", "none").trim().ifEmpty { "none" },
                        allowPureHide = obj.optBoolean("allowPureHide", false),
                        labels = parseLabelsObj(obj.optJSONObject("label")),
                        iconCodepoint = obj.optString("iconCodepoint", "").trim().ifEmpty { null },
                        iconSvgPath = obj.optString("iconSvgPath", "").trim().ifEmpty { null },
                        iconSvgFill = obj.optBoolean("iconSvgFill", false),
                    ),
                )
            }
            list
        } else {
            emptyList()
        }

        val drawerArr = root.optJSONArray("drawerLinks")
        val drawerLinks = if (drawerArr != null && drawerArr.length() > 0) {
            val dList = ArrayList<ShellDrawerLink>(drawerArr.length())
            for (i in 0 until drawerArr.length()) {
                val obj = drawerArr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "").trim()
                val route = obj.optString("route", "").trim()
                if (id.isEmpty() || route.isEmpty()) continue
                dList.add(
                    ShellDrawerLink(
                        id = id,
                        route = route,
                        section = obj.optString("section", "support").trim().ifEmpty { "support" },
                        labels = parseLabelsObj(obj.optJSONObject("label")),
                    ),
                )
            }
            dList
        } else {
            emptyList()
        }

        val tabsObj = root.optJSONObject("tabs")
        val tabs = LinkedHashMap<String, ShellTabOverride>()
        if (tabsObj != null) {
            val keys = tabsObj.keys()
            while (keys.hasNext()) {
                val key = keys.next().trim()
                val obj = tabsObj.optJSONObject(key) ?: continue
                tabs[key] = ShellTabOverride(
                    route = obj.optString("route", "").trim().ifEmpty { null },
                    labels = parseLabelsObj(obj.optJSONObject("label")),
                    iconCodepoint = obj.optString("iconCodepoint", "").trim().ifEmpty { null },
                )
            }
        }
        ShellTabsConfig(showLabel = showLabel, maxSlots = maxSlots, slots = slots, drawerLinks = drawerLinks, tabs = tabs)
    }.getOrElse { ShellTabsConfig.EMPTY }
}

/**
 * D-47 锁死的 5 组 `AskBibleBridge` 协议与本地路由契约常量（供契约校验与单测核对）。
 */
object NativeBridgeContract {
    const val ORIGIN = "https://pack.askbible.local/"
    const val CACHE_CONTROL = "no-store, no-cache"

    val LOCAL_DB_ROUTES = setOf(
        "/local-db/chapter",
        "/local-db/search",
        "/local-db/translations",
    )

    val BRIDGE_METHODS = setOf(
        "audio.intent",
        "shell.setTab",
        "shell.setTheme",
        "shell.haptic",
        "pack.status",
        "pack.checkNow",
        "pack.downloadTranslation",
        "pack.commitSwap",
        "auth.signIn",
        "auth.getSession",
        "auth.signOut",
        "sys.setReminder",
        "sys.syncWidget",
        "sys.shareImage",
    )

    val BRIDGE_EVENTS = setOf(
        "audio.state",
        "shell.tabSelected",
        "shell.backPressed",
        "pack.readyToSwap",
    )
}
