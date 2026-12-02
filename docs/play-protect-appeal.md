# Play Protect 申诉材料（O-57，2026-12-02）

官网 APK 安装时出现红色「有害应用」警告，向 Google 申诉误报。2026-12-02 JOSHUA 登录后让我代为提交，已提交。

## 申诉入口

- Google Play Protect 申诉表单：<https://support.google.com/googleplay/android-developer/contact/protectappeals>
  （打不开就在 Play Console 帮助里搜「Play Protect appeals」）
- 用开发者账号登录后填写；APK 用下面的直链，或下载后上传。

## 要填的内容

| 栏目 | 填写 |
|---|---|
| 应用名称 | AskBible.me |
| 包名 | `me.askbible` |
| 版本 | 填当时线上 `https://media.askbible.me/version.json` 里的 `version` / `versionCode` |
| APK 下载链接 | `https://media.askbible.me/downloads/android/AskBible-latest.apk` |
| 签名证书 SHA-256 | 见下方「签名指纹」（已在「Android 开发人员验证」登记并验证，2026-09-26） |
| 同一应用的 Play 商店页 | `https://play.google.com/store/apps/details?id=me.askbible` |

### 情况说明（可直接粘贴，英文）

> AskBible.me is a Bible reading and audio app published by us on Google Play (package `me.askbible`). We also offer the same app as a direct APK download on our official website (askbible.me/app) for users without Google Play.
>
> The website APK is signed with our own upload key (the Play version is re-signed by Play App Signing), and this signing key is registered and verified in Android Developer Verification. Play Protect currently shows a "harmful app" warning when users install the website APK.
>
> The website build includes `REQUEST_INSTALL_PACKAGES` only to update itself: it downloads our own APK from our own domain (media.askbible.me), verifies its size and SHA-256 against our version manifest, and asks the user to tap "Update now" before handing it to the system installer. It does not install any other app.
>
> We believe the warning is a false positive and kindly ask for a review.

### 中文对照（给 JOSHUA 看）

AskBible.me 是我们在 Google Play 上架的读经与音频 App。官网另提供同一个 App 的安装包，给没有 Google Play 的用户。官网包用我们自己的上传密钥签名（Play 版由 Google 重签），这把密钥已在「Android 开发人员验证」登记并通过。官网包带「安装应用」权限只为了更新自己：从我们自己的域名下载我们自己的安装包，核对大小和 SHA-256，用户点「立即更新」才交给系统安装器，不会安装任何别的应用。我们认为这是误报，请求复核。

## 签名指纹

`9A:4D:40:34:28:5A:42:9D:A9:99:CE:CF:80:17:59:C8:35:BA:45:D1:5B:2A:F0:AD:33:71:14:AD:D4:96:C0:49`

（`apksigner verify --print-certs` 读自 1.0.75 官网包，与 2026-09-26 已登记验证的 `9A:4D…` 一致）

## 结果

- 提交日期：2026-12-02（Claude 代填，JOSHUA 已登录的 Google 账号；页面回执「Your email has been sent」）
- 填写：Developer name `JoshLabs`；包名 `me.askbible`；SHA256 `94b2336b501cee17275dbb4cdb0072af22e44583db94e4525645f4dae87a3eaa`（1.0.75 官网包）；说明即上方英文（968 字符，表单上限 1000）
- 表单要求先把 APK 传到 VirusTotal：已上传，结果 **0/67 无引擎报毒**：<https://www.virustotal.com/gui/file/94b2336b501cee17275dbb4cdb0072af22e44583db94e4525645f4dae87a3eaa>
- 回复：Google 说明「申诉决定为终审、不会回复」。只能过几天在新手机上重装官网包看红色警告还在不在。
- 以后新版本若又被标：同一表单再交一次，SHA256 换成新包的（version.json 里的 `apkSha256`），先传 VirusTotal。
