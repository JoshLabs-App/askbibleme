# 不死壳反审：这一版苹果 / 安卓能不能当「最后一次发版」（2026-12-09）

目标（JOSHUA 2026-12-09）：这次 iOS / 安卓发布后，以后所有更新都靠网页热更，不再发新安装包。
结论：**骨架已经对了，但还有 3 处必须这次补进壳里，否则迟早还要再发一版**；另有几条永久约束，网页以后改版必须守住。待决条目见 `docs/OPEN-ITEMS.md` O-71。

## 一、已经做对的（不用动）

| 项 | 现状 | 位置 |
|---|---|---|
| 整个界面是一块网页 | 两端根视图只剩一个全屏 `AppPackWebView(pureWebShell: true)`，底栏 / 首页 / 播放坞都由网页画 | `AskBibleApp.swift:235`、`MainActivity.kt:404` |
| 热更包 | `v4/app-pack/pack-manifest.json` 增量下载、逐文件 sha256、6 秒看门狗失败自动回滚 + 坏包隔离、preview / stable 两档 | `AppPackStore.swift`、`AppPackStore.kt` |
| 协议代际锁 | 壳只认 `shellProtocolVersion <= 1`，更高的包不装、停在最后一个兼容包 | `AppPackManifest.swift:44` |
| 域名可换 | 候选域从 `v2/endpoints.json` 远程下发，内置域垫底；热更包也从这些域取 | `Endpoints.swift` |
| 深链 | 任意路径原样交给网页路由，新页面不用改壳 | `AskBibleApp.swift:55` |
| 音频 | 经文通道接受任意 https 地址 + 标题，新音频类型可借用，锁屏 / 后台照常 | `AskBibleBridgeAudio.swift:77` |
| 安卓渠道 | 官网版自更新（装 APK 权限）只在 `sideload/web` 变体，Play 版不带 | `AndroidManifest.xml:74` |

## 二、这次发版前必须补（不补就一定还要再发版）

1. **热更包没有签名**。现在只校验「文件和清单里的 sha256 一致」，清单本身没人签。谁能改 R2 桶或 `endpoints.json`（例如密钥泄露），就能往所有手机推任意代码，而这份代码能调登录、提醒、分享等原生接口。以后再想加签名，又得发版。
   做法：清单加 ECDSA P-256 签名（网页里 `lib/home-prayer-pools/remote-config.ts` 已在用同一套算法），壳里内置**两把**公钥（一把在用、一把备用，备用私钥离线存 `00/`），验签不过一律不装。
2. **iOS 通用链接只认 `askbible.me` / `www.askbible.me`**（`AskBible.entitlements`）。D-356 之后对外分享的是 `xd.askbible.me` 等子域，代码里认了 `xd`，但授权文件没写，苹果不会把这些链接交给 App。以后再开新子域也要发版。
   做法：iOS 加 `applinks:*.askbible.me`（保留根域）；安卓 intent-filter 加 `*.askbible.me`。关联文件 AASA / assetlinks 线上已就绪（`xd` 实测 200）。
3. **安卓地图回到了 iframe**。D-300 为修三星「地图点不动 / 偶发闪退」做的原生 `MapAtlasWebView` 在纯壳模式下已没人调用，地图又是主网页里的 kd.askbible.me iframe——正是当年出事的结构。发版前必须在三星真机点验：地图能拖能点、切几次不闪退、播经不断。若复发，修法只能在网页侧（地图改同源或改整页跳转），要在发版前确认。

## 三、这次可以顺手预埋（按需，要不要由 JOSHUA 定）

- **远程推送**：iOS 授权里没有 `aps-environment`，现在只有本机定时提醒。将来想做「服务器推每日经文 / 新课上线通知」，不预埋就得再发版。
- **其他原生能力**：内购、相机 / 相册选图、Apple / Google 登录、生物识别。目前产品不需要；凡是没预埋的，将来加都要发版。

## 四、永久约束（以后网页改版必须守住）

1. **协议号永远停在 1，原生接口只加不改**。网页调用壳没有的方法时，iOS 回 `unsupported_method`、安卓回 `unknown_method`；网页每处调用都要接住失败、退回网页实现（`ExploreSiblingAppsCard.tsx:106` 是正确写法）。网页侧 `platform-adapter.ts` 目前不自动回退、也没有超时，建议补成统一兜底（纯网页改动，不用发版）。
2. **浏览器底线固定**：iOS 最低 17.0，WebKit 跟系统走，停在 iOS 17 的用户永远是 Safari 17；安卓 minSdk 26，没有 Google 服务的旧手机 WebView 可能很老。网页构建目标是 `es2022`，新 CSS / JS 特性上线前要对照这两条底线，发布门禁建议加一条旧内核检查。
3. **网页来源地址永不改**：iOS 是 `askbible-pack://`，安卓是 `https://pack.askbible.local`。本机存储（划重点、设置等 localStorage）绑在来源上，改了等于清空用户数据；新后端接口的 CORS 必须同时放行这两个来源。
4. **只能在壳里改、网页管不到的东西**（以后真要改只能发版，所以设计时尽量不碰）：锁屏播放信息（目前只有标题、没有封面）、桌面小组件样式、提醒通知样式、原生四路音频（经文 / 音乐 / 金句 / 环境声）的队列、循环、睡眠定时规则、本地数据库 6 个查询接口（`/local-db/chapter|search|translations|xrefs|info-edition|verse-timings`）、App 名称 / 图标 / 启动底色、权限弹窗文案。
5. **审核边界**：苹果允许 WebView 内容热更，但不能靠热更把 App 改成另一种用途；原生音频、离线库、小组件、提醒这些「非网站」能力要一直保留，防 4.2 / 2.5.2 被拒。

## 五、可清理但这次不建议动

原生旧界面（`HomeView`、`ShellTabBar`、`PlaybackDock*`、`DevotionalView`、安卓 `MapAtlasWebView`、iOS `AppUpdateChecker` 等）在纯壳下已不挂载，只占体积、不影响运行。作为「最后一版」，少改一行就少一分风险，建议保留；要删就单独一版先删、验完再当最终版。
