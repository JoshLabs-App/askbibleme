package me.askbible.native_.data

/**
 * 官网直装版（SELF_UPDATE=true）的后台检查节流与「以后再说」持久化静默策略。
 */
object AppUpdatePolicy {
    /** 后台自动检查冷却时间：6 小时（与 PlayUpdateGate 对齐） */
    const val AUTO_CHECK_INTERVAL_MS: Long = 6L * 3600L * 1000L

    /** 用户点击「以后再说」后对同版本（及更低版本）的静默时长：24 小时 */
    const val SNOOZE_DURATION_MS: Long = 24L * 3600L * 1000L

    fun shouldThrottleAutoCheck(
        force: Boolean,
        nowMs: Long,
        lastCheckAtMs: Long,
        intervalMs: Long = AUTO_CHECK_INTERVAL_MS,
    ): Boolean {
        if (force) return false
        if (lastCheckAtMs <= 0L) return false
        if (nowMs < lastCheckAtMs) return false
        return (nowMs - lastCheckAtMs) < intervalMs
    }

    fun isVersionSnoozed(
        force: Boolean,
        remoteVersionCode: Int,
        snoozedVersionCode: Int,
        snoozedAtMs: Long,
        nowMs: Long,
        snoozeDurationMs: Long = SNOOZE_DURATION_MS,
    ): Boolean {
        if (force) return false
        if (snoozedVersionCode <= 0 || remoteVersionCode > snoozedVersionCode) return false
        if (snoozedAtMs <= 0L || nowMs < snoozedAtMs) return false
        return (nowMs - snoozedAtMs) < snoozeDurationMs
    }
}
