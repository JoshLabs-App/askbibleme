# 01AskBible · 决定记录

讨论中一达成共识就当场写在这里，不要攒到收尾。每条三行：决定了什么 / 为什么 / 日期。
推翻的标「已作废 + 日期 + 新决定在哪」，不要删。

> 本文件只留现行决定（D-44~52 五端架构 + D-240 以后）。更早的决定、已作废条目在 [archive/DECISIONS-ARCHIVE.md](archive/DECISIONS-ARCHIVE.md)，早期决定仍然有效，按编号 `rg` 查。新条目一律用 `~/bin/take-id D` 取号，追加在文件末尾。

## 决定

### D-299 五款圣经应用统一通行证、一处登录全矩阵互通与共享读经计划（2026-12-04）

- **决定了什么**（JOSHUA 2026-12-04 拍板）：① **账号全量合一**：AskBible、看到（`kd.askbible.me`）、查到（`cd.askbible.me`）、听到（`td.askbible.me`）、诗歌 TovCore（`tovcore.com`）五款应用共用 `askbible-sync` 统一邮箱通行证（听到 7 人、诗歌 8 人按邮箱无损并入 `askbible-sync` 用户库至 39 人；`tingdao-sync` 与 `tovcore-sync` 通过 Service Binding 委托认证并按邮箱绑定原本地用户 ID，零历史进度丢失）。② **三层无感同登同退**：网页 `*.askbible.me` 共享根域 `Domain=.askbible.me` HttpOnly Cookie（`GET /v1/auth/sso`）秒通；跨域名 `tovcore.com` 与系列软件互跳附 60 秒单次即焚票据（`#sso=` + `/v1/auth/sso/authorize`）；五款 iOS 应用启用同团队（`AJ2998VZH6`）共享钥匙串 `$(AppIdentifierPrefix)me.askbible.shared`（随下一版 iOS 审核生效）。③ **共用同一套读经计划**：`askbible-sync` 新增权威计划摘要 `GET /v1/sync/reading/summary` 与单章打卡 `POST /v1/sync/reading/complete-chapter`；AskBible 与「看到」读完/听完双向自动打卡，查到与听到首页同步展示今日读经计划与一键跳读，不自动勾已读。
- **为什么**：同一位信徒在读经、3D 现场、查经、听道、诗歌五端切换时无需重复收邮件登录，读经计划只有唯一真源不再各自为政。
- **日期**：2026-12-04

### D-295 邮箱登录删掉 6 位验证码，只留「确认登录 + 配对数字」（2026-12-02）

- **决定了什么**（JOSHUA 2026-12-02「直接删掉」，O-58）：网页 / iOS / 安卓发登录请求时带 `link: true`，服务端就不在邮件里放验证码（主题、正文都没有），库里只存一个猜不中的非数字串，登录页也不再有验证码框和「验证并登录」按钮。用户只能在邮件里点「确认登录」，再点和屏幕上一样的数字。
- **为什么保留旧路径**：线上 iOS 1.1.12、旧版安卓和查到 / 听到 / Selah 共用 askbible-sync，只会填码；不带 `link` 的请求照旧发码，等这些版本都退场后再删服务端 `otp/verify` 的验证码分支。商店审核演示账号不返回配对数字，所以那时才显示验证码框，审核员照旧能登录。
- **日期**：2026-12-02；取代 D-51「6 位码兜底」。

### D-268 只留邮箱登录：删掉 Apple / Google 登录（2026-12-01）

- **决定了什么**（JOSHUA 2026-12-01「只留邮箱登录，其它APP也是」「全部只留邮箱」）：askbible-sync 删 `/v1/auth/oauth/apple|google` 与 `src/jwks.js`（含查到 / Selah 的 audience）；iOS 删 Apple 登录按钮、`SocialSignIn.swift`、`MemberOAuth.swift` 和 Sign in with Apple 权限；安卓删 OAuth 客户端函数（界面本来就只有邮箱）；网页本来就只有邮箱。
- **老用户**：账号按邮箱匹配（`users.email` 唯一，发码时统一转小写；线上 29 个账号无大写、无重复），用同一邮箱登录仍是原账号。只用过 Apple 匿名中转邮箱的 3 人见 O-38。
- **日期**：2026-12-01

### D-52 askbible-sync 承接查到账号层：独立同步表 + Apple audience（2026-12-01）
- **决定**：查到（JOSHUA 选方案 A，查到 D-46）不再直连 Supabase，登录 / 资料 / 注销走 askbible-sync；新增 `GET|PUT /v1/sync/chadao`（表 `chadao_sync_docs`，客户端合并后整份写回、最后写入为准，2MB 上限），账号注销同批删除；`APPLE_AUDIENCES` 加 `app.joshlabs.chadao`。
- **为什么**：查到没有自有后台，复用 askbible-sync 才能用上邮件确认登录 + 三选一配对；同步数据结构与 AskBible 读经文档不同，独立表不混用、不走 `mergeSyncBlobs`。
- **验证**：`lib/member-reading-sync/email-link-login.test.ts` 新增 2 例；Worker 版本 c1bafb07。

## D-269 图标恢复原版造型；章末两卡去插画（2026-12-01）
- **决定了什么**：① 全站图标换回 1.0.68 之前的原版造型——`ShellMaterialIcon` 用 Google Material Icons 实心版、`ShellMaterialCommunityIcon` 用 MDI，路径从两套字体导出到 `components/shell/original-icon-glyphs.ts`（单色内联 SVG，不加载字体；未收录的名字才回落 `sf-vector-glyphs`；导出脚本 `tools/export-original-icon-glyphs.py`）。取代 D-50 第 3 条里「统一手画 SF 图标」的部分。② 章末「继续阅读与思考」两卡去掉插画，只留图标（指南针 / 书架）+ 标题 + 简介，与原生 App 旧版主题图标卡一致；D-49 的两卡结构不变。
- **为什么**：JOSHUA「这几个图标不好看，原来的图标还好看」「其他页面的图标也换回原来的」「这2个图我们APP已经没有用了，现在保持多端都是对齐的」。原生壳已统一加载同一份 app-pack，改网页即五端对齐。
- **日期**：2026-12-01

## D-270 设置只留一处、页面标题统一令牌、原生壳外链交给系统（2026-12-01）
- **决定了什么**：① 去掉 `ScriptureChrome` 右上齿轮（删 `hideTypographyControl`），探索 / 目录 / 搜索 / 收藏 / 计划 / 隐私等页的设置只留左上抽屉一处（抽屉已有字号、圣经版本、语言、金句停顿）；章节页 `Aa` 胶囊与读经首页译本胶囊保留，它们是阅读现场的专用设置。② 页面标题只准用两档：`.ab-page-title`（主 Tab / 栏目页，26px/700 衬线）与 `.ab-doc-title`（关于 / 反馈 / 隐私 / 信经等说明页），规格只在 `kernel/src/tokens/tokens.css` 的 `--ab-title-*`，类在 `kernel/src/tokens/page-titles.css`；13 个页面 h1 已改挂类名。③ iOS `AppPackWebView` 补 `decidePolicyFor` + `createWebViewWith`，Android `WebViewClient` 补 `shouldOverrideUrlLoading`：主框架导航只要不是自身容器（iOS `askbible-pack://`、Android `pack.askbible.local`）或 about/blob/data，一律交给系统打开（含 JS 赋值 `location.href`、`_blank`、`intent://`、`tingdao:`/`chadao:`）；子框架（视频嵌入）照常。④ 原生 `/local-db/xrefs`、`/local-db/info-edition` 网页端参数改为 `b/c`（与 `/local-db/chapter` 一致），xrefs 兼容原生返回的数组格式；回归测试 `lib/read/local-db-params.native.test.ts`。⑤ 听到安卓下载死链 `my-class-media.joshlabs.app` 换 `td-media.askbible.me`（代码、原生内置 json、R2 `sibling-apps/apps.json` 同步）。
- **为什么**：JOSHUA「探索里面的设置不应该在左右上角都有」「保持统一的一套 UI，各页面去调用风格与配色」「检查听到、查到、陪你探索能不能打开」。审查实测：原生壳里外链在 iOS 点了没反应、在安卓会把 App 自己的页面换掉；章末「陪你探索」与交叉引用在原生壳一律 400，只能联网兜底，离线为空。
- **日期**：2026-12-01

## D-271 二级页统一返回键、卡片圆角令牌、全站去 Emoji 图标（2026-12-01）
- **决定了什么**（JOSHUA「全部你决定」，按推荐直接做，未出样稿）：① 底栏五个一级页（首页 / 全景 / 今日 / 圣经 / 探索）及关于、反馈等左上显示菜单；`/panorama`、`/read/plan-play` 补进一级页名单。其余二级页一律在同一位置显示壳层返回键 `ShellSecondaryBackButton`（44px，`arrow_back_ios_new` 单色图标），目标由 `shellSecondaryBackHref()` 按路径固定算出（/explore/* → /explore，/read/plans/:id → /read/plans，/read/* → /read 等），不用 history.back()，深链冷启动也能回对栏目。章节页、选译本浮层、/verse、/tv、/welcome 自带顶栏不加。删掉印鉴墙、收藏、探索占位页各自画的 `‹ ←` 返回键。② 卡片唯一圆角 `--ab-radius-card: 18px`，原 18/20px 的内容卡片改用令牌（App 图标方块不动）。③ 关于 / 反馈 / 隐私三页正文与卡片底色改用主题令牌，深色模式不再深底深字。④ 关于页、欢迎页、读经完成、今日勾选、全景、经文搜索里的 Emoji 与裸符号（📖🕯🌱🍃📅🎉✨☑☐✓✦⌕♡）全部换成单色 MDI 图标或语义色点；`tools/check-contracts.mjs` 的图标门禁从只扫 `kernel/src` 扩到 `components/`、`app/`。⑤ 新增 `tools/check-page-titles.mjs`（`npm run check:titles`，已进 `npm run check`）：`<h1>` 禁写死字号 / 颜色，存量 9 个文件冻结只减不增。
- **为什么**：二级页原来有的有返回、有的没有，且用裸 Unicode 字符；圆角各页 12–20px 不一；原图标门禁漏扫业务组件，导致 Emoji 残留。
- **日期**：2026-12-01

## D-272 固定色板令牌收编手抄色值（第 1 步，2026-12-01）
- **决定了什么**（JOSHUA「开始做第 1 步」）：`lib/theme-palette.ts` 新增 `STATIC_PALETTE_TOKENS`（23 个 `--ab-c-*`，明暗主题同值，生成进 `app/tokens.css` 的 `:root`），把存量文件里用了 10 次以上的 23 个色值，在**安全写法**里机械替换成 `var(--ab-c-*)`：Tailwind 任意值类（`text-[#C1660B]` → `text-[var(--ab-c-ember)]`，不带 `/透明度` 的）和 CSS 声明。共 545 处 / 35 个文件，写死色值 2145 → 1600，冻结水位线同步下调。替换前后 15 个页面 × 明暗两套逐元素比对计算色值，确认零视觉变化。
- **没动的**：JS 字符串里的色值（可能进 canvas / 图片导出 / 计算，`var()` 会失效）、`rgba(…, 透明度)`、带 `/透明度` 的类，以及只用几次的长尾色——留给第 2 步逐页处理（O-42）。
- **为什么**：调色板本身只有一二十个颜色，却被各页手抄两千多遍；先集中到一处，以后改色只改令牌。
- **日期**：2026-12-01

## D-273 固定色板第 2 步：近似色与带透明度写法收编（2026-12-01）
- **决定了什么**（JOSHUA「开始做」）：色板加 RGB 通道令牌 `--ab-c-*-rgb` 与 Tailwind 颜色名 `ab-*`（`text-ab-ember`、`bg-ab-paper-50/90`、`border-ab-parch-400/[0.5]`，都由 `lib/theme-palette.ts` 生成，`tailwind.config.ts` 引用同一份）。存量文件里与色板色差 ΔE < 2（肉眼不可辨）的颜色，在 Tailwind 类、CSS 声明（`rgba(…, a)` → `rgb(var(--ab-c-*-rgb) / a)`）、内联 `style` 色值里替换为色板，361 处 / 52 文件，写死色值 1600 → 1239。分享卡片画布文件、JS 常量与数据表不动。
- **没动的**：Tailwind 不认的透明度档位（`/12 /14 /16 /18 /88 /92`）现存 29 个类本来就不生效，保持原样，见 O-43。
- **日期**：2026-12-01

## D-274 原生壳回落取数的只读路径统一放行 CORS（2026-12-02）
- **决定了什么**：`workers/askbible-edge/src/index.js` 新增 `CORS_PUBLIC_READ_PREFIXES`（`/scripture/ /xrefs/ /data/ /read/companion/ /read/info-edition/ /verse-timings/`），这些静态 JSON 一律带 `Access-Control-Allow-Origin: *`；`workers/askbible-edge/test/edge.test.mjs` 读 `kernel/src/shims/native-api-shim.ts` 的原生转发清单逐条对拍，漏一条测试就红。
- **为什么**：JOSHUA「圣经页，陪你探索 听到 查到 手机这些还是打不开」。实测网页版三块都正常；App 壳里垫片把这些请求转到 askbible.me，但 Worker 只给 `/scripture/ /xrefs/ /data/` 发了 CORS 头，查到 / 听到卡（`/read/companion/`）和本地库未下载时的陪你探索（`/read/info-edition/`）被 WebView 拦下，内容空白。服务端修复，不用发新版 App。外链跳转（点「去查到看完整讲义」等）仍按 O-39：安卓 1.0.72 已修，iOS 等下一版。
- **日期**：2026-12-02

## D-275 暗色模式看不清：按扫描结果逐处补暗色（2026-12-02）

- **已作废（2026-12-02）**：暗色模式停用，见 D-289。
- **决定了什么**（JOSHUA「暗黑模式下，很多看不清楚」）：用脚本在暗色下逐页扫 25 个路由（390 / 1280 宽），算每段文字与实际底色的对比度，低于 4.5（大字 3）的按来源修：
  - `app/globals.css`：`html.dark` 下没配 `dark:text-*` 的 `text-amber-700/800` 统一改用 `--ab-accent-ink`（信经、窄门、年日、祷告等探索长文的编号 / 小标题 / 链接，原来 2:1）。
  - 书卷目录分区色（律法书、大先知书、保罗书信、启示录等标题与书号徽章）：暗色提亮版收进色板 `--ab-c-canon-*-dk`；读经首页这些色由 `BibleCatalogReadOutline` 写在 inline style，所以暗色规则带 `!important`、只针对带 inline 色的块。旧约蓝统一走已有令牌 `--ab-read-ot-speech`。
  - `lib/read/read-parchment-accents.ts`：读经首页经文轮播、今日计划的 inline 文字色改成令牌变量（新增 `--ab-ink-tertiary`），浅色值不变。
  - 读经规划页 `reading-planner.css` 换成局部变量 `--rp-*`，`html.dark` 下切暗色；引导页 `OnboardingDevotionIntro` 补 `dark:` 底色 / 文字（原来暗色下浅字压浅卡片）。
  - 读经计划页 `dark:text-stone-500` → `stone-400`（12 个文件）；音乐页队列 / 时间字提亮；探索长文 `.text-muted` 暗色 52% → 68%；章末打卡勾 `dark:text-amber-200/85`。
- **为什么**：主令牌（`--ab-*`）本身明暗都齐，问题出在组件里手写的深色字 / 浅色底没配暗色版。修前首屏扫出三百多处低对比（含背景图 / 视频上的误报），修后只剩 O-45 列的几处。浅色模式所有值不变。
- **以后**：新写组件用 `text-amber-7xx/8xx` 时自己配 `dark:text-*`；inline style 的颜色用 `var(--ab-*)`，别写死 hex。
- **追加（2026-12-02，JOSHUA「改成深色」）**：引导页、读经规划页「下一步」金底按钮的字由白色改为 `--ab-c-ink-900`（#1C1410），白字只有 1.8:1，改后明暗都约 10.6:1。其余金底按钮（章末「继续阅读」等）本来就是深字。金底按钮一律配深字。
- **追加（2026-12-02，JOSHUA「抽屉和弹层也扫一遍暗色」）**：脚本把 30 个页面上的按钮逐个点开（共 193 次，跳过删除 / 退出类），对新出现的抽屉、弹层、展开内容算对比度。补修：章末「上一章 / 下一章 / 返回顶部」和讲义「返回」赭色 → `--ab-accent-ink`；章末资料说明 / 纠错链接 42% → 62%；跳章面板书号 72% → 90%；读经规划第二页弱化字与「建议起步」徽章；全景页幕次卡未展开的编号与箭头 `dark:text-[var(--ab-c-gold-300)]`。只点了一层，抽屉里再点开的二级面板没扫。
- **追加（2026-12-02，JOSHUA「二级面板也扫一遍」）**：一级点开后新出现的按钮 / 开关 / 选项 / 标签页再逐个点开（26 页、约 545 次）。补修：读经规划「其它计划」行说明、起始日提示与前缀、选中卡的参考文字（暗色 0.55–0.72 → 0.78）；探索首页问候副标题由 inline 色改为类名，登录后 `umber-500` 暗色约 3:1 → `--ab-ink-secondary`，未登录橙字 → `--ab-accent-ink`。音乐页报的两条是透明度 0 的隐藏队列，误报。
- **日期**：2026-12-02

## D-276 发版期间不白屏：带上一版 assets + 加载失败自动刷新（2026-12-02，关 O-44）
- **决定了什么**：① `scripts/deploy-direct.sh` 在 `build-edge-assets` 后跑 `tools/carry-previous-edge-assets.mjs`，按线上 `/pack-manifest.json` 把上一版 `assets/*` 下载回 `dist-edge-assets/assets/`（sha256 校验，总量上限 12MB，任何失败只告警不阻断发布；只保留一版，Cloudflare 按内容去重不重复计流量）。② `kernel/index.html` 内联脚本：网页（非原生壳）上 `/assets/` 脚本或样式加载失败、或懒加载分包 `vite:preloadError` 时，1.5 秒后自动刷新，60 秒内最多 2 次（`sessionStorage` 计数），超过就不再刷新、错误照常抛出。
- **为什么**：JOSHUA「修 O-44 发版白屏」。传播期间新旧版本并存：旧 HTML 要旧哈希文件（①解决），新 HTML 打到还没更新的节点要新文件（只能等一下再取，②解决）；已打开很久的页面懒加载旧分包也由②兜底。本地实测：入口缺失时刷新 2 次后停止，正常页面只加载 1 次；线上上一版 29 个文件 2.8MB，带回耗时 0.6 秒。
- **日期**：2026-12-02

## D-277 固定色板第 3 步：长尾色值聚类收编，1187 → 607（2026-12-02）
- **决定了什么**：CSS、Tailwind 任意值类、tsx 里的样式字符串中，与已有 `--ab-c-*` 色差 ΔE < 2 的直接并入；其余按 ΔE < 2 聚类，出现 ≥3 次或跨 ≥2 个文件的聚类新增 53 个固定色板令牌（`white` / `black` / `tan-*` / `brown-*` / `rust-*` / `stone-*` 等，按色相 + 明度命名），共收编 581 处。带 canvas / 导出图片的文件、`url()` / `data:` 行、渐变等复合值不动。
- **为什么**：JOSHUA「继续收剩下的 1187 处」。生产构建下 29 页 × 明暗共 11216 个元素逐个比对（颜色、底色、边框、背景图、阴影、fill），零差异。
- **剩下 607 处**：约 330 处是内容配色数据（`template-preview-themes`、`AmbientBackdrop`、金句特效、书卷分区配色、专辑配色）和分享图 canvas，属于数据不是界面；其余约 270 处是只出现一两次的一次性颜色。见 O-42。
- **日期**：2026-12-02

## D-278 删 5 个无引用旧文件 + 金句阴影收成 3 个色板色，写死色值 607 → 487（2026-12-02）
- **决定了什么**：① 删除全仓库零引用的 `components/home/HomeDashboard.tsx`（旧首页）、`components/home/HomeVerseTypographyTopAccessory.tsx`、`components/music/AmbientBackdrop.tsx`、`lib/shell/chrome-on-canvas.ts`、`lib/auth/mobile-oauth-landing-html.ts`；② 金句字效阴影 `lib/home-prayer-pools/golden-verse-text-effects.ts` 的 13 个近似值收成暖白亮边 `tan-25`、深棕暗影（新增 `--ab-c-rust-950: #2A1400`）、赭色柔光 `rust-575` 三色，各档只调透明度。
- **为什么**：JOSHUA 看首页后指出「这页只要 3 个色」，查明首页清单里的 56 处大多是没人用的旧首页、看不出差别的阴影透明度变体和别页弹层；JOSHUA「都做」。阴影改前改后渲染比对，差异像素 0.02%（格子边缘），肉眼无差。
- **日期**：2026-12-02

## D-279 O-42 选 A：数据配色单列；删 12 套未用主题预设；O-47 判为误报（2026-12-02）
- **决定了什么**：① `scripts/check-hardcoded-colors.mjs` 新增 `DATA_COLOR_FILES`（书卷分区 / 专辑配色数据、分享图 canvas、第三方品牌色、信经正文、运行时算出的 rgb()、镜像原生的字幕阴影），这些照样冻结只减不增，但和界面写死色值分开报数；② 删除 `/template` 设计参考页与 4 个只给它用的组件，`template-preview-themes.ts` 只留 parchmentShell；③ O-47 关闭为误报：首页字效 D-13 已撤，没有可选入口。
- **为什么**：JOSHUA「都按你的推荐」。写死色值 487 → 333，其中界面写死 227 处、数据配色 106 处。
- **日期**：2026-12-02

## D-280 配色改为「从界面反推」：以看得见的核心色为准（2026-12-02）
- **决定了什么**：JOSHUA「用现在的界面来反推，把所有不相关的色删了」。不再逐处登记写死色值，改为实测线上界面实际画出的颜色，定浅 / 深各约 10 个核心色，其余并入或删除。第一步先删 16 个全仓库零引用的色板变量（定位探针 / 手机外框模型残留，浅深共 20 行）。
- **为什么**：34 页 × 明暗实测共画出 404 种颜色，但约 10 个核心色已覆盖 82–93% 的面积和字数；色板变量 182 个里静态零引用的只有 16 个，光查代码减不下来。
- **日期**：2026-12-02

## D-281 读经正文行距 1.5 → 1.8，段间距 0.65 → 0.9rem（2026-12-02）
- **决定了什么**：JOSHUA 在手机外壳里对比 3 个样稿后选 B：字号不动（仍跟「Aa」档位走），段落连排与逐节分行两种正文统一行距 1.8，段落连排段间距 0.9rem（与逐节一致）。对照译本小字保持 1.5。改在 `app/(app-shell)/read/surfaces/03-chapter-columns-and-inline.css`。
- **为什么**：中文 1.5 倍偏挤，红字与引号段落尤其密；1.8 后一屏约 11 行（原 14 行），字号档位不受影响。
- **日期**：2026-12-02

## D-282 固定色板近似色并入 16 个核心色（O-49 第一批，2026-12-02）
- **决定了什么**：JOSHUA「好，开始」。固定色板 `--ab-c-*` 中与核心色色差 ≤10 的 38 个变量删掉，全部引用改指核心色（ink-900 / bark-800 / bark-850 / bark-700 / umber-700 / umber-500 / amber-600 / amber-300 / gold / tan-150 / tan-200 / cream-100 / cream-200 / paper-50 / white / black）；bark-800、bark-850 微调到暗色主题 surface / elevated 的实际值。固定色板 87 → 49 色。
- **为什么**：这些色肉眼分不出（首页 / 读经 / 章节 / 书卷目录 / 探索 明暗 10 张截图像素变化 ≤0.4%），却各占一个变量。`ember`（#C1660B）没并：它常作橙底白字，并进 amber-600 会让对比度从 3.9 掉到 3.0（见 O-46）。
- **日期**：2026-12-02


## D-283 播放栏三端以 iPhone 为准对齐（2026-12-02）
- **决定了什么**：JOSHUA「对齐，以 iPhone 为准」。iOS `Read/PlaybackDock.swift` 不动；网页 `components/bible/ReadScripturePlaybackDock.tsx` 两头按钮离屏边 40 → 24、中间三键间距 24 → 28、进度行触控高 36 → 44（整条 110 → 118）、补顶部 0.5px 分隔线；安卓 `ui/PlaybackDock.kt` 搜索键 44 → 48、进度行 28dp → 44dp（整条 102 → 118）。
- **为什么**：多端统一排版，以 iOS 真机为标杆（准则 M）。三端尺寸常量本来一致，差在网页外层多套了 16px 边距、间距写成 gap-6，安卓 11-30 改成 28dp 紧凑行。注意 `dockContentHeight` 常量 97 是标称值，实际坞高 118（进度行 44 触控高）。
- **日期**：2026-12-02

## D-284 iPhone 底栏图标改用 Material，与网页 / 安卓同一套（2026-12-02）
- **决定了什么**：JOSHUA「iPhone 改 Material」。`apps/askbible-ios/AskBible/Shell/ShellTabBar.swift` 底栏不再用 SF Symbols（house / scroll / sun.horizon / book.closed / safari），改用 App 内置 MaterialIcons 字体 27pt：首页 home、全景 layers、计划 today、读经 menu_book、探索 explore（指南针），与安卓 `ui/ShellTabBar.kt` 完全一致；删掉不再用的 `sfSymbol`。
- **为什么**：D-269 已定全站用 Material 图标；SF Symbols 按苹果授权只能用在苹果平台，网页 / 安卓无法跟 iPhone 对齐，只能反过来让 iPhone 跟。
- **遗留**：网页「探索」用的是 auto_stories（打开的书），与安卓 / iPhone 的指南针不同，见 O-51。
- **日期**：2026-12-02

## D-285 手机跳章目录改左右两栏：书卷与章同屏（2026-12-02，O-52 选 B）
- **决定了什么**：JOSHUA 选 B。手机（<768px）点章页顶部「书卷 章 ▾」弹出的目录改为：顶部「旧约 39 / 新约 27」切换；左栏按正典十段列书卷（字号 17、行高 38、宽 144，分区名居中、两侧细横线；先按「分类居右」做过，随后 JOSHUA 改为「分类有简单横线，并且分类居中」）；右栏所选书卷章号 4 列（40 高、间距 4、16 号字，当前章深底）。JOSHUA 追加「间距要紧凑」后从 44 / 6 收到 38 / 40 / 4。点书卷右栏就地换章，不再分「章号页 ↔ 圣经目录页」两层。新组件 `components/bible/JumpCatalogTwoPane.tsx`、样式 `app/(app-shell)/read/surfaces/08c-chapter-jump-two-pane.css`；宽屏三栏 `JumpCatalogWideGrid` 不变。
- **为什么**：原来书卷和章不能同屏，换书要先退回目录；两栏让书卷一直可见。JOSHUA 追加「左边目录字号要大」「分类居右」。
- **App 内**：弹层在原生播放栏 + Tab 栏之下，`html[data-native-shell="1"]` 时底部让出 `--askbible-bottom-inset + 3rem`（实际坞高 118 比标称 97 多）。
- **日期**：2026-12-02

## D-286 全站颜色并成 18 个核心色（O-49 收尾，2026-12-02）
- **决定了什么**：JOSHUA「全部并成最少的使用色」（取代同日「正典分区色先不动」）。
  - 核心色 18 个，都在 `lib/theme-palette.ts` 的固定色板：ink-900 / bark-800 / bark-850 / bark-700 / umber-700 / umber-500 / sand-500 / tan-200 / tan-150 / cream-200 / cream-100 / paper-50 / white / black / amber-600 / amber-800 / amber-300 / gold。
  - 固定色板其余色（含 ember、蓝 / 灰提示底、canon-*-dk）、读经专用色 `--ab-read-*` 49 个，全部删掉，引用改指核心色。
  - 明暗语义色、`kernel/src/tokens/tokens.css`、`--brand-*` 默认值，色值就近对齐核心色。
  - Tailwind 自带色阶（amber / stone / zinc / sky …）在 `tailwind.config.ts` 里改指核心色（表 `TAILWIND_NAMED_TO_CORE`）。
  - 书卷目录十段分区色统一成核心橙。
  - 组件里写死的色值就近换成核心色变量。
- **刻意保留的**（功能色，不算界面配色）：状态色（成功橄榄绿 / 提醒 / 危险）、红 / 绿 Tailwind 色阶（只用于报错与成功）、划重点四支颜料、经节选中蓝、神的话语色（`--ab-read-ot-speech` / `oracle-speech`）；音乐 / 场景 / 电视 / 分享卡 / 第三方登录图标等内容数据配色。
- **为什么**：实测非内容页实际用到的颜色（不计透明度），亮色 68 → 28、暗色 78 → 31；剩下的都是核心色的透明叠加和上面那些功能色。
- **对比度**：ember 并进 amber-600 后，橙字、橙底浅字会掉到 2.9:1。改法是：橙字改 amber-800（暗色 amber-300），橙底浅字的按钮底改 amber-800。逐页扫描结果，低于 3:1 的字：线上 136 处 → 新版 86 处，没有新增。
- **日期**：2026-12-02


## D-287 章页播放栏左键：搜索 → 上一章（2026-12-02）

- **决定了什么**：JOSHUA「这个图标换成上一章的切换」。读经章页播放坞最左的搜索键改为「上一章」（skip-previous，36 号，和右边下一章对称），点了直接播上一章；本卷第 1 章跨到上一卷末章，创世记 1 章不动。同日追加（JOSHUA「计划页也改成上一章」）：读经计划播放页左键也改上一章——退回计划队列上一章，不改已读；队列第 1 章不动。
- **三端**：网页 `ReadScriptureAudioDockStrip` + 播放上下文新增 `skipScripturePrev`（`getPrevScriptureChapter`），已上线；iOS `PlaybackDock.onSkipPrev` / 安卓 `PlaybackDock(onSkipPrev)` 已改已编译，随下一版发（O-50）。
- **为什么**：搜索在章页顶栏已有入口；播放时来回切章比搜索常用。
- **日期**：2026-12-02

## D-288 章末「听到 · 本章讲道伴听」改标题通栏 + 就地播放控制条（2026-12-02，O-54 选 A）

- **决定了什么**：每篇讲道标题占满一行（不再被「文稿与笔记」药丸挤成 4–5 行），文稿入口改成右上角 36px 圆形文档图标；正在播的那篇下方就地展开控制条：可拖进度条 + 时间、语速（1 / 1.25 / 1.5 / 2 / 0.75 循环）、后退 15 秒、播放暂停、前进 30 秒。
- **怎么做**：`components/bible/ReadChapterCompanionModules.tsx` 的 `SermonPlaybackBar`，接 `useMusicShellPlayback` 的 `seekRatio` / `getAudioElement`；讲道语速只设在 audio 元素上，不写经文语速设置。样式 `10-companion-modules.css`，宽屏侧栏卡片窄（约 200px）时用容器查询收小按钮、去掉右侧占位。
- **为什么**：标题是主信息，药丸占宽不值；讲道一小时上下，没有进度和快进基本没法听。
- **日期**：2026-12-02

## D-290 左上用户菜单只放「探索」；App「今日」页去回退、收紧顶部（2026-12-02）

- **决定了什么**：① 左上用户菜单（抽屉）只在 `/explore` 显示，其他页（圣经、全景、今日、首页、听到等）都不显示，也不能从左边缘划出（`AppShellTopBar` 里 `userMenuAllowed`）。部分取代 D-270 / D-271「一级页左上都显示菜单」。② App 底栏「今日」打开的是 `/plan`，原来不算一级页，被当二级页加了回退键；现在 `/plan` 与 `/read/plan-play` 同为一级页。③ 今日页滚动区不再重复加顶部安全区，标题从 178px 上移到 119px（iPhone 外壳实测），与其他一级页对齐。
- **为什么**：JOSHUA「这个页是今天同行页，上面不应该还有回退，另外这里空太多了」「用户左菜单放探索里就好，其它地方不要」。
- **日期**：2026-12-02

## D-289 全端锁浅色，暗色模式停用（2026-12-02）

- **决定了什么**：JOSHUA「我想关闭暗黑模式，好统一版面」，选方案 A：网页、iOS、安卓（含网页壳与 iOS 小组件）一律浅色羊皮纸，不再跟随系统深色；iOS / 安卓左上抽屉里的「外观：跟随系统 / 浅色 / 深色」选择器删掉（留着点了也没用，违反「显示与数据一致」），三条文案同步从 `tools/native-copy-extra.json` 删除。
- **怎么做**：网页开机脚本 `lib/read/sync-html-dark-class.ts`、`kernel/index.html` 只摘 `html.dark`；`kernel/src/bridge/web-fallback.ts` 的 `resolveThemeMode` 恒为浅色；`app/globals.css` `color-scheme: light`；删全景、首页调节面板里的 `@media (prefers-color-scheme: dark)`。iOS `ParchmentSchemeInjector` 固定 `.light` + `Info.plist` `UIUserInterfaceStyle=Light`；安卓 `AppAppearance` 固定 `dark=false`。
- **没删的**：全站 322 条 `.dark` CSS 和 609 处 `dark:` 写法、iOS `Parchment.dark` / 安卓 `Parchment.dark` 色板都留着，只是不再生效；以后真要夜读，按「一份令牌定义暗色、五端同源」重做（方案 B），不用整页反转色（`filter: invert` 会让底栏等固定定位元素失效、羊皮纸变脏灰）。
- **为什么**：网页和 iOS 原生的暗色各写各的，版面对不齐；先统一成一套浅色。
- **作废**：D-275（暗色逐处补色）不再适用；2026-09-16「iOS 支持深色模式」作废。
- **日期**：2026-12-02

## D-291 用户菜单改成探索页右上头像 + 底部弹卡；探索问候改「天路客」（2026-12-02，O-55 选 B）

- **决定了什么**：① 去掉左侧抽屉，探索页右上放头像圆点（登录后显示名字首字母），点开从底部弹出卡片：账户卡（未登录点了去登录，已登录显示名字邮箱）、全局字号四档（跟随系统 / 标准 / 大 / 特大）、宫格（圣经版本、语言、发送反馈；网页另有「安装 App」），登录后列读经同步、退出登录、删除账户；网页底部留「回主页」。语言点进卡片内二级列表选。奇数格时最后一格占满一行。② 不再放：音乐（底栏已有）、章末伴读开关（章末卡片上就地开关）、检查更新与版本号（后台静默更新；除 Cabinet-X 外不显示版本号）、欢迎页（已下线）、金句停顿（JOSHUA「停几秒也不需要放出来」，按已存值或默认值走，写入函数已删）。③ 探索页未登录问候「平安，旅人」改「平安，天路客」（英文仍 Peace, Pilgrim）；JOSHUA 2026-12-02 确认保留「平安，天路客」，不改「愿你平安」。
- **代码**：`components/shell/ShellUserSheetContent.tsx` + `shell-user-sheet.css`（只用语义令牌）；`AppShellTopBar` 删左上菜单键、左边缘划出、抽屉；删 `ShellNavDrawerContent.tsx`、`ShellNavDrawerVersionFooter.tsx`、`AppTextSizePicker`。App 内卡片底部让出原生 Tab 栏（`--askbible-bottom-inset`）。
- **为什么**：JOSHUA「用户菜单拿出来出方案优化」「选 B」「欢迎页已没有了」「旅人改天路客」。单手好按，13 项减到 3–4 格。
- **日期**：2026-12-02
- **D-291 追加（同日）**：「摘录与印记」四色筛选只放色点（名字改为读屏标签与悬停提示），连「全部」一行放下，不再横滑（`UnifiedNotesSection.tsx`，JOSHUA「这里一行就好，不需要写色彩名」）。
- **D-291 再追加**：四个色按钮改为整块填色、平分「全部」右边的宽度，不再是浅底套小圆点；选中加一圈墨色描边（JOSHUA「4 个色直接填满就好，不需要大小内套」）。
- **D-291 再追加 2**：「全部」与四个色块五等分一行、同样大小（grid 五列，JOSHUA「这些跟前面的全部要一样大小」）。

## D-292 一级页上滑后顶部出现小标题栏（2026-12-02，O-56 选 A）

- **决定了什么**：今日、圣经、全景、探索等一级页，大标题（`h1.ab-page-title`）整块滑到状态栏下方后，顶上淡入一条小标题栏：高度 = 顶部安全区 + 44px，中间 17px 小标题，羊皮卷底（与底部固定栏同一张图、按整屏铺取顶部一截，暗色叠同样的压暗渐变），底部细线；滑回去淡出。探索页小栏写「探索」（h1 的 `data-compact-title`），其他页取大标题文字。内容不会再和状态栏的时间、电量叠在一起。
- **代码**：`components/shell/ShellCompactTitleBar.tsx` + `shell-compact-title-bar.css`，挂在 `ShellTemplateChromeLayout` 一级页分支，逐页不用接；用滚动事件（捕获）+ rAF 量位置。暂不带右侧按钮（如「换计划」），按钮仍在大标题旁。
- **为什么**：JOSHUA「手机 APP 模式，通常是上面固定出来吧」「选 A」「上面的停留部分，也可以是羊皮卷底」。
- **日期**：2026-12-02

## D-293 整体操作能仿 iPhone 的都仿 iPhone（2026-12-02，通用原则）

- **决定了什么**：交互方式（导航、上滑标题、底部弹卡、返回、开关、分段控件、列表、手势等）有 iPhone 原生惯例的，一律照 iPhone 做；三端（网页 / iOS / 安卓）都以 iPhone 为准。
- **为什么**：JOSHUA「整体软件的操作，能够仿 IPHONE 的，都仿 IPHONE」。
- **怎么用**：新做或改界面时先想 iPhone 自带 App 怎么做；与此冲突的旧做法逐步改，遇到需要取舍的出样稿。
- **日期**：2026-12-02

## D-294 探索页头像改 iPhone App Store 式：大标题行右侧 + 小标题栏右侧（2026-12-02）

- **决定了什么**：账户与设置头像不再固定浮在屏幕右上（会压住 D-292 的顶部小标题栏）。没滑时放在「平安，天路客」大标题行右侧，跟着内容滑走；滑上去后在顶部小标题栏右侧出现小一号的头像，和「探索」居中对齐。两处点开同一个底部弹卡（事件 `askbible:open-user-sheet`，弹卡仍挂在 `AppShellTopBar`）。
- **为什么**：JOSHUA「探索页这个设置图标放在哪里合适，现在有冲突」；按 D-293 照 iPhone（App Store / 音乐 App 的头像位置）做，未另出样稿。
- **日期**：2026-12-02

## D-296 安卓官网版原生更新：小提示 → 后台静默下载 → 「立即更新」，严格核对大小（2026-12-02）

- **决定了什么**：官网 APK（`web` 变体）打开时发现新版，顶部一行小卡片「发现新版 x · 14.3 MB，正在后台下载」，4 秒自己收起；后台用 HttpURLConnection 静默下载（不进通知栏），边下边数字节，超过 version.json 的 `apkSize` 或 18 MB 上限立即停；下完核对大小和 `apkSha256`，不符就删掉、下次再试；通过后顶部提示「新版 x 已下载好 · 14.3 MB」+「立即更新」「以后再说」（以后再说只收起本次，下次打开再提醒）。取代原先的阻塞对话框。网页版面照旧无感热更，不提示。保留 `REQUEST_INSTALL_PACKAGES`（JOSHUA 选「保留权限，App 内后台下载」），红色警告靠 Play Protect 申诉（O-57 ①，材料 `docs/play-protect-appeal.md`）。
- **发布侧**：`~/bin/deploy_android.py` 往 version.json 写 `apkSize` / `apkSizeMB` / `apkSha256`；上传后 HEAD 核对线上大小 = 本地，不一致不写 version.json；`--page-only` 沿用线上 sha（大小一致时）。
- **为什么**：JOSHUA「以后打开 APP，有新版，有简单提示，然后后台无感下载，再提醒点击立即更新」「这次的下载文件有多大，里面要体现，要严格守住大小」。
- **日期**：2026-12-02

## D-297 内核开章必报原生壳（`reader.openChapter`），App 章页才出原生播放坞（2026-12-02）

- **决定了什么**：App 里网页播放坞被 `native-shell-overrides.css` 隐藏、改由原生壳画，但壳只在知道「当前开着哪章」时出坞；此前只有原生入口（原生搜索 / 计划 / 点播）会设这个状态，内核里开章、站内跳章、返回键换章都不通知壳，所以安卓（以及 iOS 首次进圣经 Tab）看经文底下没有播放栏。改为内核在路由层（`kernel/src/shims/next-navigation.tsx` 的 `reportNativeChapterRoute`，挂在 `KernelNavigationProvider` 的 pathname 变化上）每到 `/read/<书>/<章>` 就调 `reader.openChapter`（契约补进 `kernel/src/bridge/contracts.ts`）；同章只报一次，离开章页清掉、回来重报。iOS / 安卓壳原本就实现了这个方法，**只改内核，走热更新，不用重出安装包**。
- **顺带对齐**：安卓点「圣经」Tab 原来没开过章时进 `/read` 目录，iOS 直接进上次那章；安卓 `MainActivity.kt` 改成与 iOS 一致（原生改动，随下一版 APK，记 O-50）。
- **为什么**：JOSHUA「安卓打开经文没有看到下面的播放栏……查清楚是不是严格按多端同步，同一个内核，同一个排版」。经文正文、版式都是同一个内核；原生只负责底栏和播放坞，两者之间的状态必须由内核单向报给壳，不能靠各壳自己猜。**以后原生壳要依赖的内核状态（当前章、当前页），一律由内核主动报，不在壳里另算。**
- **日期**：2026-12-02

## D-298 经文搜索全端提速：原生直查 `/local-db/search` + Web 单文件紧凑索引预热（2026-12-02）

- **决定了什么**：
  1. **原生轻壳（iOS / 安卓）直查本地 C SQLite**：`lib/read/search-scripture-verses-web.ts` 在 `isNativePackRuntime()` 下直接请求 `/local-db/search?t={dataId}&q={q}&limit=500&scope={scope}`（支持 `b/c` 本章范围与 `LOCAL_SUBSTITUTE_TRANSLATION_IDS` 译本别名归一），走本机已内置的 SQLite 库离线响应（约 15–60ms、零网络），不再被垫片转发到 `askbible.me/scripture/*` 发 66 次跨站请求。
  2. **Web 单文件紧凑搜索索引与进页预热**：`scripts/build-static-scripture.ts` 同步生成 `public/scripture/_search/{translationId}.json`（剥离朗读分色与金句标记的纯文本二维数组，Brotli ~800KB），把全本搜索的 11 轮 × 6 卷串行瀑布合并为 1 次静态 CDN 请求；进入 `<ReadScriptureSearchClient />` 即静默预热到内存，后续检索纯内存扫描约 2–3ms；未预热时搜「本章」只拉单卷 JSON（~50KB）。
  3. **输入与大列表渲染零卡顿**：拆分输入态 `query` 与结果高亮态 `committedQuery`（`React.memo` 隔离 + `.read-scripture-search-results > li` 开启 `content-visibility: auto`），打字时不再每键同步重排 500 条命中；加 `searchSeqRef` 丢弃过期慢响应，预热后防抖缩至 `90ms`（回车立即触发）。
- **为什么**：JOSHUA「现在的搜索，非常慢」。原实现在 App 内漏接 `/local-db/search` 误走 66 次公网请求，在网页端分 11 轮串行拉取 66 卷且每键重排 500 条 DOM。仅改内核与静态索引，走 `npm run ship` 热更四端同时生效，无需重出 APK/IPA。
- **日期**：2026-12-02

## D-300 修复安卓地图读经页点击失效、显卡闪退、音频禁播与顶底栏遮挡（2026-12-04）

- **真机根因（三星 S23 Ultra `SM_S918W` 实抓日志与截图定位）**：
  1. **跨域 OOPIF `iframe` 吞点击 + Adreno-GSL 崩溃**：原 `ShellTab.MAP` 走 `https://pack.askbible.local` 内核再套跨域 `<iframe src="https://kd.askbible.me/...">`，在 Android Chromium 158 + Compose `AndroidView(WebView)` 下拉起独立 `SandboxedProcessService0`（双进程内存超 1 GB），不仅吞掉 `iframe` 内全部 `<button>` 点击，还在共享 WebGL2 纹理时高频触发 `Adreno-GSL ioctl_kgsl_syncobj_create fail 22` 与 `GPU state invalid`，导致前台进程被系统 `SIGKILL (status=9)` 强杀。
  2. **顶底偏移误传 `0` 导致播放按钮整排被盖住**：`KandaoMapStage.tsx` 在 `data-native-shell="1"` 下将 `bottomOffset` 硬编码返回 `0`（忽略 `--askbible-bottom-inset`），且 `topOffset` 仅读羊皮卷页才写的 `--askbible-safe-top`，导致顶栏压进三星打孔状态栏，底部 `StagePlayBar` 的「上一章 / 播放 / 下一章 / 全文」整排控制键完全被原生 `ShellTabBar` 遮住。
  3. **WebView 默认拦截音频播放**：安卓 `WebView` 未设 `mediaPlaybackRequiresUserGesture = false`，拦截了整章真人朗读与场景环境声景。
- **决定了什么**：
  1. 安卓 `ShellTab.MAP` 独立挂载原生顶层 `MapAtlasWebView.kt` 直连 `kd.askbible.me` 无缝舞台（零跨域 `iframe`、单渲染进程省 ~430MB 内存），开启 `mediaPlaybackRequiresUserGesture = false`、`databaseEnabled = true`，补齐 USFM ↔ 看到书卷码与 3D 场景映射、离线重试兜底、系统返回键优先关抽屉、SSO 会话直注、深空舞台底栏变暗及与原生三路音频的互斥/压低联动。
  2. 共享内核 `KandaoMapStage.tsx` 复用 `measureAppShellSafeTopPx()` 并读取原生 `--askbible-bottom-inset` 动态同步 `topOffset` / `bottomOffset`（同步修复 iOS 与 Web 端），外框加 `data-shell-swipe-nav-exclude` 防横向拖地图误切路由。
- **日期**：2026-12-04

## D-301 不整体移植 Rust，改建每周速度体检（2026-12-04）
- 决定：AskBible 瓶颈在音频、渲染、网络，不在计算，不整体移植 Rust；照 Cabinet-X 建每周速度体检（`scripts/speed-check.mjs`，说明与基线 `docs/perf/README.md`），每周一 04:00 自动跑，超上限 / 退步 >20% / 每类最慢的才优化上线。只有量出确属重计算的小块才考虑 Rust/WASM。
- 首份基线全部达标（音频起播中位 176ms、翻章 30ms、搜索 108ms、冷开 0.4–0.95s、地图 1.5s、帧 p95 16.8ms）。
- 为什么：先量再改，避免为不存在的瓶颈重写。

## D-303 AI 友好架构与防互窜治理（2026-12-05）
- 决定：新增 `scripts/check-boundaries.mjs`（依赖方向 + 单文件 ≤800 行，历史违规进基线只拦新增），挂进 `npm run check`、提交前钩子和 `deploy-direct.sh`；新增 `docs/OWNERSHIP.md` 定目录归属和并行守则；每晚测速产物 `docs/perf/nightly|runs` 移出版本库；`CODE_MAP.md` 去掉行数，免得每次编辑都改动地图。
- 为什么：JOSHUA 要让 AI 精准改代码、并行会话不互窜、工作区保持干净；靠门禁强制，比靠文档自觉可靠。
- 基线：16 条（7 条反向依赖 + 9 个超长文件），之后逐步清。

## D-304 速度以「中档安卓 + 4G」为准，首轮冷开优化（2026-12-05）
- 决定：测速默认模拟中档安卓（4G 1.6Mbps / 150ms + CPU 慢 4 倍），`--fast` 为 Mac 参考档。上限：首页 / 读经页 / 人物页可交互 ≤2.5s、地图可用 ≤3s、音频点播放到出声 ≤500ms、翻章 ≤300ms、搜索 ≤300ms、地图每帧 p95 ≤20ms。每晚 `~/bin/speed-nightly.mjs` 跑 `scripts/speed-check.mjs`。
- 为什么：在 Mac 上测全部达标，换成中档安卓 4G 冷开读经页要 6.5s、地图 8.4s，原上限掩盖了真问题（JOSHUA 2026-12-05「定的不对，出来的就不需要优化」）。
- 已做（三轮均已上线）：入口按地址提前并行拉本页路由代码；`index.html` 一开始就并行拉首访章页经文 / 探索页数据（`window.__abEarlyFetch`）；背景音乐只在要恢复播放时预取、灵修稿延后 6s；潮语音频清单按需加载；音乐首页界面移出 `shell-services`。
- 前后（中位，中档安卓 4G）：读经页 6486→4991ms，人物页 6995→5457ms，首页 2995→3018ms，地图 8369→7547ms，音频 679→680ms。剩余超标见 O-60。
- 第二批（2026-12-05，均已上线）：探索 / 读经子页按需加载（`ShellExploreRoutes` 166→4.5KB gzip）；英文文案按需加载（zh-CN 已含 en 全部条目）；曲库移出外壳；取消 `shell-services` 强制大包（开场必下 267→230KB gzip）；`routePreloadPlugin` 打包时把每类地址的代码块写进 index.html 冷开即并行下载；地图预连 kd.askbible.me；看到图标 65→12KB。音频测法改为章页停 1.5s 后点（真人不会翻章后 0.1s 就点）。顺手修人物详情页空白（`legacy-figure-preview.json` 的 profiles 是数组）。
- 第二批后（5 次中位）：读经页 4.0s、人物页 4.0s、首页 3.0s、地图 6.5s（仍超）；音频 33ms、翻章 68ms、搜索 115ms（达标）。
- 第三批见 D-307：全部达标（首页 0.84s、读经 / 人物 0.56s、地图 2.75s）。

## D-305 读经页美化六项（2026-12-05）
- 决定：JOSHUA 看完总样稿（`docs/design-concepts/beautify-6-items-2026-12-05.html`）说「按推荐全做」：① 经文正文改书卷宋体（`--ab-font-serif`，系统自带零下载），行距 1.85；节号缩小上标、调淡、用黑体；② 划重点青石蓝 → 灰紫 `#80688A`、石榴红 → 赭红 `#B86242`，只换显示色，存储 hex 不变（跨端同步不受影响）；③ 纯读模式：章页轻点经文，顶栏 / 播放坞 / 底栏 / 节号淡出，再点回来（`hooks/useReadPureTap.ts`）；④ 全站唯一缓动 `--ab-ease` 与三档时长 `--ab-dur-press/fade/page`（`kernel/src/tokens/tokens.css`），新动效一律引用；⑤ 夜读：D-289 已全端锁浅色，本次不动；⑥ 羊皮底叠 3.5% 纸纹（内联 SVG，<1KB）。
- 为什么：阅读产品的美感八成在排版和节奏；全部走现有令牌真源，零新资源下载。
- 补充（同日）：手机主流 App 多默认黑体，JOSHUA 定「加上切换」——章页 `Aa` 排版行第三格「宋体 / 黑体」，默认宋体，存 `scriptureFont`。
- 补充（同日，JOSHUA「书名章是不是也要一起宋」）：章页标题书名 + 章号跟正文同一字体（`--read-scripture-font-family`），Aa 切黑体时一起换。原生播放坞同日改为独立悬浮椭圆胶囊、五格等宽播放键居中、循环图标改 Material 实心字形、整体缩小（播放 44 / 侧键 34 / 最宽 300），安卓 1.0.82–1.0.85，iOS 已改未提审。

## D-306 网页 Aa 面板点主版本即换版本，对齐安卓（2026-12-05）
- 决定：章页 `Aa` 面板「圣经版本」第一行（主版本）改成可点，点开单选版本列表，选中即换（对齐安卓抽屉「圣经版本」点行弹列表）；「+ 添加」仍用于多版本对照。
- 为什么：JOSHUA 反馈网页上版本那一栏点不动，只能走「+ 添加」，与 App 不一致。

## D-307 冷开首屏快照 + 地图页让路（2026-12-05，关 O-60）
- 决定：① 发布时 `tools/prerender-snapshots.mjs` 用本机 Chrome 预渲染首页 / 人物页 / 章页模板的真实 DOM，并只抽出用到的样式（存 `dist-edge-assets/_snap/*.json`）；边缘 `workers/askbible-edge/src/first-paint-snapshot.js` 冷开时把快照和内联样式写进 HTML（章页按地址填本章 cuv-simp 经文），主样式表改为不挡首屏；真实页面出现同一元素后快照自动撤掉（最长 15s）。选了别的语言 / 译本、或在原生壳里时快照当场撤掉。② 地图页 `/panorama` 首次来访：`kernel/index.html` 直接起「看到」iframe（#ab-kd-early），`KandaoMapStage` 接管同一个 iframe 不重载；外壳代码等看到发 `kandao:stage-tone`（舞台就绪）后再下载执行（边缘 `deferShellForEarlyMap`，最长 3.5s）。③ 看到（圣经世界）`vite.config.ts` 内嵌时并行预拉 PlatformGate→App 代码块（maplibre/three/无缝地图不预拉，实测会抢带宽变慢）。④ `speed-check.mjs` 限速改为打开地址前挂好（HTML 自带首屏后，异步挂会漏测第一个请求）。
- 为什么：中档安卓 4G 下必下 JS 约 230KB gzip，光下载 + 4 倍慢 CPU 执行就超 2.5s，继续拆包压不到；地图是外壳与看到抢同一条带宽和主线程。
- 结果（线上 5 次中位，中档安卓 4G）：首页 3.0→0.84s、读经页 4.1→0.56s、人物页 4.0→0.56s（首屏出内容；完整可操作约 3.7s）、地图 7.4→2.75s；音频 / 翻章 / 搜索照旧达标。
- 坑：快照与构建同批生成，别手动改 `_snap`；地图页先起的 iframe 在 body 层（z-index 0），外壳在地图页的羊皮纸背景层会被临时隐藏、只留底栏可点；看到不发 stage-tone 时外壳 3.5s 后照常启动。

## D-308 AskBible 发布时自动上传安卓安装包
- **决定了什么**：`scripts/deploy-direct.sh` 网站发布成功后，比较 `apps/askbible-android/app/build.gradle.kts` 的 versionName 和线上 `media.askbible.me/version.json`；本机更新就用同一份代码自动跑 `deploy_android.py` 打包上传（自动从主目录带上不进 git 的 `assets/nature`、`assets/music`、`local.properties`），版本相同就跳过。
- **为什么**：JOSHUA 2026-12-05「AskBible 那边的发布也自动打安卓包」。按版本号触发而不是每次都打：网页改动靠应用内后台更新，每次都重出 14MB 安装包、递增 versionCode 会让用户反复收到无内容的更新提示。
- **日期**：2026-12-05

## D-309 全 App 只有一个播放坞（灵修并入读经播放坞）
- **决定了什么**：网页 `ReadScripturePlaybackDock`、安卓 `PlaybackDock(DockAudio)`、iOS `PlaybackDockView(DockAudio)` 是各端唯一的播放坞；灵修不再自画播放条，改为同一个坞 + 坞顶一行「日期 · 篇名 + ×」，左右键为前一天 / 后一天，语速与循环两格留空。以后新增音频场景也只传状态和插槽，不另写播放条。
- **为什么**：JOSHUA 2026-12-05 截图「播放器没有全部更新……多处不同，还会出错」（安卓灵修条无底色叠在卡片上）；并定为开发硬要求「多处共用同一个组件」。
- **日期**：2026-12-05

## D-310 底部避让改用 App 实测悬浮栏高度，不再写死（2026-12-05）
- 决定：iOS / 安卓原生壳实测「屏幕最底 → 最上面那条悬浮栏（播放坞 / 底栏）顶边」的距离（含安全区），作为 `chromeBottom` 推给网页，网页设 `--askbible-chrome-bottom`；网页统一令牌 `--ab-native-chrome-clear`（`kernel/src/tokens/native-shell-overrides.css`）= 实测值，旧版 App 退回「`--askbible-bottom-inset` 估算 + 2.5rem」。地图卡片（KandaoMapStage）、章节跳转弹层、伴读弹层、用户面板、译本选择底部避让都只用这一个值再加自己的小间距。本机手机外壳 `kernel/phone-frame.html` 同样实测传入。
- 为什么：JOSHUA「能够自动避开来算，不要写死，才不会出现这种问题」「如果合理就全部优化」。原来 App 只给「底栏 60 + 20」且不含安全区，网页各处再猜加减，底栏一改、换机型、手机外壳里就对不上（地图卡片当天反复被压 / 空太多）。

## D-320 全 App 一个播放坞：地图与读经共用，顶行显示「书卷 章 · 第 N 节」，地图多一行字幕（2026-12-05）
- 调整（2026-12-06，JOSHUA「经文的展示不要放一起，经文在地图的上端」）：播放坞各页面完全同一个样子，不再在地图里多一行字幕；字幕改为地图顶部独立浮层 `ScriptureMapCaption`（开关仍是坞设置里的「字幕」）。地图始终跟随播放坞里的当前章（播放 / 暂停都跟），回到地图重新对齐。
- 再调整（2026-12-06，JOSHUA「需要全站统一的一个」）：今日读经（计划播放页）不再自己画坞，改为通过 `lib/read/scripture-dock-override.ts` 把计划队列的 播放 / 上一 / 下一 / 目录 交给外壳那一个 `ReadScriptureAudioDockStrip`；灵修坞不变。实测计划页 → 章页 → 地图同一个坞节点、播放不中断。
- 原生同一逻辑（2026-12-06，JOSHUA「同一个逻辑的」）：安卓 / iOS 读经坞与计划坞合并为同一个调用点（计划页只换按钮动作）；安卓正在播经时首页 / 地图 / 探索也出坞，地图跟随「坞里真正载入的那一章」(`dockAudioPos`)，并向地图注入与网页同一条 `askbible:navigate` / `askbible:shell-player` 消息。SeeBible（圣经世界）`useShellPlayer` 不再要求有父页，App 顶层 WebView 也能收到，地图自带经文卡片 / 朗读让位给 AskBible 的坞。跨仓不共用组件文件（Preact vs React），以消息协议为单一来源。安卓 1.0.89；iOS 仅改代码，按 O-62 暂不提审。
- 决定：播放器只有壳层一个（`MusicShellPlayback`），播放坞 UI 只留 `ReadScripturePlaybackDock`（奶油色，对齐原生 PlaybackDock）。删掉旧的深色小条 `ScriptureAudioDockStrip`；读经页之外只要在播经就显示同一个坞。坞顶行 `ScriptureDockNowPlaying` 显示书卷章节和当前节，地图路由（/panorama、/journey）再多一行当前节经文字幕，点一下展开整节。
- JOSHUA 定的后续：方案 B（单行 + 上一章 / 暂停 / 下一章）；速度和重复收进共用目录抽屉顶部；调过非默认设置时标题旁亮小金点；字幕可在抽屉里关，默认开。
- 为什么：JOSHUA「地图页和读经页共用一个播放器……切换时不需要重新拉起」，加上准则 A+「多处共用同一个组件」。
- 未完成：地图页是沉浸式（`html[data-app-immersive]` 会把整个外壳底栏连同播放坞一起隐藏），由嵌入的圣经世界自己画经文卡片和朗读。要在地图上看到这个坞，得跨仓去改圣经世界，见 HANDOFF。
- **日期**：2026-12-05

## D-321 播放坞方案 B 落地：左键开目录抽屉，抽屉顶部倍速 / 重复 / 地图字幕（2026-12-05）
- 决定：JOSHUA 选 A 稿（三行紧凑）。网页读经坞（`ReadScriptureAudioDockStrip` → `ReadScripturePlaybackDock` 新参数 `onOpenCatalog` / `onPrev`）传输行改为「目录 | 上一章 · 播放 · 下一章」，坞上倍速、循环两格移走；左键打开共用目录 `ReadChapterCatalogQuickPicker`（新 `topSlot` 插槽），顶部放 `ScriptureDockSettingsPanel`：倍速分段（0.75/1.0/1.25/1.5/2）、重复分段（不重复/本章/本卷）、地图字幕开关（默认开，`hooks/useDockCaptionPref.ts`，localStorage）。任一项非默认时坞顶行亮小金点。地图等非章页在抽屉里选章就地播，不跳页。
- 为什么：D-320 定的方案 B，准则 A+ 只复用现有坞和目录组件。计划播放页（`ReadPlanPlayClient`）与灵修仍用旧布局，未传 `onOpenCatalog`。
- **日期**：2026-12-05

## D-322 播放设置与目录分开：坞右侧「调节」图标弹小浮卡，目录抽屉只放目录（2026-12-05，部分取代 D-321）
- 决定：JOSHUA「不想这个设置播放占用这么多章节选择的地方……极简，或者分开」，选 A。坞传输行「目录 | 上一章 · 播放 · 下一章 | 调节」；右键弹 `ScriptureDockSettingsPopover`（坞上方小卡片，三行：倍速 / 重复 / 地图字幕，点一行轮换值，非默认值金色，点别处或 Esc 关）。目录抽屉撤掉 D-321 加的顶部三行与 `topSlot`。小金点、字幕开关存储不变。
- 为什么：选章是高频动作，不能被设置挤占；设置就在播放的地方，用到时才出现（准则 H）。图标用现成 `tune`（没有 more-horiz 字形）。
- **日期**：2026-12-05
- 2026-12-05 追加（JOSHUA「换」）：计划播放页（`ReadPlanPlayClient`，目录选章：在队列里就跳到该项，否则直接播）和灵修坞（`ReadPlanDevotional-dock`，左键开灵修目录，上一篇 / 下一篇按天）也换成同一布局；调节键统一用 `ScriptureDockSettingsButton`。网页三处坞布局一致。
- 2026-12-05 再追加：原生同步方案 B。安卓 `PlaybackDock.kt` / iOS `PlaybackDock.swift` 新参数 `onOpenCatalog`：一行「目录 | 上一 · 播放 · 下一 | 调节」，调节弹系统小菜单（倍速 / 重复，点一行轮换；地图字幕原生暂无，地图在网页里）。章页 / 计划页左键开书卷章选择（计划页先切到读经 Tab），灵修左键开灵修目录；灵修没有语速 / 循环，调节键不显示。网页灵修坞前后键读屏标签改「前一天 / 后一天」。

## D-323 章页停在最顶时不做顶部渐隐（2026-12-05）
- 决定：滚动区顶部 56px 渐隐会把顶部「返回 / 书卷章 / 搜索 / 书签 / Aa」一排按钮淡掉（JOSHUA「这一排图标是不是不好被渐变挡住」）。`ReadChapterTopActions` 监听滚动，scrollTop<48 时给 `.read-bible-parchment-scroll` 加 `data-at-top`，CSS 把 `--read-parchment-edge-fade-top` 置 0；一滚动渐隐恢复（按钮随正文滚走）。
- 为什么：停在最顶时正文还没进渐隐带，渐隐只伤按钮。
- **日期**：2026-12-05

## D-324 发布前硬门禁：速度 / 首屏体积 / 版面溢出不过就不上传（2026-12-08）
- 决定：`npm run ship` 构建完、上传前在本机起同一套 Worker 跑 `scripts/release-gate.mjs`，四关（标准不许偷偷放宽、首屏 gzip 体积、390/1280 溢出、中档安卓 4G 体感速度），任一不过 exit 1 不上传。标准唯一真源 `docs/perf/budgets.json`。不过时 AI 默认自己修；要放宽必须 JOSHUA 同意并用 `--relax` 记下原话。线上本来就超的地图两项记为 `debt`（cap 只许变好），是否修 / 放宽见 O-65。细则 `docs/perf/README.md`「发布前门禁」。
- 为什么：JOSHUA「每次生成上传时考虑用户页的打开速度……超速我们就拦下，版面溢出我们就拦下……速度通不过，要不修改，要不就请求我放宽」。每晚体检只能事后发现，门禁在上传前拦。首跑即抓到线上首页 390 宽软件切换行两侧各伸出 7px（已修）。
- **日期**：2026-12-08

## D-325 发布门禁加「多端一致」与「查重」两关（2026-12-08，扩展 D-324）
- 决定：装开源查重工具 `jscpd`（开发依赖），`scripts/check-dupes.mjs` 以 2026-12-08 的 114 对重复为基线，只拦新增 / 变多；已有的四个三端对照检查并入 `release-gate.mjs`，`npm run ship` 构建前先跑这两关。顺手修好两项本来就红的：书卷目录对照还在读 D-286 已清空的旧文件（改读 `data/bible/scripture_canon_catalog.json` 真源），离线胶囊 `web-pack.json` 三端过期（已重新生成）。
- 为什么：JOSHUA「是不是要有检查多端的一致性，检查什么地方有没有另造轮子」→「装，做查重」。准则 A / A+ 以前只靠人记，现在上传前机器拦。
- **日期**：2026-12-08

## D-326 文档分类 + AI 省积分读取规范：docs 地图、归档拆分、搜索屏蔽、体积门禁（2026-12-08）

- **决定了什么**：① 新建 `docs/README.md` 作文档地图（读取顺序、一类事一个家、多 AI 五条硬规矩），`CLAUDE.md` 只做指路；② `DECISIONS.md` 只留 D-44~52 与 D-240 以后，其余和已作废原样挪进 `docs/archive/DECISIONS-ARCHIVE.md`；`OPEN-ITEMS.md` 标题注明已关闭 / 已作废的挪进 `docs/archive/OPEN-ITEMS-ARCHIVE.md`（逐行核对零丢失，257K→71K、115K→66K）；③ 新增 `.rgignore` 屏蔽构建产物、经文数据、媒体、归档，日常搜索 4382→1902 个文件；④ `check:boundaries` 加入口文档体积上限（棘轮，只准往下调）；⑤ `AA/` 凭据收进 `00/`，修复断掉的 iOS 上架密钥软链；根目录 `tmp-*` 挪出（素材去 `~/素材备份待移/01AskBible/`，其余去 TEMP）。
- **为什么**：JOSHUA「从 AI 省积分的角度……各放各的……多 AI 不会乱」。每个 AI 开工都要读入口文档，大文档每轮重读最费积分；搜索命中构建产物会把大段噪音带进上下文。
- **日期**：2026-12-08

## D-328 外链巡检结果不进库；设计样稿 PNG 转 WebP、原图进素材备份（2026-12-08）

- **决定了什么**（JOSHUA「你决定」，按 O-67 推荐）：① `~/bin/links-nightly.mjs` 不再往各项目写 `docs/links/<日期>.json`、不再自动提交，每站结果改存 `TEMP/nightly/links-sites/<站名>/<日期>.json`；本仓 `docs/links/` 移出版本库并加进 `.gitignore`。② `docs/design-concepts/` 11 张 PNG（28MB）转 1400px WebP（合计约 1MB，每张 ≤170KB）留库，原图挪 `~/素材备份待移/01AskBible/design-concepts-原图/`，文档引用同步改 `.webp`。
- **为什么**：夜间产物进库每天一个无意义提交、仓库越积越大，且违反 OWNERSHIP「夜间产物不进库」；图片必须压缩后才能进项目（准则 AM）。上一轮失效链接比对读的是 TEMP 里的 `links-flags.json`，不依赖项目里的文件。
- **日期**：2026-12-08

## D-330 空闲时预下载「看到」地图文件，第一次打开地图也秒开（2026-12-08）
- **决定了什么**：`kernel/src/kd-map-warm.ts` 在非地图页加载完 5 秒后、浏览器空闲时开一个隐藏 iframe 打开 `https://kd.askbible.me/warm`，由圣经世界逐个低优先级下载内嵌地图冷开要的文件（约 650KB），完成后 24 小时内不再跑；省流量 / 2G 不跑。O-69 的 A/B 不再需要选。
- **为什么**：JOSHUA「这一次直接就打开在上一次的地方，不就不需要这么久吗」。实测第二次打开地图真实地图 0.5–0.7 秒，只有第一次（没缓存）4G 下约 7 秒；提前在空闲时下好，第一次也走缓存。文件清单由圣经世界 D-352 维护，本站不写死文件名。
- **日期**：2026-12-08

## D-331 还查重旧账：按准则 A+ 合并已有重复，基线 114 对 / 2555 行 → 71 对 / 1007 行（2026-12-08，接 D-325）
- **决定了什么**：重复最多的几十处抽成共用件，行为不变（数据类改动都和 origin/main 跑快照逐字节对比过）。新增的共用件：`lib/home-prayer-pools/pool-writer-shared.ts`（两种祷告池生成）、`lib/resource-pack/manifest-server.ts`（音乐 / 自然 / 读经音频资源包接口）、`lib/http/studio-upload.ts`（后台上传写盘接口）、`lib/explore/article-scripture-ref-core.ts`（中英文章经文引用收集 + 链接化）、`lib/media/run-ffmpeg.ts`、`lib/read/read-chapter-back.ts`、`hooks/useSlideSheet.ts`（读经目录 / 跳章滑出面板）、`components/bible/ReadPlanDetailHeading.tsx`、`components/app-shell/FullPageNotice.tsx`（404 / 出错页）、`components/verse/IconTextScale.tsx`；安卓 `PlayPauseButton`、`fileSha256Hex`、`Modifier.bottomSheetCard`。话语之光经文、ESV / KJV 英文书名改引同一份数据（雅歌两处各保留原拼法）。查重扫描排除 iOS 打包产物 `app-pack.bundle`（构建复制件，不算重复）。
- **没合并的（留在基线里，仍然只准减不准增）**：安卓 / Swift 文件开头的 `import` 清单（jscpd 把整段 import 当重复，这不能合并）；地图 `KandaoMapStage.tsx`（另一个会话在改地图，避开）；`workers/askbible-sync`、iOS Swift、测试文件里的小段重复——下次碰到那个文件时顺手合并。没有用 `--allow` 登记任何一对：留在基线比登记豁免更安全，变多照样会被拦。
- **为什么**：D-325 上线查重门禁时以当天重复为基线，JOSHUA 要求把旧账还掉、基线往下压。
- **日期**：2026-12-08

## D-353 iPad 首页「境况」面板不做宽屏版，改手机尺寸浮动卡（2026-12-08）
- **决定**：iOS 原生首页「境况」调整面板，iPad（及 iPhone 横屏）不再铺满宽屏 / 固定占 64–90% 屏高，统一成宽 ≤420 的浮动圆角卡片，高度随内容（放得下不滚动）；专辑四个一排，标题改「境况」。iPhone 竖屏仍贴底通栏。
- **为什么**：JOSHUA「打开境况的这个页，比较大，没有优化……不需要宽屏的设置页」。
- **位置**：`apps/askbible-ios/AskBible/Home/HomeView.swift` `adjustmentPanel`；随下一版 iOS 发布生效。

## D-354 苹果端阅读防回归「五层刚性约束框架」（2026-12-09）
- **决定了什么**：① **WebKit 原生壳黄金阅读门禁**（`scripts/check-reading-webkit.mjs` 接入 `release-gate.mjs` 与 `deploy-direct.sh`）：每次发版用 Playwright WebKit 仿真 `iPhone 竖屏 / iPad 竖屏 / iPad 横屏` 原生壳态（`data-native-shell=1` + safe-area），硬拦截白屏、`pageerror`、顶栏/伴读栏压盖、不可点击遮挡及热更懒分包 404；② **iOS 启动看门狗自动熔断回滚**（`AppPackStore` + `AppPackWebView` + `pack.bootHealthy`）：新切沙盒热更包默认 `verified=false`，6s 未收到首帧心跳或 WebContent 连续崩溃立即拉黑 `bundleId` 并自动回滚至 `previous/` 或内置包；③ **iOS 状态机单测**（`apps/askbible-ios/Tests/AppPackStoreTests.swift`，`npm run test:ios:pack`）；④ **iOS 模拟器烟雾脚本**（`scripts/verify-ios-smoke.sh`，`npm run verify:ios:smoke`）；⑤ **R2 两阶段灰度通道**（`tools/upload-app-pack-r2.mjs --channel preview` / `--promote-preview` + `pack.setChannel`）；⑥ **铁律**：以后在苹果端发现的每一个阅读 Bug，修复后必须同步在 WebKit 门禁或 XCTest 中补一条永久回归断言。
- **为什么**：此前门禁只测桌面 Chrome 普通网页，且 iOS 轻壳缺少热更熔断与自动化验证，导致高频改版容易把白屏、压盖或热更异常带到苹果真机。
- **日期**：2026-12-09

## D-355 「终极不死壳」双轨物理隔离（冻结 v3 / 新壳 v4）与全壳固定检查流程（2026-12-09）
- **决定了什么**：
  1. **旧版壳永久止血（冻结 `v3/app-pack/`）**：R2（`tools/upload-app-pack-r2.mjs` 强制需 `--unlock-legacy-v3` 才可写）与边缘静态产出（`tools/build-edge-assets.mjs`）永久冻结并停止覆写 `v3/app-pack/`，确保已上架旧版 iPhone（≤ 1.1.16）停在当前稳定快照、绝不再因日常网页改版触发运行中原地删包白屏。
  2. **新版壳迁入独立 `v4/app-pack/`，做到「发一次不再重发，内容全部网页实时热更」**：
     - `pack-manifest.json` 新增 `shellProtocolVersion: 1`，双端原生壳仅加载 `<= supportedShellProtocolVersion` 的包，未来原生桥接不兼容升级时旧壳安全跳过。
     - 修复安卓 `AppPackStore.kt` / `MainActivity.kt` 中「下载完立刻原地切换并删旧目录」的同款致命缺陷：仅在冷启动或 `ON_STOP` 切后台时切换，且保留 `previousBundleId` 目录供在途懒分包兜底，并补齐与 iOS 对等的 `verified=false` + `pack.bootHealthy` 看门狗自动回滚与 `pack.setChannel`。
  3. **固定全壳防回归检查流程**：每次 `npm run ship` 在上传前自动执行 `check:contracts`（校验协议版本、v4 轨道、v3 冻结锁、双端 26 项契约）与升级版 `check:shell`（WebKit 原生壳 3 视口：首页 + 地图 `/panorama` iframe + 计划/读经/探索 15 路由 + 原生只读数据 CORS + v4/v3 隔离校验）。
  4. **底栏中性 1–7 槽位软配置（`data/shell-tabs.json` → `api-static/shell-tabs.json`，`schemaVersion: 2`）**：以有序 `slots[]`（最多 7 栏、默认启用 5 栏）替代硬编码业务语义，双端 0ms 读取并由每个槽位自行声明 `mode` / `dock` / `reselect` / `allowPureHide` / 名称 / 图标码位 / `iconSvgPath` 矢量路径 / 路由或外链，配合 `drawerLinks[]` 支持抽屉菜单入口免发版扩展；WebView 显式透传 `tabId` 并在 `next-navigation.tsx` 同源读取配置；补齐 iOS 后台切包、即时底栏重绘、切包重置看门狗、Web 真实 DOM 渲染确认与 `pack.bootFailed` 立即熔断、双端晋升黑名单/协议二次复核及 `r2.dev` 多域名热更容灾。
- **为什么**：JOSHUA「发一次苹果安卓版，就不需要再发第二次了，以后所有的更新都是网页端实时更新，不会因为内容改了而手机打不开」。
- **日期**：2026-12-09

## D-356 AskBible 信仰平台六域统一与三层目录规范落地（2026-12-09）

- **决定了什么**（规范真源 `docs/PLATFORM-DIRECTORY-SPEC.md`）：
  1. **总站与子域分离**：`https://askbible.me/` 切换为统一信仰平台门面 `workers/askbible-hub/`（`www` 301 → 根域），聚合展示五款圣经应用；原「寻到」App 迁至 `https://xd.askbible.me/`（`workers/askbible-edge`）。`askbible-hub` 通过 Service Binding 原地 `200` 保活老版已上架 App 机器接口（`/v3/app-pack/*`、`/v4/app-pack/*`、`/pack-manifest.json`、`/api/*`、`.md`），仅人类老网页做 `301` → `xd.askbible.me`。
  2. **五款应用三层 URL 契约**：`xd.askbible.me`、`td.askbible.me`、`cd.askbible.me`、`kd.askbible.me`、`sg.askbible.me`（兼容别名 `tovcore.com`）统一为 `/`（轻量单项目说明页 + `askbible.me` 回链）、`/web`（网页版 App，`manifest.webmanifest` `start_url` 同步指向 `/web`）、`/download`、`/privacy`；全站无系统彩色 Emoji（仅 SF 单色内联 SVG）、390px/1280px 零横向溢出、无外露版本号胶囊。
  3. **零破坏保活**：听到 `td.askbible.me` 带 `?l=`/`?b=`/`?embed=1`、短链及 `x-packstore: 1` 与 `/index.html`、`pack-manifest.json` 保持原讲道 App；看到 `kd.askbible.me` 带 `?book=`/`?embed=1` 及 `/index.html`、`pack-manifest.json` 保持 3D Atlas；诗歌同步挂载 `/web/` 与保留 `/app/`；R2 `askbible-media` 与 `pub-f30fb48025d841f09c37bb9b52df5354.r2.dev` 保持不动。
- **为什么**：JOSHUA 要求将 `askbible.me` 提升为统一信仰平台首页，并将旗下应用子域规范为「说明页 `/` + 网页版 App `/web`」的清晰结构。
- **验证与日期**：2026-12-09（6 域 curl 全项 200/301 + 单实例 Playwright Chrome 390px/1280px 22 项全部通过）。

## D-357 A1 终极纯轻壳落地：iOS/Android 原生 0 业务 UI，首页/底栏/设置/音乐/播放坞全归统一内核（2026-12-09）
- **决定了什么**：
  1. **原生层彻底瘦身为 0 业务 UI 底座**：重构 `apps/askbible-ios/AskBible/AskBibleApp.swift` 与 `apps/askbible-android/.../MainActivity.kt` 为全屏单容器 `AppPackWebView`（注入 `data-pure-web-shell="1"`、`--askbible-safe-top` / `--askbible-safe-bottom` 与防 SPA 路由拉回守卫），仅保留后台三路音频+环境音引擎、锁屏线控、离线 SQLite 分包路由、热更看门狗与系统原生登录弹窗。
  2. **网页内核全面接管原 6 块原生界面**：在 `kernel/src/tokens/native-shell-overrides.css`、`HomeShellFloatingRouteNav.tsx`（直读 `data/shell-tabs.json` 1–7 槽位与 `iconSvgPath` 矢量图标）、`ShellUserSheetContent.tsx`（新增 `sys.getReminder` / `sys.setReminder` 原生每日读经提醒与热更 `drawerLinks[]`）、`NatureHomeAmbientSlotAudio.tsx`（A1 下切走原生 `ambient` 音频流混播）与 `use-music-shell-sleep-and-hooks.ts`（同步原生睡眠定时）全链路接通。
  3. **向后兼容零破坏**：旧版已上架壳仍不带 `data-pure-web-shell="1"`，保留原有 CSS 隐藏规则；`check:reading-webkit` 新增 `pureWebShell` `/web` 与 `/explore` 回归断言。
- **为什么**：JOSHUA「除了底部栏，首页及设置之类有调整是否也会影响重发版？→ 选 A1（全交网页，发一次永久热更，仅新增系统级能力/安装包配置/商店年度硬要求才发原生版）」。
- **日期**：2026-12-09

## D-358 终极不朽纯轻壳 6 项深层解耦 + 彻底清零 Google 登录死代码（2026-12-09）
- **决定了什么**：
  1. **原生 0 登录页 + 只留邮箱登录**：在 iOS `AskBibleApp.swift` 与 Android `MainActivity.kt` 中彻底移除原生 `LoginView`/`RegisterView` 与 `LoginScreen`/`RegisterScreen` 弹窗，`openAskBibleSignIn` 在 `data-pure-web-shell="1"` 下直走唯一内核 `/login?next=...` 邮箱 OTP 流程（旧原生壳继续走 `auth.signIn` 零破坏）；新增 `auth.setSession` 桥接契约与防竞态队列 `flushPendingNativeSessionSync()`，内核完成登录后实时把 session 同步回原生 Keychain / `SharedPreferences` 供后台同步使用。同时彻底删除 Android 死文件 `core/.../MemberOAuth.kt` 与 `locales/*.json`、`tools/gen-site-copy.mjs` 中的 Google 登录遗留词条，并同步通过 `gen:site-copy`。
  2. **原生音乐动态读取热更曲库 + 放开新专辑 + URL 直播**：iOS / Android `MusicPlayer` 启动及热更切换时动态读取 `api-static/music-companion.json`（回退 `MusicCatalog.tracks`），`MusicAlbumRules.normalize` 保留兼容 4 组常见别名并原样透传任意新专辑名称；`MusicAudioSource` 允许除主站域名外的一切合法 `https://` 直链；新增 `playDirect(...)` 与 `audio.intent(stream: "music", payload: { url, title, artist, album, trackId })`，新歌与新专辑无需发原生版即可上线播放并接入锁屏线控。
  3. **环境音 / 整章朗读 / 金句全流 URL 透传**：`AmbientPlayer`、`ChapterAudioPlayer` 与 `HomeVerseController.playDirect(...)` 均支持网页直接透传 `url`（环境音同时透传 `title` / `gain` 并修复桥接默认 `"rain"` → `AmbientScenes.defaultSlotId`），原生旧槽位表与音源拼接规则退守向后兼容兜底。
  4. **通用深链安全透传**：双端新增 `askbible://open?route=/xxx` 与 `https://askbible.me/<path>` 安全路径透传（严格校验以 `/` 开头且非 `//` 防开放重定向），保留 `askbible://verse?key=...` 小组件直达。
  5. **防封动态域名全链透传**：iOS `AppPackWebView` 与 Android `AppPackWebView` 向 `window.__ASKBIBLE_INIT__` 注入原生探测后的 `siteBase` / `mediaBase` / `apiBase`，`kernel/src/shims/native-api-shim.ts` 与 `lib/endpoints/index.ts` 动态跟随生效，主域受限时无需发原生版即可热切换。
- **为什么**：JOSHUA 要求反审并堵死除商店政策/包配置/新系统底层能力外的一切逼迫重发原生版耦合点，且全线只保留邮箱登录。
- **日期**：2026-12-09

## D-359 终极不朽纯轻壳最后 6 项深层硬耦合补齐与闭环验证（2026-12-09）
- **决定了什么**：
  1. **停掉双端原生旧同步引擎（防双轨抢 revision）**：从 iOS `AskBibleApp.swift` 与 Android `MainActivity.kt` 的 `RootView` / `RootScreen` 中移除后台空转的 `MemberReadingSyncEngine` 挂载、15s 轮询及前后台同步触发，同步权 100% 归属静态内核 `MemberReadingSyncBridge`（保留底层文件仅防既有单测破坏）。
  2. **听经自动连播解耦 + 清零安卓 `SolidJoys` 灵修残留**：`audio.intent(scripture)` 透传 `translationId` 与可选 `queue[]`，双端 `ChapterAudioPlayer` 新增有序连播队列 `dequeueNext()`，无队列时亦跟当前 `activeAudioTranslation` 解析下一章；同步清理 Android `MainActivity.kt` 中 `audio.onFinished` 的 `SolidJoys` 灵修强播逻辑。
  3. **放开动态离线译本 SQLite 下载直读**：`pack.downloadTranslation` 支持内核直传 `id` + `downloadUrl`（校验 `[A-Za-z0-9._-]{1,64}` 与 `https://` 并走 `Endpoints.rebasedMedia` 原子落盘），双端 `/local-db/translations` 与 `LocalDBRouter` 直接扫描并打开本地已安装 `<id>.sqlite`，未来新增离线译本无需发版。
  4. **每日提醒文案与跳转路由热更化**：`sys.setReminder` 支持透传可选 `title`、`body` 与安全站内 `route`；iOS 新增 `UNUserNotificationCenterDelegate`（`OrientationGate.swift`）点击通知派发内部路由，Android 通过 `askbible://open?route=` 直达；`ShellUserSheetContent.tsx` 调用时同步下发当前语种文案与 `/read`。
  5. **解除主题与状态栏硬锁死**：移除 iOS `Info.plist` 的 `UIUserInterfaceStyle=Light`，双端 `ParchmentSchemeInjector` / `AppAppearance` 默认保持浅色（D-289 零视觉变化）但支持跟随 `shell.setTheme` 动态切换深/浅/跟随系统；`pureWebShell` 状态下不再强行覆写 HTML `dark` 类、`theme`、`lang` 与 `localStorage`。
  6. **安卓 30s 崩溃熔断回滚 + Universal Links / App Links**：Android `NativeMediaBridge.onRenderProcessGone` 补齐与 iOS 对等的 30 秒内连续崩 2 次强制拉黑当前热更包并回滚机制；配置 iOS `applinks:askbible.me` / `www.askbible.me`、Android `autoVerify="true"` 与边缘直出的 `/.well-known/apple-app-site-association`、`assetlinks.json`。
- **为什么**：JOSHUA 深度反审要求一次性堵死全部残余原生强耦合点，达到「发一次永久依靠网页热更」的终极工程标准。
- **日期**：2026-12-09

## D-360 首页以 iOS 为准：网页内核首页改成「音乐（当前专辑）· 朗读 · 境况」三触点（2026-12-09）
- **决定了什么**：网页首页（D-357 起 iOS / 安卓新壳也用它）对齐 iOS `HomeView`：单排三触点，间距 34、每列最小 72；音乐键文字显示当前专辑（如「安静」）+ 小箭头，点文字选专辑，点图标播放 / 暂停，长按也能选专辑；新增「境况」键打开原「调整」面板（面板标题同步改为「境况」）。删掉首页的「下一首 / 选音乐」快捷条（iOS 没有；切歌、选曲在音乐页照旧）。改在 `components/nature/NatureHomeAlbumStrip.tsx`、`NatureHomeBottomBand.tsx`、`nature-home-bottom-band.css`，图标 `IconSliders`。
- **补充（同日）**：「境况」面板改用共用羊皮卷面板 `.parchment-control-sheet`（选专辑小弹层同），去掉面板里的「音乐专辑」（与首页「安静」键选专辑重复），只留 环境音（共用开关 `components/ui/IosSettingsSwitch.tsx` + 纸面深色图标，开着才显示音量）· 画面 · 字号与定时。JOSHUA「不是同用一个组件，不自己单独造轮子吗」「不应该有音乐分类，重复了」。
- **补充 2**：三键外观也照 iOS `circleControl`：52 圆、未开黑 28% 底（不加边框，JOSHUA「不应该有边框」）、开着 LOGO 金底白色图标（JOSHUA「不能够黑线，还是白的就好」）；安静用音符图标（JOSHUA「安静这个图标放音乐图标」）、朗读用实心喇叭、境况用三横滑杆。取代同日 8ec025c2 对首页按钮的「去底框」（音乐页不动）。JOSHUA「苹果的 安静 朗读 境况 是有放底色的，图标也不一样」。
- **为什么**：JOSHUA「苹果的首页是 安静 朗读 境况，为什么网页版与安卓不一样，没有对齐，没有一个版本」。D-357 把首页交给网页内核后，网页首页没按 iOS 样子改过，安卓新壳因此跟着不一样。
- **日期**：2026-12-09

## D-361 发布门禁「地图每帧 p95」中档安卓档上限 20 → 34ms（2026-12-09）
- **决定了什么**：`docs/perf/budgets.json` 的 `speed.mid-android-4g.map.frame.p95` 从 20 放宽到 34（已记 relaxLog）；Mac 参考档仍是 20。
- **为什么**：这项取帧耗时第 95 百分位，在 4 倍降速下只会落在 16.7 / 33.3 两档，同一份代码时过时不过，连续拦下三次与地图无关的发布（本机对照：同一产物重测两次分别 33.3 / 16.8；线上同时测为 16.8）。JOSHUA 原话「这项上限放宽到 34ms」。真掉到 30 帧以下（>34ms）仍会拦。
- **日期**：2026-12-09

## D-362 「安静」撤下 12-07 新加的 63 首短曲，恢复原来的长曲（2026-12-09）
- **决定了什么**：`data/music-companion.json` 删掉 tags 为「安静」、12-07 新加的 63 首 Lyria 短曲（id `track-ly35…`，每首约 2 分钟），「安静」恢复为原来的 8 首长曲（20–28 分钟，另 5 首英文长曲 9 月起就是隐藏，未动）；双端原生曲库 `MusicCatalog.swift / .kt` 重新生成。「专注」8 首、「睡眠」25 首新曲保留（JOSHUA「专注和睡眠先保留」）。R2 上的音频文件未删。
- **为什么**：JOSHUA「原来的长时间安静音乐，恢复使用，现在的安静这上百首，是昨天加上去的，撤下」。
- **日期**：2026-12-09

## D-363 圣经目录十段分类各用一色；顶部三行并两行；卷简介默认开（2026-12-09）
- **决定了什么**：JOSHUA「不同的分类，色彩还是要明显不一样」（看了 A 色带 / B 卡片 / C 竖排括号三版样稿后）。十段各一色，色板新增 `--ab-c-canon-*`（律法红、历史土黄、智慧青、大先知绿、小先知蓝、福音紫、教会历史橙、保罗书信棕、普通书信玫红、启示文学靛），只给正典分段用；每段浅色底块（15%）+ 实心色块标题。单一来源 `lib/read/canon-section-theme.ts`，首页、章页跳转、宽屏目录同步。暗色用 `--ab-canon-*` 提亮一半。取代 D-286 里「正典十段统一橙色」这一条。同轮：圣经首页顶部「标题 / 搜索继续 / 目录全景」三行并两行（去掉大标题，切换并入顶栏），搜索继续行弱化（浅底无边框），卷简介默认打开、关掉后记住（`ab-catalog-summary`）。
- **为什么**：统一橙色后十段看起来一样，分不出类别；参照纸本圣经目录的彩色分区。顶部占了近 220px，目录被挤到屏幕三分之一以下。
- **补充（同日）**：JOSHUA「圣经目录，与中间页的今日同行……应该是非常一致的，对齐的」。三个主页（圣经、今日、探索）内容左右各 16，与底部媒体栏、主图标栏同宽（JOSHUA「是不是要同宽」），页标题统一在左 16、上 83，页内次要按钮统一浅底无边框（`umber-500/0.07`，如「换计划」、搜索行）。救赎全景同轮精简：去掉重复的接着阅读、说明句、书卷速查，六幕默认收起。
## D-364 本版 iOS / 安卓定为「最后一版壳」：热更清单签名、iOS 通配通用链接、远程推送预埋（2026-12-09）
- **决定了什么**：① 新壳只认 `v4/app-pack/pack-manifest.signed.json`（ECDSA P-256，内置 primary < backup < cold 三把公钥按代际作废、`builtAt` 防回滚且拒收未来时间，私钥在 `00/projects/01AskBible/pack-signing/`；出包自动签、上传前验签、没签不准传；回滚须用旧代码重新出包）；旧单文件 `ui.web-pack` 热更通道两端停用。② iOS 通用链接加 `applinks:*.askbible.me`（归属由各子域 AASA 决定）；**安卓不加通配**——安卓按根域验证，会抢走查到 / 听到 / 诗歌的链接，保持 askbible.me / www / xd。③ 远程推送预埋：iOS APNs、安卓 FCM（Firebase 项目 askbibleme，新建 me.askbible / me.askbible.native 两个应用，配置在 `00/projects/01AskBible/firebase/`）；桥接 `push.register` / `push.getToken` / `sys.notificationPermission` / `shell.capabilities`，事件 `push.token`；推送 data `route` 点开直达，`action: "pack.check"` 静默推送让壳立即拉新包。④ 网页 `platformBridge.call` 遇到老壳不支持的方法自动退回网页实现。
- **为什么**：JOSHUA「都按推荐加，做完再反审，多 AI 审查」；目标是这版之后不再发安装包（反审见 `docs/verification/2026-12-09-shell-final-audit.md`）。
- **日期**：2026-12-09

## D-366 版本号改成「第几次发布」V1001（2026-12-10）
- **决定了什么**：JOSHUA「不要 deb3dc8 这种号，而是 V1001 这种，第几次，就写编号」。`deploy-direct.sh` 每次发布读线上 `pack-manifest.json` 的 `releaseNo` +1（没有就从 1108 起：JOSHUA「就从1108开始」，取开工以来提交总数），注入 `ASKBIBLE_RELEASE_NO` → 内核常量 `__ASKBIBLE_RELEASE_NO__`（`lib/pwa/release-no.ts`）、清单 `releaseNo`、`app-build.json`。设置里只显示「网页版 · V1001」/「版本 1.0.102 · V1001」+ 更新时间，不再露内部包号。
- **为什么**：哈希号看不懂、不能比大小。内部 `bundleId`（日期-哈希）不改，原生防回滚仍靠它和 `builtAt`。两个线程同时发布可能撞号，可接受。

## D-367 U-9 视口门禁：CSS 不许新写 @media / vh / 裸 env()，存量登基线（2026-12-10）
- **决定了什么**：照圣经世界 D-373 的规则加 `scripts/check-viewport-css.mjs`（`npm run check:viewport`），扫 `app/ components/ kernel/src/ lib/` 的 CSS：宽高 `@media` → 写 `@container`；`vh/vw/dvh…` → 写 `cqh/cqw`（没有容器时等同 `svh`，以后套上框容器自动跟框走）；裸 `env(safe-area-inset-*)` → 用 `--askbible-safe-top|bottom` 令牌（令牌文件 `app/globals.css`、`kernel/src/tokens/*` 除外）。存量 222 处按文件登 `scripts/viewport-css-baseline.json`，只拦新增，改掉后 `--update` 只准往下收。接进提交前钩子、`npm run check`、发布门禁（`release-gate --only viewport`）。整站改造见 O-74。
- **为什么**：JOSHUA 12-09～10 多次问「网页版与安卓为什么不一样，不是同一份吗」；根因是 `@media`/`vh`/安全区按电脑窗口算（D-373 查明）。存量太多，一次改全站风险大，先止血。
- **日期**：2026-12-10（规范 U-9，每日复盘 12-10 第 5 节，JOSHUA「修」）

## D-368 T-9 首页场景动效逐帧核对进发布门禁；决定号查重进提交前钩子（2026-12-10）
- **决定了什么**：`scripts/check-scene-motion.mjs`（`npm run check:motion`）用 esbuild 打包 `lib/scene-fx` 引擎、无头 Chrome 按原图比例渲染 9 个场景，2.5 秒抓 6 帧和第一帧比亮度，按预设声明的每个区域（流云 / 水波 / 热气 / 雨丝 / 雾）算运动覆盖率，低于下限（流云 5%、水 12%、热气 15%、雨 5%、雾 20%，约为首测最小值的一半）就拦。进发布门禁（`deploy-direct.sh` 构建前 `--only parity,dupes,viewport,motion`）。首测全过：最弱是云海流云 11.8%、雨夜雨丝 11%；故意把云海流云停掉降到 0.56% 被拦下。另把 Cabinet-X 的共用决定号查重 `~/bin/check-decision-ids.mjs` 接进 `pre-commit-fast.mjs`。
- **为什么**：JOSHUA 12-10 连续 5 次指出「没看到云会动」「没看到咖啡杯有烟气」并说「要检查的」；规范 T-9 要求动效用程序证明在动。决定号 12-10 又撞（D-365→D-366）。下限只准收紧，放宽须 JOSHUA 同意。
- **日期**：2026-12-10

## D-374 U-9 存量 222 处整站改完：根容器 `app` + cq 单位 + 安全区令牌，基线清零（2026-12-10，关 O-74）
- **决定了什么**：照圣经世界 D-373：`app/globals.css` 给 `html` 设 `container: app / size`；39 个 CSS 文件里宽高 `@media` 全改 `@container app (...)`，`vh/vw/vmin/dvh…` 全改 `cqh/cqw/cqmin`，裸 `env(safe-area-inset-*)` 全改令牌 `--askbible-safe-top|bottom|left|right`（`globals.css` 新增 bottom / left / right 三个令牌，bottom = max(env, 壳注入值)）。旧 WebView（Chromium < 105、Safari < 16）由新脚本 `scripts/postcss-viewport-fallback.mjs`（挂 `kernel/postcss.config.mjs`）构建时自动补 `@supports not (container-type: size)` 的 `@media` / vh 副本，源码只写一份。`scripts/viewport-css-baseline.json` 清到 0，一处不留（`prefers-reduced-motion` 这类非宽高 `@media` 不在门禁范围，照留）。
- **为什么**：JOSHUA O-74「都按推荐做」。根容器在真机 = 屏幕，在电脑手机框（iframe）里 = 框，同一套规则。实测（构建产物，无头 Chrome）：9 个路由 390 / 1280 宽页面零横向溢出；1280 窗口里 390×844 手机框与直接 390 视口的底栏 / 壳 / main / 标题位置逐一相同。注意：`@container` 里的规则选不到容器自身（html / :root），要设变量得写到 `html[...] body`。
- **日期**：2026-12-10（Tailwind `sm:/md:` 断点与 TSX 行内 vh 不在本次范围，见 O-76）

## D-376 askbible.me 总站改「居中画廊」（2026-12-11）
- 决定：总站首屏 = 标题 + 五个应用图标切换 + 居中手机框（实时网页版）+ 名字一句话 + 下载按钮（网页版 / iPhone / Android，访客设备排第一）；通行证缩成一串图标加一句话。
- 为什么：JOSHUA 要像旧版一样用手机框看到真实画面；A（左右分栏）/B（居中画廊）两版样稿中选了 B，手机框最醒目；原页缺下载入口、描述过长。
- 日期：2026-12-11

### D-377 兄弟 App 热更包防 Cloudflare 改写 + 老用户升级门禁（2026-12-12，照听到 D-315/D-317/D-318）

- **决定了什么**：① 网页 SW（`kernel/public/sw.js`）对 `/api-static/`、`/data/` 及其他非哈希的 `.json/.webmanifest/.html/.js` 改为网络优先（离线才用缓存）；原来 `/api-static/` 是「先给旧缓存、后台取新」，`/endpoints.json` 等是缓存优先永不更新。② 新增 `npm run check:upgrade`（`scripts/check-sw-upgrade.mjs`，只用 SW 源文件在 Chromium 里模拟老用户：缓存旧版 → 服务器换新版 → 重开第 1 次必须拿到新内容），`deploy-direct.sh` 构建前跑。③ 新增 `npm run check:pack`（`scripts/check-pack-live.mjs`，用安卓 HttpURLConnection 真实请求头 `Accept: text/html, …`、Dalvik UA 逐文件核对 media / askbible / xd 三个域名的 v4 热更包 sha），`deploy-direct.sh` 部署后跑（stable 通道，要求 bundleId = 本次）。两个脚本是通用版，查到 / 唱到 / 看到同一份。
- **为什么**：听到 12-12 真机查实 Cloudflare 网页分析（RUM）对 `Accept: text/html` 的请求往 HTML 末尾插统计脚本、邮箱混淆改写 mailto，安卓壳 sha 不符整包拒收；curl 默认请求头测不出。核查寻到：v4 新轨三个域名 176 个文件全部一致（包文件走 `application/octet-stream`，不被改写）；但根目录 `/pack-manifest.json`（旧网页用）里的 `index.html` 在 xd 被插脚本、在 askbible.me 根已是总站页——新旧原生壳都不读这条，暂不处理。旧 SW 门禁对改前版本报 4 处卡旧、改后全过。
- **补充（同日，发布后门禁当场查出）**：`media.askbible.me` 的 R2 对象没有 Cache-Control，Cloudflare 边缘把 `v4/app-pack/sw.js` 按默认规则缓存成旧版（4922/5876 字节），新包上线后 media 上这一个文件 sha 不符；安卓壳会换 askbible.me 重下，所以不致拒收，但属隐患。`tools/upload-app-pack-r2.mjs` 改为上传时写缓存头：清单 `no-store`，带哈希的 `assets/*` 长期 `immutable`，其余 `max-age=0, must-revalidate`，全部 `no-transform`。令牌无清缓存权限，这次的旧缓存等边缘过期自愈（O-78 一并请 JOSHUA 加「Cache Purge」权限）。
- **日期**：2026-12-12
