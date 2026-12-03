package me.askbible.native_.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import me.askbible.native_.data.AppLocale
import me.askbible.native_.data.MemberAuthStore
import me.askbible.native_.data.Parchment
import me.askbible.native_.data.SiteCopy

/**
 * 登录页（DECISIONS D-44：羊皮卷底、窄栏版心，6 位邮箱验证码无密码登录/自动建号，消除浏览器回调故障，与 iOS `LoginView` 对齐）。
 */
@Composable
fun LoginScreen(
    auth: MemberAuthStore,
    locale: AppLocale,
    onBack: () -> Unit,
    onRegister: () -> Unit = {},
    onDone: () -> Unit,
    theme: Parchment = LocalParchment.current,
) {
    AuthPage(locale, SiteCopy.t("auth.pageTitle", locale), onBack, theme) {
        EmailOtpForm(auth = auth, locale = locale, theme = theme, onDone = onDone)
    }
}

/** 兼容旧路由：无密码验证码已统一登录与自动注册 */
@Composable
fun RegisterScreen(
    auth: MemberAuthStore,
    locale: AppLocale,
    onBack: () -> Unit,
    onLogin: () -> Unit = {},
    onDone: () -> Unit,
    theme: Parchment = LocalParchment.current,
) {
    LoginScreen(auth = auth, locale = locale, onBack = onBack, onRegister = onLogin, onDone = onDone, theme = theme)
}

/** 登录页与欢迎页共用的 6 位邮箱验证码表单（含 45 秒重发倒计时与更换邮箱） */
@Composable
fun EmailOtpForm(
    auth: MemberAuthStore,
    locale: AppLocale,
    theme: Parchment,
    onDone: () -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var stepSent by remember { mutableStateOf(false) }
    // 有配对数字 = 只走「确认登录」，邮件里没有验证码（JOSHUA 2026-12-02 O-58）；只有商店审核演示账号才露验证码框
    var linkOnly by remember { mutableStateOf(false) }
    var pending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var cooldown by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(cooldown) {
        if (cooldown > 0) {
            delay(1000L)
            cooldown -= 1
        }
    }

    fun sendCode() {
        if (pending) return
        val clean = email.trim().lowercase()
        if (!clean.contains("@") || !clean.contains(".")) {
            error = SiteCopy.t("native.otpInvalidEmail", locale)
            return
        }
        pending = true; error = null
        scope.launch {
            val err = auth.sendOtp(clean, locale.tag)
            pending = false
            if (err != null) {
                error = if (err == "network") SiteCopy.t("auth.errorNetwork", locale) else SiteCopy.localizeKnown(err, locale)
            } else {
                email = clean
                linkOnly = auth.emailLinkPick != null
                stepSent = true
                cooldown = 45
            }
        }
    }

    // 邮件「确认登录」后每 2 秒轮询，且从邮箱/浏览器切回 App（ON_RESUME）时 0ms 立即检查，点对数字即自动登进
    val linkPick = auth.emailLinkPick
    var pollingLink by remember { mutableStateOf(false) }
    suspend fun checkLinkOnce() {
        if (pending || pollingLink) return
        pollingLink = true
        val outcome = try {
            auth.pollEmailLink(locale.tag)
        } finally {
            pollingLink = false
        }
        when (outcome) {
            MemberAuthStore.EmailLinkOutcome.DONE -> onDone()
            MemberAuthStore.EmailLinkOutcome.EXPIRED -> error = SiteCopy.t("native.linkExpired", locale)
            MemberAuthStore.EmailLinkOutcome.WAITING -> Unit
        }
    }
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, stepSent, linkPick) {
        if (!stepSent || linkPick == null) return@DisposableEffect onDispose {}
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                scope.launch { checkLinkOnce() }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(stepSent, linkPick) {
        if (!stepSent || linkPick == null) return@LaunchedEffect
        while (auth.emailLinkPick != null) {
            delay(2000L)
            checkLinkOnce()
        }
    }

    fun verifyCode() {
        if (pending) return
        val digits = code.filter { it.isDigit() }
        if (digits.length != 6) {
            error = SiteCopy.t("native.otpInvalidCode", locale)
            return
        }
        pending = true; error = null
        scope.launch {
            val err = auth.verifyOtp(email = email, code = digits, locale = locale.tag)
            pending = false
            if (err != null) {
                error = if (err == "network") SiteCopy.t("auth.errorNetwork", locale) else SiteCopy.localizeKnown(err, locale)
            } else {
                onDone()
            }
        }
    }

    if (!stepSent) {
        Text(
            SiteCopy.t("native.otpIntro", locale),
            Modifier.fillMaxWidth(),
            color = theme.muted.toColor(),
            fontSize = 13.sp,
            lineHeight = 19.sp,
        )
        AuthField(SiteCopy.t("auth.email", locale), email, { email = it }, locale, theme, KeyboardType.Email)
        error?.let { AuthErrorText(it, locale) }
        AuthSubmit(SiteCopy.t("native.otpSendCode", locale), pending, locale, theme) { sendCode() }
    } else {
        Text(
            SiteCopy.f("native.otpSentTo", mapOf("email" to email.trim()), locale),
            Modifier.fillMaxWidth().padding(top = 6.dp),
            color = theme.muted.toColor(),
            fontSize = 13.sp,
            lineHeight = 19.sp,
        )
        if (linkPick != null) {
            Text(
                linkPick.toString(),
                Modifier.fillMaxWidth().padding(top = 8.dp),
                color = theme.ink.toColor(),
                fontSize = 44.sp,
                lineHeight = 52.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Text(
                SiteCopy.t("native.linkPick", locale),
                Modifier.fillMaxWidth().padding(bottom = 6.dp),
                color = theme.muted.toColor(),
                fontSize = 13.sp,
                lineHeight = 19.sp,
                textAlign = TextAlign.Center,
            )
        }
        if (!linkOnly) {
            AuthField(
                SiteCopy.t("native.otpCodeLabel", locale),
                code,
                { next -> code = next.filter { it.isDigit() }.take(6) },
                locale,
                theme,
                KeyboardType.Number,
            )
        }
        error?.let { AuthErrorText(it, locale) }
        if (!linkOnly) {
            AuthSubmit(SiteCopy.t("native.otpVerifySubmit", locale), pending, locale, theme) { verifyCode() }
        }
        Row(
            Modifier.fillMaxWidth().padding(top = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                if (cooldown > 0) SiteCopy.f("native.otpResendIn", mapOf("n" to cooldown.toString()), locale)
                else SiteCopy.t("native.otpResend", locale),
                Modifier.padding(vertical = 8.dp).clickableNoRipple { if (!pending && cooldown == 0) sendCode() },
                color = if (cooldown > 0) theme.faint.toColor() else theme.muted.toColor(),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
            )
            Text(
                SiteCopy.t("native.otpChangeEmail", locale),
                Modifier.padding(vertical = 8.dp).clickableNoRipple {
                    if (!pending) {
                        stepSent = false
                        code = ""
                        error = null
                        auth.clearEmailLink()
                    }
                },
                color = theme.accentOt.toColor(),
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

@Composable
private fun AuthPage(locale: AppLocale, title: String, onBack: () -> Unit, theme: Parchment, content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize()) {
        ParchmentBackground(theme = theme)
        Column(
            Modifier.fillMaxSize().statusBarsPadding().imePadding().verticalScroll(rememberScrollState())
                .padding(PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 28.dp)),
        ) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(theme.surface.toColor())
                        .border(1.dp, theme.border.toColor(), CircleShape)
                        .clickableNoRipple(onBack),
                    contentAlignment = Alignment.Center,
                ) {
                    MaterialIcon(MI.CHEVRON_LEFT, 22f, theme.ink.toColor())
                }
            }
            Text(locale.zh(title), Modifier.fillMaxWidth().padding(top = 12.dp), color = theme.ink.toColor(), fontSize = 24.sp, lineHeight = 32.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            Text(SiteCopy.t("native.otpIntro", locale), Modifier.fillMaxWidth().padding(top = 8.dp), color = theme.muted.toColor(), fontSize = 14.5.sp, lineHeight = 22.sp, textAlign = TextAlign.Center)
            Spacer(Modifier.height(24.dp))
            content()
        }
    }
}

@Composable
fun AuthField(label: String, value: String, onChange: (String) -> Unit, locale: AppLocale, theme: Parchment, keyboard: KeyboardType, secure: Boolean = false) {
    Text(locale.zh(label), Modifier.padding(top = 10.dp), color = theme.muted.toColor(), fontSize = 14.5.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold)
    Spacer(Modifier.height(8.dp))
    BasicTextField(
        value = value, onValueChange = onChange, singleLine = true,
        textStyle = parchmentInputTextStyle(
            color = theme.ink.toColor(),
            fontSize = 17.sp,
            lineHeight = 24.sp,
        ),
        cursorBrush = SolidColor(theme.accentOt.toColor()),
        keyboardOptions = KeyboardOptions(keyboardType = keyboard),
        visualTransformation = if (secure) PasswordVisualTransformation() else VisualTransformation.None,
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 50.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(theme.surface.toColor())
            .border(1.dp, theme.borderStrong.toColor(), RoundedCornerShape(12.dp)),
        decorationBox = { inner ->
            Box(
                Modifier.padding(horizontal = 14.dp, vertical = 13.dp),
                contentAlignment = Alignment.CenterStart,
            ) { inner() }
        },
    )
}

@Composable
fun AuthErrorText(text: String, locale: AppLocale) {
    Text(SiteCopy.localizeKnown(text, locale), Modifier.fillMaxWidth().padding(top = 8.dp), color = Color(0xFFB42318), fontSize = 13.sp, lineHeight = 19.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center)
}

@Composable
fun AuthSubmit(title: String, pending: Boolean, locale: AppLocale, theme: Parchment, onClick: () -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .padding(top = 18.dp)
            .heightIn(min = 50.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(theme.accentOt.toColor())
            .alpha(if (pending) 0.55f else 1f)
            .clickableNoRipple(onClick),
        contentAlignment = Alignment.Center,
    ) {
        if (pending) CircularProgressIndicator(color = Color(0xFFFFFBF4), strokeWidth = 2.dp, modifier = Modifier.padding(12.dp).height(24.dp))
        else Text(locale.zh(title), color = Color(0xFFFFFBF4), fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold)
    }
}
