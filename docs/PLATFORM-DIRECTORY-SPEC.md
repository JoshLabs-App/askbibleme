# AskBible 信仰平台域名与目录统一规范

> **生效日期**：2026-12-09  
> **适用范围**：AskBible 信仰平台及旗下五款圣经应用（寻到 `xd` · 听到 `td` · 查到 `cd` · 看到 `kd` · 诗歌 `sg` / `tovcore.com`）

---

## 一、域名与角色版图

| 角色 | 主域名 | 别名 / 兼容域 | 托管 / Worker | 职责说明 |
|---|---|---|---|---|
| **信仰平台总站** | `https://askbible.me/` | `www.askbible.me`（301 → 根域） | Worker `askbible-hub` | 统一平台门面、五款产品介绍与分流入口；Service Binding 零延迟保活老版 App 机器接口；人类旧页面 301 → `xd.askbible.me` |
| **寻到（AskBible）** | `https://xd.askbible.me/` | — | Worker `askbible-web` | 安静读经 · 正典 66 卷、朗读、读经计划、人物馆、救赎全景 |
| **听到（Tingdao）** | `https://td.askbible.me/` | `class.joshlabs.app`（旧域兼容） | Pages `my-class` | 中文主日讲道与查经讲道集 |
| **查到（ChaDao）** | `https://cd.askbible.me/` | — | Pages `chadao` | 小组归纳法查经工具与公开查经讲义 |
| **看到（SeeBible）** | `https://kd.askbible.me/` | — | Worker `kandao-web` | 真实 3D 圣地高程、历史路线与时代实景 |
| **诗歌（TovCore）** | `https://sg.askbible.me/` | `https://tovcore.com/` | Pages `tovcore` | 基督教歌评、神学评分与电台 |
| **统一通行证** | `https://sync.askbible.me/` | `askbible-sync.joshlabs.app`（旧域兼容） | Worker `askbible-sync` + D1 | `.askbible.me` 根域共享 Cookie、60s 单次票据与进度同步 |
| **媒体与离线包** | `media.askbible.me` 等 | `pub-f30fb48025d841f09c37bb9b52df5354.r2.dev`（**永久保活**） | R2 (`askbible-media` / `td-media` / `chadao-media` / `tovcore-media`) | 大体积音视频、SQLite 扩展包、APK 与桌面安装包 |

---

## 二、单项目 URL 目录统一契约

每款应用子域（`xd` / `td` / `cd` / `kd` / `sg`）对外暴露完全一致的一级路径规范：

| 路径 | 职责 | 规范要求 |
|---|---|---|
| `/` | **单项目说明页** | 纯轻量静态页：单项目核心介绍、截图/预览、**主按钮「网页版直接使用 → `/web`」**、iOS / Android 下载入口；页脚回链 `https://askbible.me/` 与 `/privacy`；零 Emoji（仅 SF 单色内联 SVG）、390px/1280px 零横向溢出、不外露版本号胶囊 |
| `/web` 与 `/web/*` | **网页版 App** | 手机 App 同款交互体验。PWA `manifest.webmanifest` 统一配置 `start_url: "/web"`、`scope: "/web/"` |
| `/download` | **统一下载页** | iOS App Store / Google Play / 官网 APK 下载页（兼容保留各项目原有别名，如寻到 `/app`、听到 `/about.html`、查到 `/download.html`、诗歌 `/install`） |
| `/privacy` | **隐私政策页** | 200 直出，保障 App Store / Google Play 审核链接长期有效 |
| `/s/*` 等（可选） | **公开分享与 SEO 落地页** | 专供微信 / WhatsApp 抓 OG 封面图与搜索引擎收录，如查到 `/study/`、`/bible/`、`/cuv/`、`/method/`、`/s/*`；听到 `/12`、`/12/3`、`/s5`、`?l=`、`?b=` |

---

## 三、单产品标准工程目录

各个项目独立建仓、独立部署，但内部目录结构保持四分同构：

```text
<单产品仓库>/
├── site/          # 单项目说明页、下载页、隐私政策等官网静态资源（不打进原生离线包）
├── kernel/        # 五端同源纯静态 App 内核（服务网页 /web/* 及 iOS/Android 内置包）
├── worker/        # 边缘路由层：/ → 说明页，/web/* → kernel，兼容旧 App 与历史分享短链
├── apps/          # iOS + Android 10% 原生轻壳（只内置 kernel，不内置 site）
└── dist-edge/     # 最终部署产物形态（/ 静态说明页 + /web/ 网页版 App + /download + /privacy）
```

---

## 四、老版已上架 App 与历史入口保活红线

1. **老版「寻到」App 写死的 `askbible.me` 机器接口（必须原地 200，严禁 301）**：
   - `/v3/app-pack/*`（永久冻结保护）、`/v4/app-pack/*`、`/v2/*`、`/pack-manifest.json`、`/app-build.json`
   - `/api/*`（含 `/api/sync/*`、`/api/auth/*`、`/api/home/*`、`/api/mobile/*`、`/api/oembed`、`/api/health`）、`/mcp`、`/.well-known/*`
   - `/scripture/*`、`/xrefs/*`、`/data/*`、`/api-static/*`、`/read/companion/*`、`/read/info-edition/*`、`/read/open-usfm-*`、`/verse-timings/*`
   - `/assets/*`、`/icons/*`、`/fonts/*`、`/sw.js`、`/opfs-sqlite-worker.js`、`/manifest.webmanifest`、`/_snap/*`、`/llms-full.txt`
   - `/read/{BOOK}/{CH}.md` 与 `Accept: text/markdown` 协商请求
   - **实现方式**：`askbible-hub` 通过 Cloudflare Service Binding（`ASKBIBLE_WEB` / `ASKBIBLE_SYNC`）零延迟原地透传；仅人类浏览器访问的旧网页路由（`/web`、`/read/...`、`/explore/...` 等）做 `301` 跳转到 `https://xd.askbible.me/...`。
2. **「听到」原生 `PackStore` 与历史分享短链保活**：
   - `https://td.askbible.me/index.html`、`https://td.askbible.me/app-shell.html`、`https://td.askbible.me/pack-manifest.json` 必须永远返回真实讲道 App 字节与清单（供 `PackStore` SHA-256 校验），严禁被说明页覆盖。
   - 浏览器访问 `/` 且无 `?l=` / `?b=` / `?embed=1` / `?format=md` 时出单项目说明页；带参数及 `/12`、`/12/3`、`/s5` 等短链照常注入单课 OG 卡片并直达 `/web` 对应讲道。
3. **「看到」原生 `PackStore` 与内嵌地图保活**：
   - `https://kd.askbible.me/index.html`、`https://kd.askbible.me/pack-manifest.json` 保持真实 3D Atlas 原样输出。
   - `https://kd.askbible.me/?book=...&embed=1` 等带嵌入/地图参数的请求保持直出 3D Atlas（保障寻到全端地图页无缝衔接）；仅纯浏览器无参数访问 `/` 时出说明页。
4. **「查到」与「诗歌」保活**：
   - 查到保留 `/pack/*`、`version.json`、`/download`、`/study/*`、`/bible/*`、`/cuv/*`、`/method/*`、`/s/*`；诗歌保留 `tovcore.com` 原有全部路由及 `/app/`，同步挂载 `/web/` 与 `/download`。
5. **R2 旧公开地址永久保活**：
   - `askbible-media` 桶与 `https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev` 严禁改名或关闭公开读。
