# HANDOFF 归档

从 `docs/HANDOFF.md` 挪出来的旧「当前状态」条目，平时不读，要查再看。

## 2026-12-08 挪出（2026-12-01 的条目）

- 2026-12-01 修安卓/iOS 原生读经页「暂时无法取得本章经文」：1.0.68 起网页端调 `/local-db/chapter` 用了 `translation/book/ch`，原生壳只认 `t/b/c`，且返回行被转成元组解析为空；兜底取 askbible.me `/scripture/` 又缺 CORS 被 WebView 拦。已改 `lib/read/read-chapter-client.ts`（+ 回归测试 `read-chapter-client.native.test.ts`）与 edge Worker 给 `/scripture/ /xrefs/ /data/` 加 `Access-Control-Allow-Origin: *`，走 R2 热更，无需重发 APK。**改原生 local-db 路由参数前务必同步改这里。**
- 2026-12-01 主 Tab 页底部渐隐抬到底栏上方（`--read-parchment-edge-clear-bottom`，章页/播放坞置 0）；全站图标恢复原版 Material / MDI 造型、章末两卡去插画（D-269，`components/shell/original-icon-glyphs.ts`，新图标名用 `tools/export-original-icon-glyphs.py` 补导出）；本地 `npm run dev` 读经页取不到经文/讲解＝kernel dev 不发根 `public/`，已在 `kernel/vite.config.ts` 加 dev 兜底。
- 2026-12-01 全面检查（D-270）：设置只留左上抽屉（去 `ScriptureChrome` 齿轮）；页面标题统一 `.ab-page-title` / `.ab-doc-title`（令牌 `--ab-title-*`）；原生 `/local-db/xrefs`、`/local-db/info-edition` 参数改 `b/c`；原生壳外链交系统打开（已编译未发版，O-39）；听到安卓下载死链已换（含 R2 `sibling-apps/apps.json`）。
- 2026-12-01 D-271：二级页统一壳层返回键（`ShellSecondaryBackButton` + `shellSecondaryBackHref`）、卡片圆角令牌 `--ab-radius-card`、全站去 Emoji（门禁扩到 components/app）、`npm run check:titles` 标题门禁。
- 2026-12-01 D-272：固定色板 `--ab-c-*`（`lib/theme-palette.ts` → `app/tokens.css`），手抄色值 2145 → 1600；D-273 第 2 步（RGB 通道令牌 + Tailwind `ab-*` 颜色名）→ 1239；剩余见 O-42，O-43（29 处失效透明度类）2026-12-02 已按原设计生效上线；D-277 长尾聚类新增 53 个色板令牌 → 607。 D-278 删 5 个无引用旧文件 + 金句阴影收 3 色 → 487；D-279 数据配色单列 + 删 12 套未用主题预设 → 界面写死 227 处、数据配色 106 处（O-42/O-47/O-48 已关）。 配色改为从界面反推核心色（D-280）；D-282 / D-286 全站并成 18 个核心色（固定色板 + Tailwind 自带色阶改指核心色，见 `TAILWIND_NAMED_TO_CORE`）；**新组件只准用这 18 色或功能色**，神的话语藏青色按 JOSHUA 决定保留（O-49 已关）。


## 2026-12-09 从 HANDOFF 挪出（2026-12-02 条目）

- 2026-12-02 D-274：App 内章末「陪你探索 / 查到 / 听到」内容空白＝垫片把 `/read/info-edition/`、`/read/companion/`、`/verse-timings/` 转到 askbible.me，但 Worker 没给这些路径 CORS 头，被 WebView 拦。Worker 改为统一清单 `CORS_PUBLIC_READ_PREFIXES`，`edge.test.mjs` 与垫片转发清单对拍。**以后垫片新增转发路径，Worker 清单同步加。**
- 2026-12-02 邮件「确认登录」点开白屏已修：`workers/askbible-sync/src/email-link-confirm-page.js` 的 HTML 在模板字符串里，**内嵌脚本里的反斜杠要写成 `\\`**，否则正则 `\/` 变 `//` 注释整段脚本报错；回归测试在 `lib/member-reading-sync/email-link-login.test.ts`（用 `new Function` 解析脚本）。6 位码已删（D-295）：新客户端 `otp/send` 带 `link:true` 就不发码；不带的（旧版 App、兄弟 App、审核演示账号）照旧发码，别删服务端的验证码分支。原生端改动要等下一版发布才生效。
- 2026-12-02 D-275：暗色模式看不清——组件手写深色字 / 浅色底没配暗色版，按逐页对比度扫描修完（全局 amber 兜底、书卷目录分区色、读经首页 inline 色走令牌、读经规划页、引导页）；金底「下一步」按钮字改深色，O-45 已关闭。抽屉 / 弹层及其二级面板都点开扫过并补修（章末导航、跳章书号、读经规划第二页、全景幕次卡）；全景橙底白字见 O-46。**新组件写 `text-amber-7xx/8xx` 或 inline 颜色时要自带暗色版。**
- 2026-12-02 D-276（关 O-44）：发版不再白屏——`tools/carry-previous-edge-assets.mjs` 发布时按线上 `/pack-manifest.json` 把上一版 `assets/` 带进新产物（sha256 校验，失败只告警）；`kernel/index.html` 内联脚本在网页上遇 `/assets/` 加载失败或 `vite:preloadError` 时 1.5 秒后自动刷新，60 秒内最多 2 次，原生壳不启用。

## 2026-12-10 从 HANDOFF 挪出
- **2026-12-08 查重旧账还掉大半（D-331）**：基线 114 对 / 2555 行 → 71 对 / 1007 行，`scripts/dupes-baseline.json` 已收紧。新共用件清单见 D-331；**新代码先搜这些共用件再写**。安卓 Kotlin 改动（播放键 / SHA-256 / 底部卡片）已编译通过，随下一版 APK 生效。剩下的重复（import 清单、地图、Worker、Swift）留在基线，碰到那个文件时顺手合并。
- **2026-12-08 宽屏读经（iPad / 电脑通用，D-327/D-329）**：≥1024 用宽屏读经器（原生壳也启用；iPad 四向转屏 `OrientationGate`）。右侧伴读独立栏默认打开（关闭记 `askbible.read.wide.companionPinned`），左边线 `ReadWideSidebarResizer` 拖宽（记 `companionWidth`，双击复原），模块为切换标签（`useCompanionSidebarTab`，记 `companionTab`），内容全展开，查到讲义 / 听到讲道栏内就地打开（`CompanionSheetPanel`）。宽屏关掉左右滑切页（`AppShellScrollArea` ≤1023 才生效）。手机端均不变。

## 2026-12-11 从 HANDOFF 挪出
- 2026-12-02 D-283：播放栏三端以 iPhone 为准对齐——网页已上线；安卓两处数字已改未发版（O-50，随下一版 APK）。外壳 `phone-frame.html` 开章时画原生播放坞（实际高 118）。
- 2026-12-02 D-284：iPhone 底栏图标由 SF Symbols 改 Material（与安卓同一套），已构建未发版（O-50）；网页「探索」已改指南针，三端底栏图标一致（O-51 已关）。外壳图标改用 App 真实字体，资源在 `kernel/phone-frame-assets/`（同样只在本机、不进 git）。
- 2026-12-02 D-285：手机跳章目录改左右两栏（旧约 / 新约切换 + 左书卷右章号），`JumpCatalogTwoPane.tsx` + `08c-chapter-jump-two-pane.css`；App 内底部让出原生栏。已上线；书卷行 38、章格 40（紧凑版）。
- 2026-12-02 D-287：章页与计划播放页的播放栏左键由搜索改「上一章」（章页跨卷，计划页退回队列上一章），网页已上线；iOS / 安卓已改已编译，随下一版发（O-50）。
## 2026-12-12 从 HANDOFF 挪出
- 2026-12-02 D-281：读经正文行距 1.5 → 1.8（段落连排 + 逐节两种），段间距 0.9rem。本地手机外壳 `http://localhost:4173/phone-frame.html`（`npm run dev` 后打开；文件 `kernel/phone-frame.html` 写在 `.git/info/exclude`，不进 git / 构建）：按 iOS 壳模拟 59px 顶部留白、原生胶囊 Tab 栏、`data-native-shell=1`；顶上「样稿」按钮往页面注入临时 CSS 做对比，选定后改真源。
