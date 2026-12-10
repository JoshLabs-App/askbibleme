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

## 六、实施结果与多 AI 复审（2026-12-09，D-364）

JOSHUA「都按推荐加，做完再反审，多 AI 审查」。已实施：清单签名（三把钥匙 primary < backup < cold）、旧 `ui.web-pack` 通道停用、iOS `applinks:*.askbible.me`、远程推送预埋（APNs / FCM）、静默推送 `pack.check` 立即拉新包、网页桥接自动回退。

复审：Codex、Antigravity（Gemini）、独立 Claude 子代理三家只看代码各审一遍，共 ~30 条，去重后修了这些：

| 问题（几家提到） | 处理 |
|---|---|
| 旧的合法签名清单可被重放降级（三家） | 两端只装 `builtAt` 不早于在用包 / 内置包的清单；上传与晋升也拦「比线上旧」的包 |
| backup 换签后 primary 仍被信任，轮换形同虚设（三家） | 钥匙代际：壳见过更高代际签的 **stable** 清单后永久拒收低代际；新增第三把 cold 钥，可再轮换一次 |
| 泄露的钥匙签一个「未来时间」包，把换钥后的正常包全挡住（Antigravity） | builtAt 晚于「现在 + 2 天」一律不信；换到更高代际时不套用旧防回滚线 |
| preview 试新钥会误烧旧钥（Antigravity） | 只有 stable 通道提升代际 |
| 边缘 Worker 漏了 preview 签名清单的不缓存规则（Antigravity） | 已补 |
| 安卓推送令牌刷新时网页没开就丢、回调强引用 WebView、进程被推送拉起时 Firebase 没初始化（三家） | 令牌落盘、弱引用监听、服务 onCreate 先初始化、取令牌最多等 15 秒 |
| iOS 静默推送没有 30 秒时限、等待令牌超时项累积、getToken 不绑定刷新事件 | 25 秒先交差、超时摘除、getToken 也绑定 |
| 没私钥出包只警告 / 正式 APK 缺推送配置照样打包 | 两处都直接失败 |
| 安卓 13+ 没问过权限时报 denied | 区分 `notDetermined` |

不改的：JSON 重复键（只有持私钥的人能造）、安卓 `java.util.Base64`（minSdk 26 已满足）、通配 AASA 回退主域（苹果不回退，已逐个核对兄弟子域各有自己的 AASA）、preview 信封不绑通道（预览包也是自己出的正式构建）。

测试：iOS `AppPackStoreTests` 16 个、安卓 `:core:test` 全过，含「Node 真私钥签 → 两端内置公钥验」跨端对拍样本 `shared-fixtures/pack-signed-sample.json`；`check-contracts` 核对三端公钥逐字一致、壳的方法清单与实际分发一致。

**回滚怎么做**：防回滚线以后，不能再把旧包原样传上去；要回滚就用旧代码重新出包（builtAt 是新的）。
**主钥泄露怎么做**：`ASKBIBLE_PACK_SIGNING_KEY_ID=backup` 出包发一次 stable，在线设备随即作废 primary；backup 也出事再用 cold。

## 七、发布与真机验证（2026-12-10）

- 网页：线上 `v4/app-pack/pack-manifest.signed.json` 三条线路（media / 主站 / r2.dev）都能验签；`builtAt` = 发布提交时间。
- 安卓 1.0.103 (302)：官网 APK 11.9 MB。三星 S23 Ultra 实测：读到签名清单 → 验签 → 增量下载 79 个文件、复用 100 个 → 等静默切换；地图页加载、拖动、播放（播放器 started）正常，退出记录里没有崩溃（D-300 的 iframe 结构暂未复发）。
- iOS 1.1.18 (161)：已上传，App Store Connect 处理完成。导出时 API 密钥报「Cloud signing permission error」，改为：用 API 给 `me.askbible` / `me.askbible.DailyVerse` 各建一个 IOS_APP_STORE 描述文件（证书 XTVB22V9Z3，即本机 Apple Distribution），写到 `~/Library/Developer/Xcode/UserData/Provisioning Profiles/`，再用 `signingStyle=manual` 的导出配置上传。新描述文件已含 `aps-environment=production` 和 `associated-domains=*`。
- 发布过程中修掉一个时间戳问题：一开始清单 `builtAt` 用出包当下时间，APK 内置包比线上晚几分钟，新壳就把内容相同的线上包当成「更旧」跳过；改为提交时间后一致。
- **补记（2026-12-10）**：1.0.103 与 iOS 161 是在没有 `nature/` 背景视频素材的目录里打的（素材不进 git），作废；带素材重出安卓 1.0.104 (303，13.6 MB，官网 + Play production) 与 iOS 1.1.18 (162，已提审)。`deploy-direct.sh` 已加「缺 assets/nature 就停」。
