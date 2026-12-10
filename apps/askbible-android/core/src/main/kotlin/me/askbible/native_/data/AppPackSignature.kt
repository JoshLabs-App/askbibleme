package me.askbible.native_.data

import org.json.JSONObject
import java.math.BigInteger
import java.security.KeyFactory
import java.security.PublicKey
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

/**
 * 热更包清单签名校验（O-71 / D-364）。新壳只认 `pack-manifest.signed.json`：
 * `{format:"askbible-pack-signed-v1", keyId, payload:<清单原文>, signature:<base64url, P-256 r||s 64 字节>}`。
 * 公钥与 `tools/lib/pack-signing.mjs`、iOS `AppPackManifest.swift` 逐字一致；backup 用于主钥泄露时换签，不用发版。
 */
object AppPackSignature {
    const val FORMAT = "askbible-pack-signed-v1"

    val TRUSTED_PUBLIC_KEYS: Map<String, String> = mapOf(
        "primary" to "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHb5cEqLxE0KFkwqVO2q5ZCIuaWoCEyL1tbFrunCcIm/ZgXz8anEyCzB2BhBI1RSog61bN2KCzXJc5rZdDuOB+w==",
        "cold" to "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE0Ke6qHk3fibQgIWMvZIQPlQewtWHCpKD2FCFQ9I9ohM3wBnyKX9ui+DMDGqI386Tt2l6YhuNWJro1RTtT4FAGA==",
        "backup" to "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7NWHA/E4qP4dFud2wTa0QYro2WoHaJlI3S37LQW9X/IxQTz0ooShJbVv2TS4D/SJsDzWIonWvVe/pmlIGfXv4w==",
    )

    /** 仅单元测试注入临时公钥用 */
    @Volatile
    var trustedKeysOverride: Map<String, PublicKey>? = null

    private fun publicKey(keyId: String): PublicKey? {
        trustedKeysOverride?.let { return it[keyId] }
        val b64 = TRUSTED_PUBLIC_KEYS[keyId] ?: return null
        return runCatching {
            KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(Base64.getDecoder().decode(b64)))
        }.getOrNull()
    }

    /** 钥匙代际：一旦见过更高代际（backup）签的清单，就永久拒收低代际（primary）——主钥泄露后改用 backup 签即可作废它，不用发版。 */
    val KEY_GENERATIONS: Map<String, Int> = mapOf("primary" to 1, "backup" to 2, "cold" to 3)

    data class Verified(val payload: String, val keyGeneration: Int)

    /** 验签通过返回清单原文，否则 null。 */
    fun verifiedPayload(envelopeJson: String): String? = verify(envelopeJson, minKeyGeneration = 1)?.payload

    /** 验签 + 钥匙代际检查 */
    fun verify(envelopeJson: String, minKeyGeneration: Int): Verified? = runCatching {
        val env = JSONObject(envelopeJson)
        if (env.optString("format") != FORMAT) return null
        val payload = env.optString("payload", "")
        if (payload.isEmpty()) return null
        val keyId = env.optString("keyId")
        val generation = KEY_GENERATIONS[keyId] ?: return null
        if (generation < minKeyGeneration) return null
        val key = publicKey(keyId) ?: return null
        val raw = Base64.getUrlDecoder().decode(env.optString("signature").trimEnd('='))
        if (raw.size != 64) return null
        val verifier = Signature.getInstance("SHA256withECDSA")
        verifier.initVerify(key)
        verifier.update(payload.toByteArray(Charsets.UTF_8))
        if (verifier.verify(rawToDer(raw))) Verified(payload, generation) else null
    }.getOrNull()

    /** builtAt 不得晚于「现在 + 2 天」；解析不了的一律不信 */
    fun isPlausibleBuiltAt(raw: String, nowMs: Long = System.currentTimeMillis()): Boolean = runCatching {
        java.time.Instant.parse(raw).toEpochMilli() - nowMs < 2L * 24 * 3600 * 1000
    }.getOrDefault(false)

    /** WebCrypto / CryptoKit 的 r||s 原始签名转成 Java 认的 DER。 */
    fun rawToDer(raw: ByteArray): ByteArray {
        fun intBytes(part: ByteArray): ByteArray = BigInteger(1, part).toByteArray() // 自带符号位补 0
        val r = intBytes(raw.copyOfRange(0, 32))
        val s = intBytes(raw.copyOfRange(32, 64))
        val body = byteArrayOf(0x02, r.size.toByte()) + r + byteArrayOf(0x02, s.size.toByte()) + s
        return byteArrayOf(0x30, body.size.toByte()) + body
    }
}
