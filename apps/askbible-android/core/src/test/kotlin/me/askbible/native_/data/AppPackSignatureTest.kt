package me.askbible.native_.data

import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.Base64

class AppPackSignatureTest {
    private fun keyPair(): KeyPair = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()

    /** DER → r||s，模拟 Node `dsaEncoding: ieee-p1363` 的输出 */
    private fun derToRaw(der: ByteArray): ByteArray {
        var i = 2
        fun readInt(): ByteArray {
            require(der[i] == 0x02.toByte()); val len = der[i + 1].toInt(); val v = der.copyOfRange(i + 2, i + 2 + len); i += 2 + len
            val trimmed = v.dropWhile { it == 0.toByte() }.toByteArray()
            return ByteArray(32 - trimmed.size) + trimmed
        }
        return readInt() + readInt()
    }

    private fun envelope(payload: String, kp: KeyPair, keyId: String = "primary"): String {
        val signer = Signature.getInstance("SHA256withECDSA").apply { initSign(kp.private); update(payload.toByteArray()) }
        val sig = Base64.getUrlEncoder().withoutPadding().encodeToString(derToRaw(signer.sign()))
        return JSONObject(mapOf("format" to AppPackSignature.FORMAT, "keyId" to keyId, "payload" to payload, "signature" to sig)).toString()
    }

    @After fun reset() { AppPackSignature.trustedKeysOverride = null }

    @Test fun acceptsValidAndRejectsForgedOrUnsigned() {
        val good = keyPair(); val evil = keyPair()
        AppPackSignature.trustedKeysOverride = mapOf("primary" to good.public)
        val payload = """{"bundleId":"b-1","files":{}}"""
        repeat(20) { assertEquals(payload, AppPackSignature.verifiedPayload(envelope(payload, good))) }
        assertNull(AppPackSignature.verifiedPayload(envelope(payload, evil)))
        assertNull(AppPackSignature.verifiedPayload(envelope(payload, good, keyId = "unknown")))
        assertNull(AppPackSignature.verifiedPayload(payload))
        val tampered = JSONObject(envelope(payload, good)).put("payload", """{"bundleId":"evil"}""").toString()
        assertNull(AppPackSignature.verifiedPayload(tampered))
    }

    @Test fun lowerKeyGenerationRejectedAfterBackupSeen() {
        val primary = keyPair(); val backup = keyPair()
        AppPackSignature.trustedKeysOverride = mapOf("primary" to primary.public, "backup" to backup.public)
        val payload = """{"bundleId":"b-2"}"""
        assertEquals(2, AppPackSignature.verify(envelope(payload, backup, keyId = "backup"), 1)?.keyGeneration)
        assertEquals(1, AppPackSignature.verify(envelope(payload, primary), 1)?.keyGeneration)
        assertNull(AppPackSignature.verify(envelope(payload, primary), 2))
    }

    @Test fun futureBuiltAtRejected() {
        val now = java.time.Instant.parse("2026-12-10T00:00:00Z").toEpochMilli()
        org.junit.Assert.assertFalse(AppPackSignature.isPlausibleBuiltAt("9999-01-01T00:00:00Z", now))
        org.junit.Assert.assertFalse(AppPackSignature.isPlausibleBuiltAt("z", now))
        org.junit.Assert.assertTrue(AppPackSignature.isPlausibleBuiltAt("2026-12-09T00:10:00Z", now))
    }

    @Test fun builtinKeysParse() {
        AppPackSignature.TRUSTED_PUBLIC_KEYS.values.forEach {
            java.security.KeyFactory.getInstance("EC").generatePublic(java.security.spec.X509EncodedKeySpec(Base64.getDecoder().decode(it)))
        }
    }
}

/** 跨端对拍：Node 用真私钥签的样本，安卓用内置公钥必须验得过（iOS 测试读同一份）。 */
class AppPackSignatureFixtureTest {
    @Test fun nodeSignedFixtureVerifiesWithBuiltinKeys() {
        val f = java.io.File("../../../shared-fixtures/pack-signed-sample.json")
        val payload = AppPackSignature.verifiedPayload(f.readText())
        assertEquals("fixture-中文-1", JSONObject(payload!!).getString("bundleId"))
    }
}
