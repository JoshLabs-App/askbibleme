# AskBible.me — AI 交接开发文档

**用途**：AI / Agent 接手本仓库时的**唯一启动地图**。先读本文，再按需下钻；不要通读全库。  
**基线更新**：2026-12-01（对齐 D-44~D-50；一步到位落地 `kernel/` 五端唯一纯静态内核、现代精装书排版、零闪翻章与听经温和跟读、Web OPFS SQLite 全离线、双端 `AppPackWebView` 接管并退役 24 个重复原生屏，正式站 `askbible-web` 切换至极轻 `workers/askbible-edge`）  
**仓库**：`/Users/joshua/Desktop/APP/圣经项目/01AskBible`（重缓存与归档外置至 `/Users/joshua/Desktop/APP/TEMP/AskBible-TEMP/`）  
**对外名称**：**AskBible.me**（域名 `askbible.me`）。内部名 `selah-*`、包名 `me.askbible` **不得**出现在用户界面。

## 当前状态 / 下一步（2026-12-09）

- **2026-12-10 D-374 U-9 整站改完（关 O-74）**：根 `html { container: app / size }`，CSS 断点全写 `@container app (...)`、视口单位 `cqh/cqw`、安全区只用 `--askbible-safe-*` 令牌；旧 WebView 由 `scripts/postcss-viewport-fallback.mjs` 构建时补 `@media`/vh 副本。`viewport-css-baseline.json` 已为 0，**新 CSS 一处都不许再写 `@media` 宽高 / vh / 裸 env()**。Tailwind 断点与 TSX 行内 vh 未纳入，见 O-76。
- **2026-12-10 D-367/D-368 新门禁**：`check:viewport`（U-9，CSS 不许新写 `@media`/`vh`/裸 `env()`，存量 222 处基线，整站改见 O-74）进提交钩子与发布门禁；`check:motion`（T-9，无头 Chrome 逐帧核对 9 个首页场景流云/水/热气/雨/雾在动）进发布门禁；决定号查重 `~/bin/check-decision-ids.mjs` 进提交钩子。
- **2026-12-10 最后一版壳（D-364）多端已发**：安卓 1.0.104 (303) 官网 APK + Google Play production 已提交；iOS 1.1.18 (162) 已提审（WAITING_FOR_REVIEW，过审自动上架）。1.0.103 / iOS 161 因发布目录缺不进 git 的背景视频（安卓 `assets/nature/`、iOS `Resources/nature/`）作废重出，**出原生包前必须先从主目录拷这两个目录**（`deploy-direct.sh` 已加缺了就停）。新壳只认签名清单 `pack-manifest.signed.json`（私钥 `00/projects/01AskBible/pack-signing/`，出包自动签）；`builtAt` = 提交时间，**回滚用 git revert**。iOS 导出：API 密钥无云签名权限，用 API 建的上架描述文件 + 手动签名导出（见 `docs/verification/2026-12-09-shell-final-audit.md` 第七节）。远程推送只预埋了壳，服务端发送没做。之后改网页版面照常 `deploy-direct.sh`，不用再出安装包。
- **2026-12-11 总站 askbible.me 加回手机框**：`workers/askbible-hub` 首屏左文案 + 五款应用列表、右侧手机框里嵌选中那款的真网页版（390×844 缩放 iframe，截图 `hub-assets/screen-*.webp` 垫底，省流量模式只显示截图）；手机宽时顺序为标题 → 手机框 → 列表。发布：`cd workers/askbible-hub && npx wrangler deploy`（不走 `npm run ship`）。
- **2026-12-10 D-363/D-366 三页统一 + 版本号**：圣经目录十段分类色（卡片顶部满栏色条）、右上角与读经页共用 `ReadTopRightActions`（搜索·书签·Aa），全站字号/界面语言并进 Aa 卡；圣经页常驻播放坞（同地图页按上次读到起播）；有坞的非读经章页内容在坞上沿淡出；探索页登录就地展开 `EmailLoginForm`、设置底部居中、印鉴墙已删；版本号为第几次发布 V1108 起（`deploy-direct.sh` 读线上 releaseNo+1）。地图（kd）嵌入顶部避让：冷开 `#ab-kd-early` 带 topOffset + 运行中推 `askbible:top-offset`。连续调界面只推送，JOSHUA 说「调好了」再发。
- **2026-12-09 D-360 首页对齐 iOS**：网页内核首页改「音乐（当前专辑）· 朗读 · 境况」三触点，删首页「下一首 / 选音乐」条，面板标题「境况」。D-357 起新壳首页都走网页，以后首页只改网页这一处。
- **2026-12-09 底栏同心圆角**：外框与选中块两段弧不同心（左右 13px、上下 4px）。三端改为四周一样 4：网页 `app/globals.css` 四周 5（`padding-inline: 4px`+1px 边，选中块高 50），iOS `ShellTabBar.swift` / 安卓 `ShellTabBar.kt` 左右 4。网页已上线；原生随下一版。本机预览：Orca 右侧开 `localhost:4173/phone-frame.html`（12-09 按纯轻壳重写：只画机身 + 灵动岛 + 状态栏，载入前注入一次 `__ASKBIBLE_INIT__.pureWebShell`，底栏 / 首页由网页自己画；旧版每 600ms 重设导致顶部闪）；原生部分用 iOS 模拟器镜像（axe，Xcode 已精简无 Simulator.app）。
- **2026-12-09 D-356 全信仰平台六域三层目录架构全面上线（[PLATFORM-DIRECTORY-SPEC.md](./PLATFORM-DIRECTORY-SPEC.md)）**：
  - `https://askbible.me/`（`www.askbible.me` 301 → 根域，`workers/askbible-hub/`）：统一信仰平台门面页，Service Binding 保活老端 `v3/v4`、`pack-manifest.json`、`/api/*` 与 `.md` 200 直出，人类老网页 301 → `xd.askbible.me`。
  - 五款应用子域全面收敛至「`/` 说明页 + `/web` 网页版 App + `/download` + `/privacy`」契约，均保留原生 `PackStore` / 内嵌参数 / 历史短链直出：寻到 `xd.askbible.me`（`6579b052` / `2ee7d23e`）、查到 `cd.askbible.me`（`179531e7`）、听到 `td.askbible.me`（`9bc8d23`）、看到 `kd.askbible.me`（`799faaa`）、诗歌 `sg.askbible.me` + `tovcore.com`（`e48949bd4`）；同步 `sibling-apps.json` 至双端内置包与 R2，并通过 Playwright 单实例六域双视口（390px/1280px 零溢出、零报错）验收。
- **2026-12-09 D-355「终极不死壳」双轨物理隔离（冻结 v3 / 新壳 v4）与全壳固定门禁**：永久冻结 `v3/app-pack/`（保护已上架旧 iPhone 不再因日常发版白屏）；双端新壳迁至 `v4/app-pack/` 并新增 `shellProtocolVersion: 1` 协议代际锁；同步修复安卓 `AppPackStore.kt` / `MainActivity.kt` 运行中删旧分包隐患并补齐 `previousBundleId` 兜底、看门狗 `verified` 自动回滚与 `pack.setChannel`；升级 `check-reading-webkit.mjs`（`npm run check:shell`）覆盖地图 iframe、15 个壳内路由、原生只读数据 CORS 及 `v4/v3` 隔离校验。
- **2026-12-09 D-354 苹果端阅读防回归五层刚性约束**：`release-gate.mjs` 新增 WebKit 原生壳 3 视口（iPhone/iPad）黄金阅读+防遮挡门禁；iOS `AppPackStore` / `AppPackWebView` 新增 `pack.bootHealthy` 6s 看门狗自动回滚与坏包隔离；补齐 `AppPackStoreTests`（`npm run test:ios:pack`）、模拟器烟雾（`npm run verify:ios:smoke`）及 R2 `preview`/`stable` 两阶段灰度通道（`npm run ship:pack:preview` / `ship:pack:promote`）。

- **2026-12-07 四专辑纯净曲库（安静 / 下午茶 / 专注 / 睡眠，共 112 首）与取消单首重复已上线**（12-09 D-362：「安静」撤下 63 首新短曲，只留原来 8 首长曲，现共 49 首）：将「专注工作」全端改名为 **「专注」**（`Focus`）并恢复「专注」「睡眠」两张专辑上架（专辑条顺序：`安静 8 首`（12-09 D-362 撤下 63 首新短曲，恢复原长曲）、`下午茶 8 首`、`专注 8 首`、`睡眠 25 首`）；移除旧 `Deep Calls to Deep` 与旧脑波噪音曲，仅保留首批 96 首旗舰 `Lyria 3.5` `320kbps` 新曲及原有安静/下午茶曲目；全端（Web / iOS / Android）四个专辑默认统一采用不重复洗牌袋连播（`all`），取消原「专注 / 睡眠」默认单首重复（`one`）。

**统一播放坞 D-320（前轮）**：网页端读经页和其它页已改为同一个播放坞，顶行显示「书卷 章 · 第 N 节」，地图路由多一行字幕；旧深色条已删。本机实测：读经页播放后切到地图，声音不断，字幕跟着节号走。
**下一步（按顺序）**：
1. **已上线（2026-12-05）**：圣经世界 main 1d72916（kandao-web 版本 adc0f359，线上 `SeamlessAtlasView-*.js` 已含 `askbible:shell-player`）+ AskBible 3c7b0da8（bundle 20261205-3c7b0da）。**还没在浏览器里实际播一遍核对**（本机内存吃紧），下个会话先补：读经页播经 → 切地图 → 看自带播放条消失、地名随节点亮、暂停后播放条回来。AskBible `KandaoMapStage.tsx` 在播经时发 `askbible:shell-player {active,bookId(kandaoId),chapter,verse}`，外壳换章时同时发 `askbible:navigate`；圣经世界改动在 worktree `APP/TEMP/圣经世界-TEMP/.worktrees/shell-player`（分支 `feat/shell-player`，基于 origin/main；圣经世界主工作区落后 41 且有他人改动，别在那里改）：新增 `src/features/seamless/useShellPlayer.ts`，`SeamlessAtlasView.tsx` 收到 active 时停自带朗读、隐藏 `StagePlayBar`、`currentVerse` 跟外壳节号、导演按播放态取景（`useMapAndSoundSync` 仍只报自带朗读，否则发 `kandao:narration` 会把外壳暂停）。剩：worktree 链 node_modules → tsc/构建 → 两仓提交 → 先发圣经世界再发 AskBible → 本机实测。沉浸横屏放行播放坞未做（网页地图竖屏 D-320 已实测坞可见）。原始要求：外壳在播经时，圣经世界隐藏自带的经文卡片和朗读（新增 `askbible:shell-player` 消息，或给嵌入 URL 加 `shellPlayer=1`）；AskBible 在沉浸式地图上放行 `.home-bottom-nav` 里的播放坞（只放播放坞，底栏仍然隐藏）。外壳把 `{bookId, chapter, verse}` 推给地图，地图点亮对应地名（复用现有 postMessage 通道，见 `components/panorama/KandaoMapStage.tsx`）。
2. **已做（D-321 → D-322，网页）**：坞左键开目录抽屉（只放目录），右侧「调节」弹小浮卡放倍速 / 重复 / 地图字幕，小金点。计划页、灵修也已换。原生第 3 步照 D-322 做。计划播放页、灵修仍旧布局。
3. **已做（2026-12-05）**：原生坞照 D-322 改完（安卓 1.0.88 随本次发布出包；iOS 已编译通过，JOSHUA 定「先不提交」审核，见 O-62，未在模拟器实点）。网页灵修坞已本机实播：起播、前一天 / 后一天、倍速、目录都正常。
- 2026-12-05 D-303：开工先读 `docs/OWNERSHIP.md`（目录归属 + 依赖方向）；`npm run check:boundaries` 已进提交钩子和发布门禁，基线已清零（0 条），之后任何新违规直接拦下。
- 2026-12-05 播放器统一（D-309）：灵修并入读经播放坞，三端各只有一个播放坞（网页 `ReadScripturePlaybackDock` / 安卓 `PlaybackDock(DockAudio)` / iOS `PlaybackDockView`），新音频场景只传状态 + `header` 插槽，**不准另写播放条**。安卓 1.0.86 随发布自动出包；iOS 1.1.16 (156) 已提审（2026-12-05，上次 bb737bd4 那次其实没传上去）。
- 2026-12-04 D-300：修复三星安卓真机地图页（`ShellTab.MAP`）无法点击操作、偶发 `SIGKILL` 闪退及无法播放音频问题——新增安卓原生顶层 `MapAtlasWebView` 直连 `kd.askbible.me` 无缝舞台（消除 `pack.askbible.local` 套跨域 `iframe` 引发的 Chromium OOPIF 吞点击与 Adreno-GSL 共享纹理崩溃），开启 `mediaPlaybackRequiresUserGesture = false` 并打通原生三路音频互斥/压低联动、SSO 同步与深空底栏自适应；同时修复 `KandaoMapStage` 原生壳 `topOffset/bottomOffset` 误传 `0` 导致顶栏压状态栏、底部整排播放按钮被原生底栏遮挡的问题（安卓 `1.0.81 (279)` + 热更已发）。
- 2026-12-04 D-299：五款圣经应用（AskBible + 看到 + 查到 + 听到 + 诗歌 TovCore）统一通行证与共享读经计划已打通上线——`askbible-sync` 新增 `.askbible.me` 根域共享 Cookie（`GET /v1/auth/sso`）、60 秒单次免登票据（`POST /v1/auth/sso/ticket|exchange` + `/authorize`）及权威读经计划 `GET /v1/sync/reading/summary` / `POST /v1/sync/reading/complete-chapter`；AskBible 与看到双向自动打卡，查到与听到首页只读展示今日读经计划；五款 iOS 应用已接 `AJ2998VZH6.me.askbible.shared` 共享钥匙串（随下一版 iOS 提审生效）。
- 登录只留邮箱：邮件「确认登录」+ 确认页三选一配对数字 + 原窗口轮询，6 位码兜底（D-51、D-268）。askbible-sync 也给查到（app=chadao）、看到（app=kandao）、听到（app=tingdao）、诗歌（app=tovcore）、Selah（app=selah）用。
- 已发：Worker 707f0b7d、网页 90d076f2、安卓 1.0.72 (270) Play production、iOS 1.1.13 (153) 已提审。
- 已发安卓 1.0.72 (270)：Play production + 官网 APK（外链交系统打开）。
- 2026-12-02 D-281：读经正文行距 1.5 → 1.8（段落连排 + 逐节两种），段间距 0.9rem。本地手机外壳 `http://localhost:4173/phone-frame.html`（`npm run dev` 后打开；文件 `kernel/phone-frame.html` 写在 `.git/info/exclude`，不进 git / 构建）：按 iOS 壳模拟 59px 顶部留白、原生胶囊 Tab 栏、`data-native-shell=1`；顶上「样稿」按钮往页面注入临时 CSS 做对比，选定后改真源。
- 2026-12-02 D-283：播放栏三端以 iPhone 为准对齐——网页已上线；安卓两处数字已改未发版（O-50，随下一版 APK）。外壳 `phone-frame.html` 开章时画原生播放坞（实际高 118）。
- 2026-12-02 D-284：iPhone 底栏图标由 SF Symbols 改 Material（与安卓同一套），已构建未发版（O-50）；网页「探索」已改指南针，三端底栏图标一致（O-51 已关）。外壳图标改用 App 真实字体，资源在 `kernel/phone-frame-assets/`（同样只在本机、不进 git）。
- 2026-12-02 D-285：手机跳章目录改左右两栏（旧约 / 新约切换 + 左书卷右章号），`JumpCatalogTwoPane.tsx` + `08c-chapter-jump-two-pane.css`；App 内底部让出原生栏。已上线；书卷行 38、章格 40（紧凑版）。
- 2026-12-02 D-287：章页与计划播放页的播放栏左键由搜索改「上一章」（章页跨卷，计划页退回队列上一章），网页已上线；iOS / 安卓已改已编译，随下一版发（O-50）。
- 2026-12-02 D-288（关 O-54）：章末「讲道伴听」标题通栏、文稿改右上图标，正在播的那篇就地展开控制条（拖动 / 语速 / ±15·30 秒），网页组件，三端同时生效，已上线。
- 2026-12-02 D-290：左上用户菜单只放探索页；App「今日」（`/plan`）去掉回退键、顶部空白收紧到与其他一级页一致。菜单已改成探索页右上头像 + 底部弹卡（D-291，O-55 已关）。
- 2026-12-02 D-289：全端锁浅色，暗色停用（iOS / 安卓抽屉「外观」选择器删除）；网页已上线，原生随下一版（O-50）。`.dark` / `dark:` 旧写法留着不生效，**新组件不用再写暗色版**。
- 2026-12-02 D-291：用户菜单 = 探索右上头像 → 底部弹卡（`ShellUserSheetContent.tsx`），左侧抽屉已删；探索问候改「平安，天路客」。
- 2026-12-02 D-292：一级页上滑后顶部淡入羊皮卷底小标题栏（`ShellCompactTitleBar.tsx`，挂在壳层，不用逐页接）。D-293：操作能仿 iPhone 的都仿 iPhone（通用原则）。
- 2026-12-02 D-294：探索页头像放大标题行右侧，滑上去后进顶部小标题栏右侧（`ShellUserAvatarButton`）。
- 2026-12-02 安卓 1.0.74 (272) 官网 APK 已上传（1.0.73 自带的网页包是早上的旧版，1.0.74 重新打进最新网页包）。出 APK：改 build.gradle 的 versionName 后正常跑 `scripts/deploy-direct.sh`，发布末尾会自动打包上传（D-308）；单独补发安卓才手动跑 `python3 ~/bin/deploy_android.py`：`.android-deploy.json` 的 `prebuild` 会先自动跑 `npm run build:kernel`（同步 iOS / 安卓自带网页包，跑完记得把同步出来的 app-pack 一起提交）；版本号只改 build.gradle 的 versionName（配置里不再写 `version`，脚本自动读 build.gradle）。网页版面改动不用重出安装包：已装的 App 打开后后台下载，切到后台再回来（或重开）就换上。未上 Play。
- 2026-12-02 安卓 1.0.76 (274) 官网 APK 已上线（14.3 MB，含 D-297 章页播放坞、D-295 邮箱登录、D-296 新版小提示 + 后台下载 + 立即更新）。**坑：别在手建 worktree 里出 APK**——`assets/nature/`（背景视频 + 海报约 1.7 MB）不进 git，worktree 里没有，1.0.75 (12.6 MB) 就因此缺了背景视频；主目录干净时直接在主目录跑 `deploy_android.py`，主目录有别人的脏文件时先把 `assets/nature/` 拷进 worktree。未上 Play（等 JOSHUA 三星体验）。
- 2026-12-02 D-296：安卓官网版原生更新改「小提示 → 后台静默下载（核大小 / sha256，≤18 MB）→ 立即更新」（`update/AppUpdater.kt` + `UpdateGate.kt`），version.json 带 `apkSize` / `apkSha256`。O-57 申诉材料 `docs/play-protect-appeal.md` 等 JOSHUA 提交。
- 2026-12-02 D-297：App 章页没有播放栏＝内核开章从不通知原生壳。内核路由层改为每到 `/read/<书>/<章>` 调 `reader.openChapter`（热更生效）；安卓圣经 Tab 路由对齐 iOS 随下一版 APK（O-50）。**原生壳依赖的内核状态一律由内核主动报。**
- 2026-12-02 D-298：经文搜索提速——App 内直查本地 SQLite `/local-db/search`（离线 ~15–60ms，不再发 66 次公网请求）；网页端改为进搜索页预热单文件紧凑索引 `/scripture/_search/{tid}.json`（1 次请求替代 11 轮串行瀑布，内存扫描 ~2–3ms）+ 结果列表 `memo`/`content-visibility` 隔离，热更生效。
- 2026-12-04 D-301：每周速度体检上线（`node scripts/speed-check.mjs`，周一 04:00 定时任务 `askbible-weekly-speed-checkup`，结果 `docs/perf/runs/`）；首份基线全达标，见 `docs/perf/README.md`。
- 2026-12-05 D-305：读经页美化六项上线（宋体正文、淡节号、暖色划重点、轻点纯读、统一缓动令牌、纸纹）；原生两处（iOS 暖色划重点、App 纯读隐藏底栏）已改已编译，随下一版 iOS / 安卓发（O-61 已关）。
- 2026-12-05 D-304 / D-307：测速以中档安卓 4G 为准（`node scripts/speed-check.mjs`，`--fast` 为 Mac 档），已全部达标（首页 0.84s、读经 / 人物 0.56s、地图 2.75s，O-60 已关）。冷开靠首屏快照：发布时 `tools/prerender-snapshots.mjs` 预渲染（ship 自动跑），边缘 `workers/askbible-edge/src/first-paint-snapshot.js` 写进 HTML；地图页首访在 `kernel/index.html` 先起看到 iframe，`KandaoMapStage` 接管。改首页 / 人物页 / 章页结构不用管快照（每次发布重新生成）。
- 下一步：等 iOS 审核；O-39 iOS 随下一版提审；改原生文案后跑 `npm run gen:site-copy`（O-37 已关，`npm run check` 含自检）。3 个 Apple 中转邮箱账号先不动（O-38）。

---

## 0. 启动顺序（强制）

| 步 | 文件 | 用途 |
|----|------|------|
| 1 | `/Users/joshua/Desktop/APP/skills/joshlabs-dev/SKILL.md` 与 `references/core-dev-principles.md` | 通用完整交付流程与五端轻壳准则 |
| 2 | `AGENTS.md` 与 `docs/DECISIONS.md`（重点看末尾 D-44 ~ D-50） | 产品边界、架构总纲与发布授权真源 |
| 3 | 本文 `docs/HANDOFF.md` + `docs/CODE_MAP.md` + `docs/UNIFIED-KERNEL-PARALLEL-PLAN.md` | 现行仓库地图与五端双向桥接契约 |
| 4 | `.cursor/rules/*.mdc` 与 `docs/09-dangerous-directions.md` | 领域硬约束与产品防跑偏红线 |

---

## 1. 产品定位与现行五端统一架构（D-44 ~ D-50）

- **核心方向**：一个让人**重新进入圣经的安静入口**（羊皮卷实底质感、低认知负荷、去工具化与游戏化）。
- **90% 唯一纯静态内核（`kernel/`）**：
  - 纯 Vite + React 19 + TS 构建（首屏主 JS gzip `~13.9 KB`），通过轻量 `kernel/src/shims/*` 与 `kernel/src/routes/*` 1:1 原样挂载 AskBible 全套原版客户端组件与样式（与 `27391cf3` 像素一致率 `99.1%–99.8%`），同时融合精装书级现代排版（`text-spacing-trim` / `hanging-punctuation` / `text-wrap: pretty & balance`）、`140ms` 原生 `View Transitions` 切页、温和逐节跟读（手滑屏幕即停不抢手）与零 `.woff2` 字体的 SF 单色矢量图标。
  - **唯一令牌与单色图标真源**：`app/tokens.css`（同步 `kernel/src/tokens/tokens.css`）+ `components/shell/sf-vector-glyphs.tsx`（由 `tools/check-contracts.mjs` 静态门禁阻断野生色值与系统 Emoji）。
  - **全端同源离线数据库**：移动端通过 `/local-db/*` `0ms` 直查原生 C SQLite；Web 端通过后台 `/opfs-sqlite-worker.js`（OPFS + SQLite WASM）与按书卷静态分片实现全离线秒开与邻章空闲预取。
- **10% 原生轻壳（iOS `apps/askbible-ios` · Android `apps/askbible-android`）**：
  - 守牢底部 5 图标导航栏、贴底播放坞、后台三路音频与锁屏线控、硬件解码首页视频、桌面小组件、本地提醒、`AppPackStore` 文件级 `SHA-256` 静默无感热更与 `AppPackWebView` 常驻容器。
- **云端单栈（Cloudflare Workers + D1 + R2）**：
  - **正式站边缘 Worker**：`workers/askbible-edge`（部署名 `askbible-web`，绑定 `askbible.me`），统一注入 `<title>` / `og:*` / JSON-LD，提供 Remote MCP 与 `/api/sync/*` Service Binding。
  - **认证与同步 Worker**：`workers/askbible-sync`（`sync.askbible.me`，D1 单点合并）。
  - **媒体与热更包 R2**：`askbible-media`（`media.askbible.me` + 永久保留旧 `pub-f30fb48025d841f09c37bb9b52df5354.r2.dev`，托管音视频、SQLite 译本与 `v4/app-pack/`；`v3/app-pack/` 已永久冻结）。

---

## 2. 仓库地图

```text
01AskBible/
├── kernel/                   # 唯一纯静态前端内核 (Vite + React 19 + SfIcons + tokens.css)
├── workers/
│   ├── askbible-edge/        # 正式站边缘薄 SEO、MCP 与静态资源 Worker (askbible-web)
│   └── askbible-sync/        # 会员认证 (OTP / OIDC JWKS) + 读经同步单点合并 Worker + D1
├── apps/
│   ├── askbible-ios/         # iOS 10% 轻壳 (Swift / AppPackWebView + LocalDBRouter + 三路音频 + Widget)
│   └── askbible-android/     # Android 10% 轻壳 (Kotlin / AppPackWebView + NativeMediaBridge + 三路音频 + Widget)
├── data/ lib/ public/        # 经文/计划/伴读真源数据、共用纯函数库与生成的静态分片
├── scripts/ tools/           # 热更打包 (build-app-pack.mjs)、契约门禁 (check-contracts.mjs)、直发部署 (deploy-direct.sh)
└── docs/                     # DECISIONS.md、CODE_MAP.md、UNIFIED-KERNEL-PARALLEL-PLAN.md、产品原则 (01–11)
```

---

## 3. 常用开发、验证与发布命令

```bash
npm run dev                  # 启动 kernel/ Vite 本地开发预览 (http://localhost:4173)
npm run build:kernel         # 构建静态内核、校验 160KB gzip 门禁并同步双端内置 app-pack
npm run check:contracts      # 校验 Web ↔ iOS ↔ Android 26 项桥接契约 + v4/v3 隔离 + 零野色 + 零 Emoji 门禁
npm run check                # check:colors + check:contracts + kernel/root tsc + vitest + test:edge
npm run check:shell -- --base http://127.0.0.1:4173  # WebKit 原生壳全页面（含地图/子页/数据契约）检查
npm run test:ios:pack        # 运行 iOS AppPackStore 热更切包/看门狗回滚/协议锁 XCTest 单测
npm run verify:ios:smoke     # iOS 模拟器自动编译装包、存活校验、日志告警与截屏烟雾
npm run ship:pack:preview    # 先发 R2 v4 preview 清单真机自验，确认后跑 npm run ship:pack:promote 秒切全量
npm run check:native         # endpoints / 藏书票 / 语言序 / 书卷目录 / 经文 / 音频 / 时间戳 / 计划全套对拍
cd apps/askbible-android && ./gradlew :core:test :app:compileDebugKotlin
cd apps/askbible-ios && xcodebuild -project AskBible.xcodeproj -scheme AskBible -configuration Debug -destination 'generic/platform=iOS Simulator' build
npm run ship                 # 日常 90% 发版唯一入口（~12s 直发 askbible-web 并增量推送 R2 v4/app-pack，绝不触碰 v3）
# 坑（2026-12-02）：ship 本身就从 origin/main 临时检出构建，主目录有别人没提交的改动也不会带上线，直接在主目录跑；别在手建 worktree 里软链数据目录再 ship，软链不进包，线上经文数据曾 404 约 2 分钟。
# 仅当修改 apps/askbible-android/ 原生 Kotlin/Gradle 底座（10%）时，才额外运行：python3 ~/bin/deploy_android.py（硬卡 <=18MB）
```

---

## 4. 硬红线速查

1. **R2 旧地址永久保活**：`askbible-media` 桶名与 `pub-f30fb48025d841f09c37bb9b52df5354.r2.dev` 严禁改名或关闭公开读。
2. **大媒体严禁走主站**：音视频与 SQLite 扩展包一律走 `media.askbible.me` / `r2.dev`，禁止压到 `askbible.me`。
3. **版本号收进设置 & 静默无感热更**：主界面外严禁外露版本号胶囊或定位探针；热更在后台/闲置时静默切换并原地恢复章节与滚动位，严禁弹窗打扰。
