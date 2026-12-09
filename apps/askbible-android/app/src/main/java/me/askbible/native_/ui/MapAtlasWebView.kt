package me.askbible.native_.ui

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import me.askbible.native_.BuildConfig
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.MemberAuthStore
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.ShellMetrics
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.roundToInt

private const val TAG_MAP = "AskBibleMap"
private const val KANDAO_HOST = "kd.askbible.me"

private val USFM_TO_KANDAO_ID = mapOf(
    "EXO" to "EXOD", "DEU" to "DEUT", "JOS" to "JOSH", "JDG" to "JUDG", "RUT" to "RUTH",
    "1SA" to "1SAM", "2SA" to "2SAM", "1KI" to "1KGS", "2KI" to "2KGS", "1CH" to "1CHR",
    "2CH" to "2CHR", "EZR" to "EZRA", "EST" to "ESTH", "PSA" to "PS", "PRO" to "PROV",
    "ECC" to "ECCL", "SNG" to "SONG", "EZK" to "EZEK", "JOL" to "JOEL", "AMO" to "AMOS",
    "OBA" to "OBAD", "JON" to "JONAH", "NAM" to "NAH", "ZEP" to "ZEPH", "ZEC" to "ZECH",
    "MAT" to "MATT", "MRK" to "MARK", "LUK" to "LUKE", "JHN" to "JOHN", "ACT" to "ACTS",
    "1CO" to "1COR", "2CO" to "2COR", "PHP" to "PHIL", "1TH" to "1THESS", "2TH" to "2THESS",
    "1TI" to "1TIM", "2TI" to "2TIM", "TIT" to "TITUS", "PHM" to "PHLM", "1PE" to "1PET",
    "2PE" to "2PET", "1JN" to "1JOHN", "2JN" to "2JOHN", "3JN" to "3JOHN", "JUD" to "JUDE",
)

private val KANDAO_ID_TO_USFM = buildMap {
    for ((usfm, kd) in USFM_TO_KANDAO_ID) {
        put(kd.lowercase(), usfm)
    }
    put("exo", "EXO"); put("1ki", "1KI"); put("mat", "MAT"); put("mrk", "MRK")
    put("luk", "LUK"); put("jhn", "JHN"); put("act", "ACT")
}

internal fun buildKandaoSeamlessUrl(
    bookUsfm: String,
    chapter: Int,
    locale: AppLocale,
    topOffsetDp: Int,
    bottomOffsetDp: Int,
    initialTab: String? = null,
    customBaseUrl: String? = null,
): String {
    val normBook = bookUsfm.trim().uppercase().ifEmpty { "GEN" }
    val safeCh = maxOf(1, chapter)
    val targetBook = USFM_TO_KANDAO_ID[normBook] ?: normBook
    val parsedCustom = customBaseUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }
        ?.let { runCatching { Uri.parse(it) }.getOrNull() }
        ?.takeIf { !it.host.isNullOrBlank() }
    val builder = if (parsedCustom != null) {
        parsedCustom.buildUpon()
    } else {
        Uri.Builder()
            .scheme("https")
            .authority(KANDAO_HOST)
            .appendPath("")
    }
    return builder
        .appendQueryParameter("book", targetBook)
        .appendQueryParameter("ch", safeCh.toString())
        .appendQueryParameter("embed", "1")
        .appendQueryParameter("hud", "0")
        .appendQueryParameter("seamless", "1")
        .apply { if (!initialTab.isNullOrEmpty()) appendQueryParameter("tab", initialTab) }
        .appendQueryParameter("ref", "askbible-panorama")
        .appendQueryParameter("lang", locale.tag)
        .appendQueryParameter("topOffset", topOffsetDp.coerceIn(24, 120).toString())
        .appendQueryParameter("bottomOffset", bottomOffsetDp.coerceIn(72, 320).toString())
        .build()
        .toString()
}

class MapAtlasBridge(
    context: Context,
    var onNarrationStateChanged: (Boolean) -> Unit,
    var onCosmicToneChanged: (Boolean) -> Unit,
    var onChapterChanged: (String, Int) -> Unit,
) {
    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    var webViewRef: WeakReference<WebView>? = null

    @JavascriptInterface
    fun getPlatform(): String = "android"

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun haptic(kind: String) {
        val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (appContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            appContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        } ?: return
        if (!vibrator.hasVibrator()) return
        val ms = when (kind.lowercase()) {
            "selection" -> 8L
            "light" -> 12L
            "medium" -> 20L
            else -> 14L
        }
        runCatching { vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE)) }
    }

    @JavascriptInterface
    fun setStatusBarStyle(style: String, bgHex: String) {
        val isCosmic = style.equals("light", ignoreCase = true)
        mainHandler.post { onCosmicToneChanged(isCosmic) }
    }

    @JavascriptInterface
    fun share(jsonPayload: String): Boolean = false

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        val uri = runCatching { Uri.parse(url.trim()) }.getOrNull() ?: return
        val scheme = uri.scheme?.lowercase() ?: return
        if (scheme != "http" && scheme != "https") return
        mainHandler.post {
            runCatching {
                val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                appContext.startActivity(intent)
            }
        }
    }

    @JavascriptInterface
    fun syncAudioPlayback(jsonPayload: String) {
        val playing = runCatching { JSONObject(jsonPayload).optBoolean("playing", false) }.getOrDefault(false)
        mainHandler.post { onNarrationStateChanged(playing) }
    }

    @JavascriptInterface
    fun getPackStatusJson(): String = JSONObject()
        .put("platform", "android")
        .put("appVersion", BuildConfig.VERSION_NAME)
        .put("bundleId", "embedded")
        .put("isHotPack", false)
        .put("readyToSwap", false)
        .toString()

    @JavascriptInterface
    fun checkPackUpdateAsync() {}

    @JavascriptInterface
    fun commitPendingSwap() {}

    @JavascriptInterface
    fun onMapAudioEvent(src: String?, playing: Boolean) {
        val url = (src ?: "").lowercase()
        val isNarration = url.contains("fhl.net") || url.contains("unvdavid") || url.endsWith(".mp3")
        if (isNarration) {
            mainHandler.post { onNarrationStateChanged(playing) }
        }
    }

    @JavascriptInterface
    fun onMapStageTone(tone: String?) {
        val cosmic = tone.equals("cosmic", ignoreCase = true)
        mainHandler.post { onCosmicToneChanged(cosmic) }
    }

    @JavascriptInterface
    fun onMapChapterChanged(rawBookId: String?, chapter: Int) {
        val key = (rawBookId ?: "").trim().lowercase()
        if (key.isEmpty() || chapter < 1) return
        val usfm = KANDAO_ID_TO_USFM[key] ?: key.uppercase()
        mainHandler.post { onChapterChanged(usfm, chapter) }
    }
}

/**
 * 地图读经页（ShellTab.MAP）原生顶层 WebView 容器：
 * - 直接顶层加载 `kd.askbible.me` 无缝舞台（零跨域 OOPIF iframe、零双渲染进程暴涨、零 Adreno-GSL 共享纹理崩溃）；
 * - 开启免手势媒体播放（`mediaPlaybackRequiresUserGesture = false`），打通整章真人朗读与场景环境声景；
 * - 精准透传顶部打孔安全区与底部原生胶囊高度，并与原生三路音频保持互斥/压低联动。
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun MapAtlasWebView(
    bookId: String,
    chapter: Int,
    /** App 的统一播放坞正在播这一章：地图同步节号与导演取景（无论播停均由外壳接管底部播放坞） */
    shellPlaying: Boolean = false,
    shellVerse: Int? = null,
    chromeBottomDp: Int = 0,
    customBaseUrl: String? = null,
    locale: AppLocale = AppLocale.current,
    theme: Parchment = LocalParchment.current,
    authStore: MemberAuthStore? = null,
    onNarrationStateChanged: (Boolean) -> Unit = {},
    onCosmicToneChanged: (Boolean) -> Unit = {},
    onChapterChanged: (String, Int) -> Unit = { _, _ -> },
    onGoToBible: () -> Unit = {},
    onBack: () -> Unit = {},
) {
    val context = LocalContext.current
    val appContext = context.applicationContext

    val latestOnNarration by rememberUpdatedState(onNarrationStateChanged)
    val latestOnCosmic by rememberUpdatedState(onCosmicToneChanged)
    val latestOnChapterChanged by rememberUpdatedState(onChapterChanged)
    val latestOnBack by rememberUpdatedState(onBack)

    val sysInsets = WindowInsets.systemBars.asPaddingValues()
    val cutoutInsets = WindowInsets.displayCutout.asPaddingValues()
    val topSafeDp = maxOf(
        sysInsets.calculateTopPadding().value.roundToInt(),
        cutoutInsets.calculateTopPadding().value.roundToInt(),
        28,
    ) + 6
    val baseBottomDp = (ShellMetrics.tabRowHeight.dp + shellTabBarBottomInset()).value.roundToInt() + 8
    val bottomClearanceDp = maxOf(baseBottomDp, chromeBottomDp + 8)

    val initialBottomDp = maxOf(baseBottomDp, chromeBottomDp).coerceIn(72, 320)
    val allowedHost = remember(customBaseUrl) {
        customBaseUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }
            ?.let { runCatching { Uri.parse(it).host?.lowercase() }.getOrNull() }
            ?: KANDAO_HOST
    }
    val initialUrl = remember(locale.tag, customBaseUrl) {
        buildKandaoSeamlessUrl(
            bookUsfm = bookId,
            chapter = chapter,
            locale = locale,
            topOffsetDp = topSafeDp,
            bottomOffsetDp = initialBottomDp,
            initialTab = "read",
            customBaseUrl = customBaseUrl,
        )
    }

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var pageVisible by remember { mutableStateOf(false) }
    var pageFinished by remember { mutableStateOf(false) }
    var loadFailed by remember { mutableStateOf(false) }
    var reloadNonce by remember { mutableIntStateOf(0) }
    var autoRecoverCount by remember { mutableIntStateOf(0) }
    val initialNavBook = remember(initialUrl) {
        USFM_TO_KANDAO_ID[bookId.trim().uppercase()] ?: bookId.trim().uppercase()
    }
    var lastNavigatedKey by remember(reloadNonce, initialUrl) {
        mutableStateOf("$initialNavBook|${maxOf(1, chapter)}")
    }

    val authToken = authStore?.sessionToken ?: ""
    val authUser = authStore?.user
    val authSessionJson = remember(authToken, authUser?.id, authUser?.email, authUser?.name) {
        if (authToken.isNotBlank() && authUser != null) {
            JSONObject()
                .put("sessionToken", authToken)
                .put(
                    "user",
                    JSONObject()
                        .put("id", authUser.id)
                        .put("email", authUser.email)
                        .put("name", authUser.name.ifBlank { authUser.email }),
                )
                .toString()
        } else {
            "null"
        }
    }

    val bridge = remember(appContext) {
        MapAtlasBridge(
            context = appContext,
            onNarrationStateChanged = { playing -> latestOnNarration(playing) },
            onCosmicToneChanged = { cosmic -> latestOnCosmic(cosmic) },
            onChapterChanged = { b, c -> latestOnChapterChanged(b, c) },
        )
    }
    bridge.onNarrationStateChanged = { playing -> latestOnNarration(playing) }
    bridge.onCosmicToneChanged = { cosmic -> latestOnCosmic(cosmic) }
    bridge.onChapterChanged = { b, c -> latestOnChapterChanged(b, c) }

    fun injectBridgeAndSafeArea(wv: WebView) {
        val safeBottomSheetPx = bottomClearanceDp + 16
        val script = """
            (function(){
              try {
                var r = document.documentElement;
                if (r) {
                  r.style.setProperty('--native-safe-top', '${topSafeDp}px');
                  r.style.setProperty('--native-safe-bottom', '${safeBottomSheetPx}px');
                  r.style.setProperty('--embed-top-offset', '${topSafeDp}px');
                  r.style.setProperty('--embed-bottom-offset', '${bottomClearanceDp}px');
                }
                window.dispatchEvent(new MessageEvent('message', {
                  origin: 'https://askbible.me',
                  data: { type: 'askbible:bottom-offset', bottomOffset: $bottomClearanceDp }
                }));
                if (!window.__askbibleMapHooked) {
                  window.__askbibleMapHooked = true;
                  var origPlay = HTMLMediaElement.prototype.play;
                  HTMLMediaElement.prototype.play = function() {
                    var el = this;
                    try {
                      if (window.SeeBibleNative && window.SeeBibleNative.onMapAudioEvent) {
                        window.SeeBibleNative.onMapAudioEvent(el.currentSrc || el.src || '', true);
                      }
                      if (!el.__askbibleBound) {
                        el.__askbibleBound = true;
                        var notifyStop = function() {
                          try {
                            if (window.SeeBibleNative && window.SeeBibleNative.onMapAudioEvent) {
                              window.SeeBibleNative.onMapAudioEvent(el.currentSrc || el.src || '', false);
                            }
                          } catch (e) {}
                        };
                        el.addEventListener('pause', notifyStop);
                        el.addEventListener('ended', notifyStop);
                      }
                    } catch (e) {}
                    return origPlay.apply(this, arguments);
                  };
                  var origSetItem = Storage.prototype.setItem;
                  Storage.prototype.setItem = function(k, v) {
                    origSetItem.apply(this, arguments);
                    if (k === 'seebible_reading_plan_v1' && typeof v === 'string') {
                      try {
                        var st = JSON.parse(v);
                        var bid = st && st.bookId;
                        var ch = bid && st.currentChapterByBook ? st.currentChapterByBook[bid] : 0;
                        if (bid && ch > 0 && window.SeeBibleNative && window.SeeBibleNative.onMapChapterChanged) {
                          window.SeeBibleNative.onMapChapterChanged(String(bid), Number(ch));
                        }
                      } catch (e) {}
                    }
                  };
                  var lastTone = '';
                  var toneTimer = 0;
                  var syncTone = function() {
                    if (toneTimer) return;
                    toneTimer = setTimeout(function() {
                      toneTimer = 0;
                      var hdr = document.querySelector('.seamless-topbar');
                      if (hdr && window.SeeBibleNative && window.SeeBibleNative.onMapStageTone) {
                        var nextTone = hdr.classList.contains('is-cosmic-stage') ? 'cosmic' : 'parchment';
                        if (nextTone !== lastTone) {
                          lastTone = nextTone;
                          window.SeeBibleNative.onMapStageTone(nextTone);
                        }
                      }
                    }, 120);
                  };
                  var mo = new MutationObserver(syncTone);
                  mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
                  setTimeout(syncTone, 350);
                }
                window.dispatchEvent(new MessageEvent('message', {
                  origin: 'https://askbible.me',
                  data: { type: 'askbible:auth-sync', session: $authSessionJson }
                }));
              } catch (e) {}
            })();
        """.trimIndent()
        wv.evaluateJavascript(script, null)
    }

    LaunchedEffect(authSessionJson, bottomClearanceDp, topSafeDp) {
        webViewRef?.let { injectBridgeAndSafeArea(it) }
    }

    // 地图常驻时跟随播放坞换章（与网页 KandaoMapStage 同一条 askbible:navigate 消息，D-320）
    // 首帧 URL 已携带初始章，同章不重发，避免打断 3D 场景初始化
    val navBook = USFM_TO_KANDAO_ID[bookId.trim().uppercase()] ?: bookId.trim().uppercase()
    LaunchedEffect(navBook, chapter, pageFinished) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!pageFinished || navBook.isEmpty()) return@LaunchedEffect
        val targetKey = "$navBook|${maxOf(1, chapter)}"
        if (lastNavigatedKey == targetKey) return@LaunchedEffect
        lastNavigatedKey = targetKey
        val js = "window.dispatchEvent(new MessageEvent('message',{origin:'https://askbible.me',data:{type:'askbible:navigate',bookId:'$navBook',chapter:${maxOf(1, chapter)}}}));"
        wv.evaluateJavascript(js, null)
    }
    LaunchedEffect(navBook, chapter, pageFinished, shellPlaying, shellVerse, bottomClearanceDp) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!pageFinished) return@LaunchedEffect
        val verseLiteral = shellVerse?.takeIf { it >= 1 }?.toString() ?: "null"
        val data = "{type:'askbible:shell-player',active:true,playing:$shellPlaying,bookId:'$navBook',chapter:${maxOf(1, chapter)},verse:$verseLiteral,bottomOffset:$bottomClearanceDp}"
        val js = "window.dispatchEvent(new MessageEvent('message',{origin:'https://askbible.me',data:$data}));"
        wv.evaluateJavascript(js, null)
        delay(500L)
        wv.evaluateJavascript(js, null)
    }

    LaunchedEffect(webViewRef, reloadNonce) {
        if (webViewRef != null && !pageVisible) {
            delay(900L)
            pageVisible = true
        }
    }

    BackHandler(enabled = true) {
        val wv = webViewRef
        if (wv == null || loadFailed || !pageFinished) {
            latestOnBack()
            return@BackHandler
        }
        val closeOverlayJs = """
            (function(){
              var closeSelectors = [
                '.bc-picker-scrim .ios-sheet-close',
                '.person-card-scrim .person-card-close',
                '.scripture-drawer.is-open .scripture-head-close',
                '.journey-catalog-drawer.is-open .journey-catalog-close'
              ];
              for (var i = 0; i < closeSelectors.length; i++) {
                var btn = document.querySelector(closeSelectors[i]);
                if (btn) { btn.click(); return true; }
              }
              var scrim = document.querySelector('.bc-picker-scrim, .person-card-scrim');
              if (scrim) { scrim.click(); return true; }
              return false;
            })();
        """.trimIndent()
        val done = AtomicBoolean(false)
        val fallbackHandler = Handler(Looper.getMainLooper())
        val fallbackRunnable = Runnable {
            if (done.compareAndSet(false, true)) {
                latestOnBack()
            }
        }
        fallbackHandler.postDelayed(fallbackRunnable, 280L)
        wv.evaluateJavascript(closeOverlayJs) { handled ->
            fallbackHandler.removeCallbacks(fallbackRunnable)
            if (done.compareAndSet(false, true) && handled != "true") {
                latestOnBack()
            }
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            latestOnNarration(false)
            latestOnCosmic(false)
            webViewRef?.let { wv ->
                runCatching {
                    wv.evaluateJavascript(
                        "document.querySelectorAll('audio').forEach(function(a){try{a.pause();}catch(e){}});",
                        null,
                    )
                    (wv.parent as? ViewGroup)?.removeView(wv)
                    wv.stopLoading()
                    wv.destroy()
                }
            }
            webViewRef = null
        }
    }

    val coverAlpha by animateFloatAsState(
        targetValue = if (pageVisible) 0f else 1f,
        animationSpec = tween(durationMillis = 160),
        label = "mapAtlasCoverAlpha",
    )
    val bgColorInt = theme.canvas.argb.toInt()

    Box(Modifier.fillMaxSize()) {
        ParchmentBackground(theme = theme)

        if (!loadFailed) {
            androidx.compose.runtime.key(reloadNonce, initialUrl) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    WebView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        )
                        setBackgroundColor(bgColorInt)
                        setLayerType(View.LAYER_TYPE_HARDWARE, null)
                        overScrollMode = View.OVER_SCROLL_NEVER
                        isVerticalScrollBarEnabled = false
                        isHorizontalScrollBarEnabled = false
                        setOnLongClickListener { true }
                        isLongClickable = false
                        isFocusable = true
                        isFocusableInTouchMode = true
                        settings.apply {
                            javaScriptEnabled = true
                            domStorageEnabled = true
                            databaseEnabled = true
                            mediaPlaybackRequiresUserGesture = false
                            allowFileAccess = false
                            allowContentAccess = false
                            useWideViewPort = true
                            loadWithOverviewMode = true
                            setSupportZoom(false)
                            builtInZoomControls = false
                            displayZoomControls = false
                        }
                        bridge.webViewRef = WeakReference(this)
                        addJavascriptInterface(bridge, "SeeBibleNative")
                        webChromeClient = object : WebChromeClient() {
                            override fun onConsoleMessage(cm: ConsoleMessage?): Boolean {
                                if (cm != null && cm.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                                    Log.w(TAG_MAP, "[JS] ${cm.message()} @${cm.lineNumber()}")
                                }
                                return true
                            }
                        }
                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(
                                view: WebView?,
                                request: WebResourceRequest?,
                            ): Boolean {
                                val uri = request?.url ?: return false
                                if (!request.isForMainFrame) return false
                                val host = uri.host?.lowercase() ?: ""
                                if (host == KANDAO_HOST || host == allowedHost) return false
                                bridge.openExternalUrl(uri.toString())
                                return true
                            }

                            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                pageFinished = false
                            }

                            override fun onPageCommitVisible(view: WebView?, url: String?) {
                                pageVisible = true
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                pageVisible = true
                                pageFinished = true
                                view?.let { injectBridgeAndSafeArea(it) }
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: WebResourceError?,
                            ) {
                                if (request?.isForMainFrame == true) {
                                    Log.w(TAG_MAP, "Main frame load error: ${error?.description}")
                                    loadFailed = true
                                    pageVisible = true
                                    pageFinished = false
                                }
                            }

                            override fun onRenderProcessGone(
                                view: WebView?,
                                detail: RenderProcessGoneDetail?,
                            ): Boolean {
                                Log.w(TAG_MAP, "Map WebView render process gone (didCrash=${detail?.didCrash()})")
                                runCatching {
                                    (view?.parent as? ViewGroup)?.removeView(view)
                                    view?.destroy()
                                }
                                webViewRef = null
                                pageFinished = false
                                if (autoRecoverCount < 1) {
                                    autoRecoverCount += 1
                                    loadFailed = false
                                    pageVisible = false
                                    reloadNonce += 1
                                } else {
                                    loadFailed = true
                                    pageVisible = true
                                }
                                return true
                            }
                        }
                        webViewRef = this
                        loadUrl(initialUrl)
                    }
                },
                update = { wv ->
                    wv.setBackgroundColor(bgColorInt)
                },
            )
            }
        }

        if (loadFailed) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 28.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = AppLocale.pick("当前处于离线或弱网环境", "3D Atlas requires an internet connection", locale),
                    color = theme.ink.toColor(),
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = AppLocale.pick(
                        "3D 圣地高程与实景需要联网加载；圣经全文仍可完整离线阅读。",
                        "3D terrain and scenes load online; full Scripture remains available offline.",
                        locale,
                    ),
                    color = theme.muted.toColor(),
                    fontSize = 13.5.sp,
                    lineHeight = 20.sp,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(18.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFB55D08))
                            .clickableNoRipple {
                                loadFailed = false
                                pageVisible = false
                                pageFinished = false
                                reloadNonce += 1
                            }
                            .padding(horizontal = 18.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = AppLocale.pick("重新加载", "Retry", locale),
                            color = Color(0xFFFAF6EE),
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.dp, theme.borderStrong.toColor(), RoundedCornerShape(12.dp))
                            .clickableNoRipple { onGoToBible() }
                            .padding(horizontal = 18.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = AppLocale.pick("前往圣经", "Open Bible", locale),
                            color = theme.ink.toColor(),
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }

        if (coverAlpha > 0.01f && !loadFailed) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .alpha(coverAlpha),
            ) {
                ParchmentBackground(theme = theme)
            }
        }
    }
}
