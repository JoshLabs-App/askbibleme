import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "me.askbible.native_"
    compileSdk = 36

    defaultConfig {
        // Josh 2026-09-14：Play 沿用 me.askbible 顶替 RN 版；debug 加后缀仍是 me.askbible.native，可与商店版并排装
        applicationId = "me.askbible"
        minSdk = 26
        targetSdk = 36
        // 必须大于 Play 上 RN 版已用过的 versionCode（RN android/app/build.gradle = 238）
        versionCode = 303
        versionName = "1.0.104"
        buildConfigField("long", "BUILD_EPOCH_MS", "${System.currentTimeMillis()}L")
        // O-71 远程推送：Firebase（项目 askbibleme）客户端配置构建时从 00 读入；缺文件则推送关闭，不影响构建
        val fcm = readFcmConfig()
        // 「最后一版壳」：正式包缺推送配置就停下，免得打出一个永远收不到推送的包
        val releasing = gradle.startParameter.taskNames.any { t ->
            val n = t.lowercase()
            !n.contains("debug") && !n.contains("test") && (n.contains("assemble") || n.contains("bundle") || n.contains("install") || n.startsWith(":app:a"))
        }
        val fcmRequired = listOf("apiKey", "projectId", "senderId", "me.askbible", "me.askbible.native")
        if (releasing && fcmRequired.any { fcm[it].isNullOrBlank() }) {
            throw GradleException("缺少 ~/Desktop/APP/00/projects/01AskBible/firebase/google-services.json（远程推送配置），正式包不能缺")
        }
        buildConfigField("String", "FCM_API_KEY", "\"${fcm["apiKey"] ?: ""}\"")
        buildConfigField("String", "FCM_PROJECT_ID", "\"${fcm["projectId"] ?: ""}\"")
        buildConfigField("String", "FCM_SENDER_ID", "\"${fcm["senderId"] ?: ""}\"")
        buildConfigField("String", "FCM_APP_ID_MAIN", "\"${fcm["me.askbible"] ?: ""}\"")
        buildConfigField("String", "FCM_APP_ID_NATIVE", "\"${fcm["me.askbible.native"] ?: ""}\"")
        ndk {
            abiFilters += "arm64-v8a"
        }
    }

    // 上传签名凭据：优先读本目录 keystore.properties，回退 00 保险箱（gitignore，不入库）
    val localKeystoreProps = rootProject.file("keystore.properties")
    val vaultDir = File(System.getProperty("user.home"), "Desktop/APP/00/projects/01AskBible/apps/askbible-mobile/android")
    val vaultKeystoreProps = File(vaultDir, "keystore.properties")
    val uploadProps = if (localKeystoreProps.exists()) localKeystoreProps else vaultKeystoreProps
    signingConfigs {
        if (uploadProps.exists()) create("upload") {
            val p = Properties().apply { uploadProps.inputStream().use { load(it) } }
            val storeName = p.getProperty("MYAPP_UPLOAD_STORE_FILE") ?: "upload.keystore"
            val localStore = rootProject.file(storeName)
            storeFile = if (localStore.exists()) localStore else File(vaultDir, "app/$storeName")
            storePassword = p.getProperty("MYAPP_UPLOAD_STORE_PASSWORD")
            keyAlias = p.getProperty("MYAPP_UPLOAD_KEY_ALIAS")
            keyPassword = p.getProperty("MYAPP_UPLOAD_KEY_PASSWORD")
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".native"
            buildConfigField("boolean", "SELF_UPDATE", "false")
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            signingConfigs.findByName("upload")?.let { signingConfig = it }
            // Play 版严禁自带「下载 APK 就地安装」，会被下架；商店渠道由 Play 自己推更新
            buildConfigField("boolean", "SELF_UPDATE", "false")
        }
        /**
         * 下载页（media.askbible.me/download.html）分发的包。
         * 和 release 一样的 applicationId 和签名（所以能覆盖升级老的网页版），
         * 唯一区别是开了 SELF_UPDATE：进 App 查 version.json，有新版就弹窗下载安装。
         * deploy_android.py 走的就是这个变体（.android-deploy.json 的 gradle_task）。
         */
        create("web") {
            initWith(getByName("release"))
            matchingFallbacks += listOf("release")
            buildConfigField("boolean", "SELF_UPDATE", "true")
        }
        /**
         * 侧载到真机用：和 release 完全一样（同一把 upload key、不开 minify），
         * 只是 applicationId 带 .native 后缀，能和商店版 me.askbible 并排装。
         *
         * 为什么要它：手机上的 me.askbible 是 Play 装的，被 Play App Signing 重签过，
         * 本地 upload key 打的包覆盖不上去（INSTALL_FAILED_UPDATE_INCOMPATIBLE），
         * 而卸载重装会清掉 Josh 手机上的登录和设置。
         * 「装到手机一律 Release」（APP/CLAUDE.md 7.0）和「别清真机数据」两条规矩，
         * 靠这个变体同时满足。对应 8.2 里的 gradle_task: assembleSideloadRelease。
         */
        create("sideload") {
            initWith(getByName("release"))
            applicationIdSuffix = ".native"
            matchingFallbacks += listOf("release")
            buildConfigField("boolean", "SELF_UPDATE", "false")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true; buildConfig = true }
}

// core 为了 JVM 对拍带了 org.json；Android 框架自带同名类，这里排除掉避免重复
configurations.all { exclude(group = "org.json", module = "json") }

dependencies {
    implementation(project(":core"))
    implementation(platform("androidx.compose:compose-bom:2025.01.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-session:1.5.1")
    // 商店版的应用内更新（Play 官方；站外分发版走自家的 AppUpdater）
    implementation("com.google.android.play:app-update-ktx:2.1.0")
    // 商店版的应用内评价（站外版没有这个入口，跳 Play 商店页）
    implementation("com.google.android.play:review-ktx:2.0.2")
    // O-71 远程推送预埋（只取令牌 + 点通知开路由，推送内容由服务端 / 网页决定）
    implementation("com.google.firebase:firebase-messaging:24.1.0")
    debugImplementation("androidx.compose.ui:ui-tooling")
}

/** 读 00 里的 google-services.json，取出推送需要的几项（不是密钥，但按规定只存 00）。 */
fun readFcmConfig(): Map<String, String> {
    val f = File(System.getProperty("user.home"), "Desktop/APP/00/projects/01AskBible/firebase/google-services.json")
    if (!f.exists()) return emptyMap()
    @Suppress("UNCHECKED_CAST")
    val json = groovy.json.JsonSlurper().parse(f) as Map<String, Any?>
    val info = json["project_info"] as Map<String, Any?>
    val out = mutableMapOf(
        "projectId" to info["project_id"].toString(),
        "senderId" to info["project_number"].toString(),
    )
    for (c in json["client"] as List<Map<String, Any?>>) {
        val ci = c["client_info"] as Map<String, Any?>
        val pkg = (ci["android_client_info"] as Map<String, Any?>)["package_name"].toString()
        out[pkg] = ci["mobilesdk_app_id"].toString()
        if (pkg == "me.askbible") out["apiKey"] = ((c["api_key"] as List<Map<String, Any?>>)[0]["current_key"]).toString()
    }
    return out
}
