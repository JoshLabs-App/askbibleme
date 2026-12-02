package me.askbible.native_.update

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.SiteCopy
import me.askbible.native_.ui.toColor

/**
 * 站外版原生壳更新提示（D-296，JOSHUA 2026-12-02「打开 App 有新版简单提示，后台无感下载，再提醒点击立即更新」）。
 * 顶部一行小卡片，不阻塞操作：
 * 1. 发现新版 → 「发现新版 x · 14.3 MB，正在后台下载」，4 秒后自己收起；
 * 2. 下好并核对通过 → 「新版 x 已下载好 · 14.3 MB」+「立即更新」「以后再说」，一直在，直到点了其中一个。
 * Play 版 SELF_UPDATE=false，AppUpdater 永远没有 pendingInfo，这里什么都不画。
 */
@Composable
fun UpdateGate(locale: AppLocale = AppLocale.current, theme: Parchment = me.askbible.native_.ui.LocalParchment.current) {
    val context = LocalContext.current

    LaunchedEffect(Unit) { AppUpdater.checkOutcome(context) }

    val pending = AppUpdater.pendingInfo
    val phase = AppUpdater.phase
    var foundNoticeVisible by remember(pending?.versionCode) { mutableStateOf(true) }
    LaunchedEffect(pending?.versionCode, phase) {
        if (phase == AppUpdater.Phase.DOWNLOADING) {
            foundNoticeVisible = true
            delay(4_000)
            foundNoticeVisible = false
        }
    }

    val sizeText = pending?.apkSize?.takeIf { it > 0L }?.let { AppUpdater.formatSize(it) } ?: ""
    val vars = mapOf("version" to (pending?.version ?: ""), "size" to sizeText)
    val showFound = pending != null && phase == AppUpdater.Phase.DOWNLOADING && foundNoticeVisible && !AppUpdater.bannerDismissed
    val showReady = pending != null && phase == AppUpdater.Phase.READY && !AppUpdater.bannerDismissed

    Box(Modifier.fillMaxSize().statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp)) {
        AnimatedVisibility(
            visible = showFound || showReady,
            enter = fadeIn() + slideInVertically { -it },
            exit = fadeOut() + slideOutVertically { -it },
            modifier = Modifier.align(Alignment.TopCenter),
        ) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .shadow(8.dp, RoundedCornerShape(16.dp))
                    .background(theme.surfaceSolid.toColor(), RoundedCornerShape(16.dp))
                    .padding(start = 16.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    text = if (showReady) {
                        SiteCopy.f("native.updateReadyToInstall", vars, locale)
                    } else {
                        SiteCopy.f("native.updateFoundBackground", vars, locale)
                    },
                    color = theme.ink.toColor(),
                    fontSize = 14.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(vertical = 8.dp),
                )
                if (showReady && pending != null) {
                    TextButton(onClick = { AppUpdater.skip(context, pending) }) {
                        Text(SiteCopy.t("native.updateLater", locale), color = theme.muted.toColor(), fontSize = 14.sp)
                    }
                    TextButton(onClick = {
                        if (AppUpdater.needsInstallPermission(context)) {
                            // 第一次要先在系统开关页允许「安装未知应用」，回来再点一次
                            AppUpdater.openInstallPermission(context)
                        } else {
                            AppUpdater.installReady(context)
                        }
                    }) {
                        Text(
                            SiteCopy.t("native.updateNow", locale),
                            color = theme.accentOt.toColor(),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }
    }
}
