package me.askbible.native_.push

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import me.askbible.native_.BuildConfig
import me.askbible.native_.MainActivity
import me.askbible.native_.R
import java.lang.ref.WeakReference

/**
 * 远程推送预埋（O-71 / D-364）：壳只负责「拿到推送令牌交给网页」和「点通知打开网页路由」，
 * 推什么、什么时候推、令牌存哪，全由网页 + 服务端决定，以后加推送功能不用发版。
 *
 * - 网页调 `push.register` → 申请通知权限（Android 13+）→ 取 FCM 令牌 → `{status, token, platform:"fcm"}`；
 * - 令牌刷新时推事件 `push.token`；
 * - 推送 data 里带 `route`（站内路径，如 `/read/JHN/3`）时，点通知直达该页；前台收到也照样弹通知。
 * Firebase 配置在构建时从 00 读进 BuildConfig（项目 askbibleme），没有配置或手机没有 Google 服务时返回 unsupported。
 */
object Push {
    const val CHANNEL_ID = "askbible.push"
    private const val PERMISSION_REQUEST_CODE = 7101

    private const val PREFS = "askbible.push"
    private const val KEY_TOKEN = "fcm_token"
    private const val KEY_ASKED = "permission_asked"

    @Volatile var currentActivity: WeakReference<Activity>? = null
    /** 只弱引用桥接持有的监听器：Activity / WebView 重建后旧桥接可被回收，不泄漏 */
    @Volatile private var tokenListener: WeakReference<(String) -> Unit>? = null
    private var pendingPermission: ((Boolean) -> Unit)? = null

    fun setTokenListener(listener: (String) -> Unit) { tokenListener = WeakReference(listener) }

    /** 令牌刷新时先落盘（网页没开也不丢），再通知当前网页 */
    fun onNewToken(context: Context, token: String) {
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_TOKEN, token).apply()
        tokenListener?.get()?.invoke(token)
    }

    fun lastKnownToken(context: Context): String? =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_TOKEN, null)

    /** granted / denied / notDetermined（Android 13+ 从没弹过权限框时） */
    fun permissionState(context: Context): String {
        if (permissionGranted(context)) return "granted"
        val asked = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ASKED, false)
        return if (Build.VERSION.SDK_INT >= 33 && !asked) "notDetermined" else "denied"
    }

    @Synchronized
    fun ensureInit(context: Context): Boolean {
        val appCtx = context.applicationContext
        if (FirebaseApp.getApps(appCtx).isNotEmpty()) return true
        val appId = if (appCtx.packageName.endsWith(".native")) BuildConfig.FCM_APP_ID_NATIVE else BuildConfig.FCM_APP_ID_MAIN
        if (BuildConfig.FCM_API_KEY.isBlank() || appId.isBlank()) return false
        return runCatching {
            FirebaseApp.initializeApp(
                appCtx,
                FirebaseOptions.Builder()
                    .setApiKey(BuildConfig.FCM_API_KEY)
                    .setApplicationId(appId)
                    .setProjectId(BuildConfig.FCM_PROJECT_ID)
                    .setGcmSenderId(BuildConfig.FCM_SENDER_ID)
                    .build(),
            )
            true
        }.getOrDefault(false)
    }

    fun permissionGranted(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= 33) {
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(context).areNotificationsEnabled()
        }

    /** Android 13+ 弹系统权限框；低版本直接看系统开关。主线程调用。 */
    fun requestPermission(context: Context, done: (Boolean) -> Unit) {
        if (Build.VERSION.SDK_INT < 33 || permissionGranted(context)) {
            done(permissionGranted(context)); return
        }
        val activity = currentActivity?.get()
        if (activity == null || activity.isFinishing) { done(false); return }
        pendingPermission?.invoke(false)
        pendingPermission = done
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ASKED, true).apply()
        ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.POST_NOTIFICATIONS), PERMISSION_REQUEST_CODE)
    }

    fun onRequestPermissionsResult(context: Context, requestCode: Int) {
        if (requestCode != PERMISSION_REQUEST_CODE) return
        val cb = pendingPermission ?: return
        pendingPermission = null
        cb(permissionGranted(context))
    }

    /** 取令牌（不弹权限框）。没配置 / 没 Google 服务时回 null。 */
    fun fetchToken(context: Context, done: (String?) -> Unit) {
        if (!ensureInit(context)) { done(null); return }
        val appCtx = context.applicationContext
        // 没有 Google 服务 / 连不上 FCM 时最多等 15 秒，别让网页那边的调用一直挂着
        val once = java.util.concurrent.atomic.AtomicBoolean(false)
        val finish: (String?) -> Unit = { t -> if (once.compareAndSet(false, true)) done(t) }
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ finish(lastKnownToken(appCtx)) }, 15_000)
        runCatching {
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { t ->
                    if (t != null) appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_TOKEN, t).apply()
                    finish(t)
                }
                .addOnFailureListener { finish(lastKnownToken(appCtx)) }
        }.onFailure { finish(lastKnownToken(appCtx)) }
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return
        val name = if (java.util.Locale.getDefault().language == "zh") "消息通知" else "Notifications"
        nm.createNotificationChannel(NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_DEFAULT))
    }

    /** 只放行站内路径，防外部推送把 App 引到任意地址 */
    fun safeRoute(raw: String?): String? {
        val t = raw?.trim() ?: return null
        return if (t.startsWith("/") && !t.startsWith("//")) t else null
    }

    fun show(context: Context, title: String, body: String, route: String?) {
        if (!permissionGranted(context)) return
        ensureChannel(context)
        val target = safeRoute(route)
        val intent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            if (target != null) data = Uri.parse("askbible://open?route=${Uri.encode(target)}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pi = PendingIntent.getActivity(
            context, (System.currentTimeMillis() % Int.MAX_VALUE).toInt(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val n = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        runCatching { NotificationManagerCompat.from(context).notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), n) }
    }
}

class AskBibleMessagingService : FirebaseMessagingService() {
    override fun onCreate() {
        Push.ensureInit(applicationContext) // 进程被推送拉起、网页还没开时也要先把 Firebase 初始化好
        super.onCreate()
    }

    override fun onNewToken(token: String) {
        Push.onNewToken(applicationContext, token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        // 静默数据消息：立即拉一次网页热更包，用来催全量手机尽快换新版
        if (message.data["action"] == "pack.check") {
            me.askbible.native_.data.AppPackStore.refreshInBackground(applicationContext, force = true)
            return
        }
        val title = message.notification?.title ?: message.data["title"] ?: return
        val body = message.notification?.body ?: message.data["body"] ?: ""
        Push.show(applicationContext, title, body, message.data["route"])
    }
}
