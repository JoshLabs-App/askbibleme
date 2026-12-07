package me.askbible.native_.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SiblingVersionRulesTest {

    @Test
    fun parsesStandardAskBibleAndChadaoVersionJson() {
        val json = """
            {
              "version": "V72 · 12-04 16:22",
              "versionCode": 23,
              "apkUrl": "https://chadao-media.askbible.me/downloads/android/chadao-latest.apk",
              "downloadUrl": "https://chadao-media.askbible.me/download.html",
              "apkSize": 24775888,
              "apkSha256": "45d77e9a2408275567a4738cfcd97dfba408928f37635fd6c5eede80de87289f"
            }
        """.trimIndent()

        val parsed = SiblingVersionRules.parseVersionJson(json)
        assertNotNull(parsed)
        assertEquals("V72 · 12-04 16:22", parsed!!.version)
        assertEquals(23, parsed.versionCode)
        assertEquals(24775888L, parsed.apkSize)
        assertEquals("45d77e9a2408275567a4738cfcd97dfba408928f37635fd6c5eede80de87289f", parsed.apkSha256)
    }

    @Test
    fun parsesTovcoreBytesAndSha256Fields() {
        val json = """
            {
              "version": "2.1.12",
              "versionCode": 75,
              "bytes": 2564658,
              "apkUrl": "https://dl.tovcore.com/downloads/android/tovcore-latest.apk",
              "downloadUrl": "https://tovcore.com/install/",
              "sha256": "06B9BA647E9847DB0A18BD0F556129DF30199F07DA80200B213799B68CBDD375"
            }
        """.trimIndent()

        val parsed = SiblingVersionRules.parseVersionJson(json)
        assertNotNull(parsed)
        assertEquals("2.1.12", parsed!!.version)
        assertEquals(75, parsed.versionCode)
        assertEquals(2564658L, parsed.apkSize)
        assertEquals("06b9ba647e9847db0a18bd0f556129df30199f07da80200b213799b68cbdd375", parsed.apkSha256)
    }

    @Test
    fun rejectsOversizedApkAndUntrustedHosts() {
        assertFalse(SiblingVersionRules.isTrustedApkUrl("http://td-media.askbible.me/a.apk"))
        assertFalse(SiblingVersionRules.isTrustedApkUrl("https://askbible.me.evil.com/a.apk"))
        assertFalse(SiblingVersionRules.isTrustedApkUrl("https://evil.com/askbible.me/a.apk"))
        assertTrue(SiblingVersionRules.isTrustedApkUrl("https://kd.askbible.me/downloads/seebible-android.apk"))
        assertTrue(SiblingVersionRules.isTrustedApkUrl("https://dl.tovcore.com/downloads/android/tovcore-latest.apk"))

        val badHostJson = """
            {
              "version": "1.0.0",
              "versionCode": 10,
              "apkUrl": "https://evil.com/tingdao.apk",
              "apkSize": 1024
            }
        """.trimIndent()
        assertNull(SiblingVersionRules.parseVersionJson(badHostJson))

        val hugeJson = """
            {
              "version": "1.0.0",
              "versionCode": 10,
              "apkUrl": "https://td-media.askbible.me/tingdao.apk",
              "apkSize": ${SiblingVersionRules.MAX_SIBLING_APK_BYTES + 1L}
            }
        """.trimIndent()
        assertNull(SiblingVersionRules.parseVersionJson(hugeJson))
    }

    @Test
    fun resolvesInstallUpdateAndOpenActions() {
        assertEquals("install", SiblingVersionRules.resolveAction(false, null, 62))
        assertEquals("install", SiblingVersionRules.resolveAction(false, 10L, null))
        assertEquals("update", SiblingVersionRules.resolveAction(true, 61L, 62))
        assertEquals("open", SiblingVersionRules.resolveAction(true, 62L, 62))
        assertEquals("open", SiblingVersionRules.resolveAction(true, 63L, 62))
        assertEquals("open", SiblingVersionRules.resolveAction(true, 1L, null))
    }
}
