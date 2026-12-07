package me.askbible.native_.data

import org.json.JSONObject
import java.net.URI

/**
 * 兄弟软件远端 `version.json` 解析、下载链接白名单与动作判定规则（纯 JVM，供 `:core:test` 与 `:app` 共用）。
 */
object SiblingVersionRules {

    /** 兄弟软件 APK 单包硬上限（100 MB），兼容较大体积如「查到」~24 MB，同时防止异常大文件写满磁盘 */
    const val MAX_SIBLING_APK_BYTES: Long = 100L * 1024L * 1024L

    private val TRUSTED_HOST_SUFFIXES = listOf(
        ".askbible.me",
        ".tovcore.com",
        ".joshlabs.app",
        ".r2.dev",
    )

    private val TRUSTED_EXACT_HOSTS = setOf(
        "askbible.me",
        "tovcore.com",
    )

    data class SiblingRemoteVersion(
        val version: String,
        val versionCode: Int,
        val apkUrl: String,
        val downloadUrl: String,
        val apkSize: Long,
        val apkSha256: String,
        val notes: String,
    )

    /** 仅允许 HTTPS 且 host 在可信域名白名单内的 APK 下载或 version.json 地址 */
    fun isTrustedApkUrl(rawUrl: String): Boolean {
        val trimmed = rawUrl.trim()
        if (trimmed.isEmpty()) return false
        val uri = runCatching { URI(trimmed) }.getOrNull() ?: return false
        if (!uri.scheme.equals("https", ignoreCase = true)) return false
        val host = uri.host?.trim()?.lowercase()?.trimEnd('.') ?: return false
        if (host.isEmpty()) return false
        if (host in TRUSTED_EXACT_HOSTS) return true
        return TRUSTED_HOST_SUFFIXES.any { suffix -> host.endsWith(suffix) && host.length > suffix.length }
    }

    /**
     * 解析各兄弟软件的 `version.json`：
     * - 兼容 AskBible/听到/查到字段名（`apkSize` / `apkSha256`）与 TovCore 字段名（`bytes` / `sha256`）
     * - 校验 `versionCode > 0`、`apkUrl` 通过白名单且声明体积不超过 [MAX_SIBLING_APK_BYTES]
     */
    fun parseVersionJson(rawJson: String): SiblingRemoteVersion? = runCatching {
        val obj = JSONObject(rawJson)
        val versionCode = obj.optInt("versionCode", 0)
        if (versionCode <= 0) return@runCatching null

        val apkUrl = obj.optString("apkUrl", "").trim()
        if (!isTrustedApkUrl(apkUrl)) return@runCatching null

        val apkSize = when {
            obj.has("apkSize") && !obj.isNull("apkSize") -> obj.optLong("apkSize", 0L)
            obj.has("bytes") && !obj.isNull("bytes") -> obj.optLong("bytes", 0L)
            else -> 0L
        }
        if (apkSize < 0L || apkSize > MAX_SIBLING_APK_BYTES) return@runCatching null

        val rawSha = when {
            obj.has("apkSha256") && !obj.isNull("apkSha256") -> obj.optString("apkSha256", "")
            obj.has("sha256") && !obj.isNull("sha256") -> obj.optString("sha256", "")
            else -> ""
        }.trim().lowercase()
        val apkSha256 = if (rawSha.matches(Regex("^[0-9a-f]{64}$"))) rawSha else ""

        SiblingRemoteVersion(
            version = obj.optString("version", "").trim(),
            versionCode = versionCode,
            apkUrl = apkUrl,
            downloadUrl = obj.optString("downloadUrl", "").trim(),
            apkSize = apkSize,
            apkSha256 = apkSha256,
            notes = obj.optString("notes", "").trim(),
        )
    }.getOrNull()

    /** 根据本机安装状态、本机 versionCode 与远端 versionCode 计算主动作 */
    fun resolveAction(installed: Boolean, localVersionCode: Long?, remoteVersionCode: Int?): String {
        if (!installed) return "install"
        if (remoteVersionCode != null && remoteVersionCode > 0 &&
            localVersionCode != null && localVersionCode > 0L &&
            remoteVersionCode.toLong() > localVersionCode
        ) {
            return "update"
        }
        return "open"
    }
}
