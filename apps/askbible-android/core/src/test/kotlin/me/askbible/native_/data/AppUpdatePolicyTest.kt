package me.askbible.native_.data

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUpdatePolicyTest {

    @Test
    fun throttlesAutoCheckWithinIntervalAndAllowsAfterOrForce() {
        val t0 = 1_700_000_000_000L
        assertFalse(AppUpdatePolicy.shouldThrottleAutoCheck(force = false, nowMs = t0, lastCheckAtMs = 0L))
        assertTrue(
            AppUpdatePolicy.shouldThrottleAutoCheck(
                force = false,
                nowMs = t0 + AppUpdatePolicy.AUTO_CHECK_INTERVAL_MS - 1L,
                lastCheckAtMs = t0,
            ),
        )
        assertFalse(
            AppUpdatePolicy.shouldThrottleAutoCheck(
                force = false,
                nowMs = t0 + AppUpdatePolicy.AUTO_CHECK_INTERVAL_MS,
                lastCheckAtMs = t0,
            ),
        )
        assertFalse(
            AppUpdatePolicy.shouldThrottleAutoCheck(
                force = true,
                nowMs = t0 + 1_000L,
                lastCheckAtMs = t0,
            ),
        )
    }

    @Test
    fun clockRollbackNeverPermanentlyThrottlesOrSnoozes() {
        val future = 1_700_000_000_000L
        val past = future - 60_000L
        assertFalse(
            AppUpdatePolicy.shouldThrottleAutoCheck(
                force = false,
                nowMs = past,
                lastCheckAtMs = future,
            ),
        )
        assertFalse(
            AppUpdatePolicy.isVersionSnoozed(
                force = false,
                remoteVersionCode = 290,
                snoozedVersionCode = 290,
                snoozedAtMs = future,
                nowMs = past,
            ),
        )
    }

    @Test
    fun snoozeSuppressesSameVersionWithin24hAndExpiresAfter24h() {
        val snoozedAt = 1_700_000_000_000L
        assertTrue(
            AppUpdatePolicy.isVersionSnoozed(
                force = false,
                remoteVersionCode = 290,
                snoozedVersionCode = 290,
                snoozedAtMs = snoozedAt,
                nowMs = snoozedAt + AppUpdatePolicy.SNOOZE_DURATION_MS - 1L,
            ),
        )
        assertFalse(
            AppUpdatePolicy.isVersionSnoozed(
                force = false,
                remoteVersionCode = 290,
                snoozedVersionCode = 290,
                snoozedAtMs = snoozedAt,
                nowMs = snoozedAt + AppUpdatePolicy.SNOOZE_DURATION_MS,
            ),
        )
    }

    @Test
    fun newerRemoteVersionOrManualForceBypassesSnooze() {
        val snoozedAt = 1_700_000_000_000L
        assertFalse(
            AppUpdatePolicy.isVersionSnoozed(
                force = false,
                remoteVersionCode = 291,
                snoozedVersionCode = 290,
                snoozedAtMs = snoozedAt,
                nowMs = snoozedAt + 1_000L,
            ),
        )
        assertFalse(
            AppUpdatePolicy.isVersionSnoozed(
                force = true,
                remoteVersionCode = 290,
                snoozedVersionCode = 290,
                snoozedAtMs = snoozedAt,
                nowMs = snoozedAt + 1_000L,
            ),
        )
    }
}
