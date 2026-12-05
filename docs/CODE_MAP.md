# AskBible.me 全局代码导航地图（自动生成）

> 由 `scripts/gen-code-map.mjs` 自动扫描源码生成（运行 `npm run map` 秒级刷新；每次 `git commit` 自动对齐）。
> **AI 使用铁律**：先查本表定位文件与精确行号，按 `start_line..end_line` 精准读取 40–100 行，严禁盲目全仓搜索或整读千行大文件。拆巨石契约见 `docs/ARCHITECTURE.md`。

---

## 1. 核心业务域直达路由表（改什么功能直接去哪）

| 业务域 | 前端视图与状态（`app/*` / `components/*` / `hooks/*`） | 数据逻辑与后端（`lib/*` / `workers/*` / `tools/*`） | 验证命令 / 单测 |
| :--- | :--- | :--- | :--- |
| **三路音频与壳层播放（音乐 · 读经 · 金句）** | 壳层播放核：`components/music/music-shell-playback-types.ts`(165L) · `components/music/MusicShellPlaybackContext.tsx`(523L) · `components/music/use-music-shell-audio-events.ts`(162L) · `components/music/use-music-shell-media-session.ts`(216L) · `components/music/use-music-shell-persistence.ts`(354L) · `components/music/use-music-shell-scripture-and-ended.ts`(684L) · `components/music/use-music-shell-sleep-and-hooks.ts`(131L)<br>全屏音乐页：`components/music/music-home-album-theme.ts`(28L) · `components/music/MusicAlbumGlyph.tsx`(35L) · `components/music/MusicHomeBackdropScene.tsx`(279L) · `components/music/MusicHomeClient.tsx`(946L) · `components/music/MusicHomeIcons.tsx`(92L) · `components/music/MusicHomeProgressBar.tsx`(81L) · `components/music/MusicHomeQueue.tsx`(229L) · `components/music/MusicHomeVisuals.tsx`(567L) | 默认「安静」曲池：`lib/music-companion/*`<br>专辑推进：`lib/music/album-playback.ts` · `lib/music/shell-music-advance.ts`<br>媒体锁屏桥：`lib/music/shell-media-session-web.ts` | `npm test`<br>`npm run check:chapter-audio` |
| **圣经阅读 · 双语对照 · 译本与搜经** | 章页阅读：`app/(app-shell)/read/[bookId]/[chapter]/page.tsx`<br>经文渲染：`components/bible/ReadChapterVersesClient.tsx`<br>目录大纲：`components/bible/BibleCatalogReadOutline.tsx` | 译本选择：`lib/bible/pick-translation-for-locale.ts`<br>章节音频：`lib/bible/read-chapter-audio.ts`<br>静态分包：`scripts/build-static-scripture.ts` | `npm run check:scripture-data`<br>`npm run check:book-catalog` |
| **读经计划 · 今日跟读 · 灵修（Solid Joys）** | 计划总览：`app/(app-shell)/read/plans/page.tsx`<br>跟读播放：`components/bible/ReadPlanPlayClient.tsx`<br>灵修视图：`components/bible/ReadPlanDevotional.tsx` | 计划队列：`lib/read/reading-plan-chapter-queue.ts`<br>灵修交接：`lib/devotional/solid-joys.ts`<br>跟读时间轴：`tools/build-verse-timings-db.mjs` | `npm run check:reading-plan`<br>`npm run check:verse-timings` |
| **自然首页 · 金句轮播 · 羊皮卷五栏壳层（D-45）** | 首页/自然页：`components/nature/NatureVideoExperience.tsx`<br>金句轮播：`components/home/HomeVerseRotator.tsx` | 场景生成：`tools/gen-nature-scenes.mjs`<br>金句池：`lib/daily-verse/*` · `lib/golden-verses/*` | `npm run check:endpoints` |
| **探索 · 人物馆 · 历史信经 · 去游戏化藏书票** | 探索入口：`app/(app-shell)/explore/page.tsx`<br>人物馆：`app/(app-shell)/explore/figures/page.tsx`<br>藏书票：`app/(app-shell)/explore/achievements/page.tsx` | 人物数据：`lib/figures/*` · `lib/legacy-figure-preview.ts`<br>信经链接：`lib/explore/historical-creeds-scripture-links.mjs`<br>藏书票生成：`tools/gen-medals.mjs` | `npm run check:medals`<br>`npm run check:explore-articles` |
| **账号认证（只留邮箱：确认链接 + 6 位码，D-51）& 读经云同步（D-44）** | 登录页：`app/(narrow-auth)/login/page.tsx`<br>用户态：`components/auth/AskbibleUserProvider.tsx`<br>Web 代理：`app/api/sync/[...path]/route.ts` | 同步 Worker：`workers/askbible-sync/src/index.js`<br>邮件确认登录：`workers/askbible-sync/src/email-link-login.js`<br>单点合并：`workers/askbible-sync/src/merge.js`<br>Web 本地同步：`lib/member-reading-sync/*` | `lib/askbible-web-auth-client.test.ts` |
| **唯一纯静态内核 & 边缘薄 SEO（D-50）** | 静态内核：`kernel/src/App.tsx` · `kernel/src/routes/*` · `kernel/src/shims/*`<br>单色图标：`components/shell/sf-vector-glyphs.tsx` | 边缘托管：`workers/askbible-edge/src/index.js`<br>静态载荷：`scripts/gen-kernel-static-api.ts`<br>热更清单：`tools/build-app-pack.mjs` · `tools/check-contracts.mjs` | `npm run check:contracts`<br>`npm run test:edge` |
| **双端极薄原生壳 & 离线包热更（D-44 / D-46）** | Android：`apps/askbible-android/app/src/main/java/me/askbible/native_/MainActivity.kt`<br>iOS：`apps/askbible-ios/AskBible/AskBibleApp.swift` | 离线包构建：`tools/build-web-pack.mjs`<br>多域名选线：`tools/endpoints-sync.mjs`（`data/endpoints.json`）<br>CF 直发：`scripts/deploy-direct.sh` | `npm run check:native`<br>`npm run check:web-pack` |

- **`components/*` 模块分布**：`components/about/`(2) · `components/achievements/`(6) · `components/app-shell/`(9) · `components/auth/`(3) · `components/bible/`(55) · `components/calm/`(1) · `components/content-correction/`(1) · `components/explore/`(26) · `components/feedback/`(1) · `components/figures/`(0) · `components/home/`(12) · `components/i18n/`(1) · `components/install/`(3) · `components/legacy/`(3) · `components/media/`(1) · `components/member/`(2) · `components/music/`(15) · `components/nature/`(14) · `components/onboarding/`(1) · `components/panorama/`(3) · `components/pwa/`(1) · `components/relax/`(1) · `components/scripture/`(2) · `components/shell/`(16) · `components/site/`(5) · `components/tv/`(0) · `components/tvscreen/`(2) · `components/ui/`(2) · `components/verse/`(7)
- **`lib/*` 模块分布**：`lib/__tests__/`(1) · `lib/achievements/`(4) · `lib/admin/`(6) · `lib/ai/`(11) · `lib/auth/`(7) · `lib/bible/`(150) · `lib/content-corrections/`(2) · `lib/daily-verse/`(2) · `lib/devotional/`(2) · `lib/dom/`(4) · `lib/endpoints/`(3) · `lib/explore/`(91) · `lib/feedback/`(1) · `lib/figures/`(3) · `lib/generated/`(0) · `lib/golden-verses/`(2) · `lib/home/`(13) · `lib/home-listening/`(3) · `lib/home-prayer-pools/`(16) · `lib/http/`(1) · `lib/i18n/`(9) · `lib/media/`(3) · `lib/member-reading-sync/`(17) · `lib/music/`(13) · `lib/music-companion/`(10) · `lib/nature/`(23) · `lib/onboarding/`(2) · `lib/prayer/`(1) · `lib/pwa/`(5) · `lib/read/`(83) · `lib/relax/`(3) · `lib/scripture/`(7) · `lib/shell/`(14) · `lib/ui/`(2) · `lib/verse/`(3)

---

## 2. >800 行源码文件精确行号目录（严禁整读，按 `L<N>` 直达）

### `apps/askbible-android/app/src/main/java/me/askbible/native_/MainActivity.kt`（共 1413 行）
- `L137` — `object VerseDeepLinkBus`
- `L139` — `fun deliver`
- `L147` — `class MainActivity`
- `L148` — `fun onCreate`
- `L171` — `fun onStart`
- `L180` — `fun onNewIntent`
- `L187` — `fun hostActivity`
- `L208` — `fun RootScreen`
- `L440` — `fun loadChapterAudioNow`
- `L477` — `fun openPlanChapter`
- `L487` — `fun listenPlanChapter`
- `L796` — `fun markPlanListened`
- `L802` — `fun planPlay`
- `L813` — `fun planRead`
- `L824` — `fun planTogglePlay`
- `L829` — `fun planNext`
- `L832` — `fun planPrev`
- `L1410` — `fun copyText`

### `apps/askbible-android/app/src/main/java/me/askbible/native_/ui/NativeMediaBridge.kt`（共 1346 行）
- `L76` — `class NativeMediaBridge`
- `L199` — `fun configureWebView`
- `L306` — `fun loadInlinePack`
- `L334` — `fun loadLocalPack`
- `L343` — `fun beginWatchdogIfHotPack`
- `L367` — `fun cancelWatchdog`
- `L372` — `fun release`
- `L381` — `fun emit`
- `L390` — `fun emitKeyboardHeight`
- `L406` — `fun emitAudioState`
- `L412` — `fun emitTabSelected`
- `L418` — `fun emitBackPressed`
- `L422` — `fun emitPackReadyToSwap`
- `L429` — `fun callBridge`
- `L630` — `fun resolveBridgeOk`
- `L641` — `fun resolveBridgeErr`
- `L654` — `fun postMessage`
- `L694` — `fun markBootHealthy`
- `L702` — `fun handleAudioIntent`
- `L776` — `fun buildAudioStateJson`
- `L825` — `fun triggerHaptic`
- `L858` — `fun readSessionJson`
- `L881` — `fun userToJson`
- `L890` — `fun shareImageOrText`

### `components/bible/ReadChapterVersesClient.tsx`（共 1188 行）
- `L55` — `function useVerseLongPress`
- `L124` — `export function ReadChapterVersesClient`
- `L405` — `scrollVerseIntoReadableCenter` (callback/handler)
- `L467` — `runToggleBookmarkFromMenu` (callback/handler)
- `L508` — `runInstantPickColor` (callback/handler)
- `L526` — `openShareCardFromMenu` (callback/handler)
- `L568` — `cancelVerseSelectionMode` (callback/handler)
- `L573` — `toggleSelectedVerse` (callback/handler)
- `L579` — `copySelectedVerses` (callback/handler)
- `L931` — `function ReadChapterInlineVerseChunk`
- `L1058` — `function ReadChapterVerseParagraph`
- `L1185` — `function verseHasSearchKeyword`

### `components/nature/NatureVideoExperience.tsx`（共 1188 行）
- `L71` — `const NATURE_SCENE_DWELL_MS`
- `L74` — `const NATURE_VERSE_FIT_COMPRESS_MIN`
- `L86` — `const NATURE_VIDEO_STAGE_FRAME`
- `L90` — `const NATURE_BG_COVER_MEDIA`
- `L94` — `const INTRO_REVEAL_MIN_DELAY_MS`
- `L97` — `function isNatureVideoFullyLoaded`
- `L111` — `const SLOW_INTRO_HINT_DELAY_MS`
- `L113` — `const PLAYBACK_WAIT_HINT_DELAY_MS`
- `L116` — `const HOME_CHROME_AUTO_HIDE_MS`
- `L121` — `export function NatureVideoExperience`
- `L282` — `selectScene` (callback/handler)
- `L305` — `onToggleAmbientSlot` (callback/handler)
- `L447` — `clearPlaybackWaitHint` (callback/handler)
- `L455` — `schedulePlaybackWaitHint` (callback/handler)
- `L463` — `commitIntroReveal` (callback/handler)
- `L478` — `maybeRevealIntroFromBuffer` (callback/handler)
- `L499` — `onTimeUpdatePollIntroReveal` (callback/handler)
- `L827` — `onNatureVideoBlankClick` (callback/handler)
- `L854` — `onNatureHomePrefsChanged` (callback/handler)
- `L859` — `onToggleLiveVideo` (callback/handler)

### `lib/explore/years-days-eternity-content.ts`（共 1131 行）
- `L3` — `const YEARS_DAYS_ETERNITY_ZH`

### `workers/askbible-sync/src/index.js`（共 1121 行）
- `L24` — `const OTP_TTL_MS`
- `L25` — `const OTP_COOLDOWN_MS`
- `L26` — `const MAX_OTP_ATTEMPTS`
- `L27` — `const SESSION_TTL_MS`
- `L28` — `const DISPLAY_NAME_MAX_LEN`
- `L35` — `const CHADAO_SYNC_MAX_BYTES`
- `L36` — `function ensureChadaoSyncTable`
- `L49` — `function ensureMcpProposalsTable`
- `L72` — `function json`
- `L82` — `function sha256Hex`
- `L88` — `function randomHex`
- `L94` — `function generateOtpCode`
- `L100` — `function normalizeEmail`
- `L104` — `function isValidEmail`
- `L108` — `function getReviewerDemoConfig`
- `L115` — `function normalizeDisplayName`
- `L119` — `function isValidDisplayName`
- `L125` — `function formatUser`
- `L136` — `function ensureUserAndCreateSession`
- `L201` — `const APP_BRANDS`
- `L209` — `function appBrand`
- `L214` — `function sendOtpEmail`
- `L281` — `function verifyRawToken`
- `L316` — `function authenticate`

### `components/bible/ReadChapterCompanionModules.tsx`（共 1053 行）
- `L29` — `function SfPlusIcon`
- `L37` — `function SfCheckIcon`
- `L45` — `function SfPlayIcon`
- `L53` — `function SfPauseIcon`
- `L62` — `function SfDocIcon`
- `L71` — `function SfSkipIcon`
- `L92` — `const SERMON_RATES`
- `L94` — `const CHADAO_PREVIEW`
- `L95` — `const SERMON_PREVIEW`
- `L98` — `function SermonPlaybackBar`
- `L198` — `function SfArrowUpRightIcon`
- `L206` — `function SfExpandIcon`
- `L214` — `function SfChevronLeftIcon`
- `L222` — `function SfChevronVerticalIcon`
- `L230` — `const TINGDAO_ANDROID_INSTALL_URL`
- `L231` — `const CHADAO_DOWNLOAD_URL`
- `L233` — `function isAndroidUa`
- `L237` — `function isIosUa`
- `L242` — `function buildTingdaoAppOrDownloadHref`
- `L252` — `function buildChadaoAppOrDownloadHref`
- `L281` — `function AppIdentityHead`
- `L297` — `function formatClock`
- `L305` — `export function ReadChapterCompanionModules`
- `L325` — `skipSermon` (callback/handler)

### `apps/askbible-ios/AskBible/AskBibleApp.swift`（共 1031 行）
- `L4` — `struct AskBibleApp`
- `L17` — `struct RootView`
- `L69` — `func openSupportMail`
- `L74` — `func applyLocaleChoice`
- `L186` — `func loadChapterAudioNow`
- `L235` — `func skipToPrevChapter`
- `L262` — `func skipToNextChapter`
- `L303` — `func setSleepTimerAll`
- `L314` — `func toggleBookmark`
- `L322` — `func copyVerse`
- `L328` — `func chapterHighlights`
- `L337` — `func shareVerse`
- `L346` — `func openVerseByKey`
- `L365` — `func showToast`
- `L376` — `func openToday`
- `L381` — `func openPlanChapter`
- `L391` — `func listenPlanChapter`
- `L436` — `func markPlanListened`
- `L443` — `func planPlay`
- `L455` — `func planRead`
- `L467` — `func planTogglePlay`
- `L473` — `func planPrev`
- `L478` — `func planNext`
- `L483` — `func startPlanFlow`

### `components/music/MusicHomeClient.tsx`（共 946 行）
- `L60` — `const DEFAULT_ALBUM`
- `L61` — `const MUSIC_UI_AUTO_HIDE_MS`
- `L65` — `function pickScene`
- `L75` — `function formatNowClock`
- `L83` — `function formatTime`
- `L90` — `function initialSceneIndex`
- `L101` — `function computeRandomTrackPoolIdx`
- `L107` — `function urlsEqual`
- `L119` — `function MusicHomeTrackFromQuery`
- `L142` — `function countTracksWithSrc`
- `L146` — `export function MusicHomeClient`
- `L185` — `bumpUserSkip` (callback/handler)
- `L360` — `selectTrack` (callback/handler)
- `L372` — `selectAlbum` (callback/handler)
- `L451` — `resetUiAutoHide` (callback/handler)
- `L505` — `onLandscapeStageToggle` (callback/handler)
- `L554` — `onPrev` (callback/handler)
- `L564` — `onNext` (callback/handler)
- `L570` — `onMusicSwipe` (callback/handler)
- `L584` — `cycleSleepTimer` (callback/handler)

### `apps/askbible-android/app/src/main/java/me/askbible/native_/ui/DevotionalScreen.kt`（共 943 行）
- `L75` — `fun zh`
- `L78` — `fun minutesLabel`
- `L85` — `fun DevotionalCard`
- `L251` — `fun DevotionalScreen`
- `L784` — `fun DevotionalMonthPill`
- `L813` — `fun DevotionalAudioBar`
- `L849` — `fun DevotionalProgress`
- `L890` — `fun DevotionalDock`
- `L940` — `fun clock`

### `apps/askbible-ios/AskBible/Read/DevotionalView.swift`（共 868 行）
- `L5` — `struct DevotionalCard`
- `L156` — `struct DevotionalCatalogView`
- `L296` — `func topBar`
- `L369` — `func activeDayCard`
- `L565` — `func monthPill`
- `L588` — `func monthSectionHeader`
- `L600` — `func dayCatalogRow`
- `L710` — `struct DevotionalAudioBar`
- `L782` — `func formatClock`
- `L789` — `struct DevotionalDock`

### `components/bible/ReadPlanDevotional.tsx`（共 868 行）
- `L34` — `function formatClock`
- `L41` — `function shiftMdByDays`
- `L48` — `export function ReadPlanDevotional`
- `L229` — `export function ReadPlanDevotionalCatalog`
- `L250` — `scrollToTopCard` (callback/handler)
- `L308` — `playDay` (callback/handler)
- `L768` — `export function ReadDevotionalPlaybackDock`

### `components/bible/ReadPlanPlayClient.tsx`（共 815 行）
- `L68` — `function pickPlanCopy`
- `L74` — `const WEEKDAY_LABELS_ZH`
- `L75` — `const WEEKDAY_LABELS_EN`
- `L78` — `export function ReadPlanPlayClient`
- `L260` — `markViewDateListened` (callback/handler)
- `L267` — `syncPlanPlayAudioSession` (callback/handler)
- `L289` — `playAtIndex` (callback/handler)
- `L334` — `onTogglePlay` (callback/handler)
- `L361` — `onNext` (callback/handler)
- `L370` — `onPrev` (callback/handler)
- `L379` — `onSelectCalendarAhead` (callback/handler)
- `L384` — `openDevotionalCatalog` (callback/handler)
- `L393` — `closeDevotionalCatalog` (callback/handler)
- `L415` — `onConfirmDay` (callback/handler)
- `L426` — `onReadChapter` (callback/handler)
- `L780` — `function PlanPlayPinnedBottomDock`

### `lib/bible/scripture-book-notes.ts`（共 810 行）
- `L17` — `export const scriptureBookNotes`

---

## 3. Cloudflare Workers & D1 数据库全图

### A. `workers/askbible-sync` 认证与读经同步路由（自动扫描 `workers/askbible-sync/src/index.js`）
- `GET /healthz.txt` → `workers/askbible-sync/src/index.js`(L350)
- `GET /health` → `workers/askbible-sync/src/index.js`(L350)
- `GET /` → `workers/askbible-sync/src/index.js`(L350)
- `POST /v1/auth/otp/send` → `workers/askbible-sync/src/index.js`(L358)
- `GET /v1/auth/confirm` → `workers/askbible-sync/src/index.js`(L412)
- `POST /v1/auth/link-info` → `workers/askbible-sync/src/index.js`(L415)
- `POST /v1/auth/link-confirm` → `workers/askbible-sync/src/index.js`(L419)
- `POST /v1/auth/otp/verify` → `workers/askbible-sync/src/index.js`(L434)
- `GET /v1/auth/sso` → `workers/askbible-sync/src/index.js`(L513)
- `POST /v1/auth/sso/ticket` → `workers/askbible-sync/src/index.js`(L543)
- `POST /v1/auth/sso/exchange` → `workers/askbible-sync/src/index.js`(L553)
- `GET /v1/auth/sso/authorize` → `workers/askbible-sync/src/index.js`(L571)
- `GET /v1/auth/session` → `workers/askbible-sync/src/index.js`(L599)
- `PATCH /v1/auth/profile` → `workers/askbible-sync/src/index.js`(L610)
- `POST /v1/auth/logout` → `workers/askbible-sync/src/index.js`(L635)
- `DELETE /v1/auth/account` → `workers/askbible-sync/src/index.js`(L649)
- `GET /v1/sync/reading/summary` → `workers/askbible-sync/src/index.js`(L670)
- `POST /v1/sync/reading/complete-chapter` → `workers/askbible-sync/src/index.js`(L700)
- `ANY /v1/sync/reading` → `workers/askbible-sync/src/index.js`(L755)
- `ANY /v1/sync/chadao` → `workers/askbible-sync/src/index.js`(L825)
- `POST /v1/feedback` → `workers/askbible-sync/src/index.js`(L874)
- `POST /v1/corrections` → `workers/askbible-sync/src/index.js`(L874)
- `GET /v1/mcp/summary` → `workers/askbible-sync/src/index.js`(L895)
- `ANY /v1/mcp/proposals` → `workers/askbible-sync/src/index.js`(L950)
- 边缘代理 Worker：`workers/site-proxy/worker.js`（白名单路径透传上游 + `/healthz.txt` 探针）
- Web 主站 Worker 配置：`cloudflare.config.ts`（Worker 名 `askbible-web`，Service Binding `ASKBIBLE_SYNC`）

### B. D1 数据库表结构速查（自动扫描 `workers/askbible-sync/schema.sql`）
| 表名 | 定义行号 | 主键 (PK) | 关键列摘要 |
| :--- | :--- | :--- | :--- |
| `users` | L1 | `id` | `id`, `email`, `display_name`, `locale`, `is_admin`, `created_at`, `updated_at` |
| `otp_codes` | L13 | `email` | `email`, `code_hash`, `expires_at`, `attempts`, `created_at` |
| `sessions` | L21 | `token_hash` | `token_hash`, `user_id`, `email`, `device_id`, `device_name`, `platform`, `expires_at`, `created_at` 等 9 列 |
| `reading_sync_docs` | L35 | `user_id` | `user_id`, `schema_version`, `revision`, `blobs_json`, `updated_at` |
| `chadao_sync_docs` | L44 | `user_id` | `user_id`, `schema_version`, `revision`, `blobs_json`, `updated_at` |
| `feedback_items` | L52 | `id` | `id`, `kind`, `email`, `locale`, `payload_json`, `created_at` |
| `mcp_proposals` | L64 | `id` | `id`, `user_id`, `action`, `payload_json`, `summary`, `source_agent`, `status`, `created_at` 等 9 列 |
| `sso_tickets` | L80 | `ticket_hash` | `ticket_hash`, `user_id`, `email`, `expires_at`, `created_at` |

---

## 4. Next.js / vinext 页面路由与 API 路由全表

### A. App Router 页面入口（共 46 个页面）
| URL 路径（含路由组） | 页面源文件 |
| :--- | :--- |
| `/about` (app-shell) | `app/(app-shell)/(narrow-parchment)/about/page.tsx` |
| `/feedback` (app-shell) | `app/(app-shell)/(narrow-parchment)/feedback/page.tsx` |
| `/install` (app-shell) | `app/(app-shell)/(narrow-parchment)/install/page.tsx` |
| `/joshmoney/privacy` (app-shell) | `app/(app-shell)/(narrow-parchment)/joshmoney/privacy/page.tsx` |
| `/privacy` (app-shell) | `app/(app-shell)/(narrow-parchment)/privacy/page.tsx` |
| `/dev/legacy-articles/[slug]` (app-shell) | `app/(app-shell)/dev/legacy-articles/[slug]/page.tsx` |
| `/dev/legacy-articles` (app-shell) | `app/(app-shell)/dev/legacy-articles/page.tsx` |
| `/explore/[stagedEntry]` (app-shell) | `app/(app-shell)/explore/[stagedEntry]/page.tsx` |
| `/explore/achievements` (app-shell) | `app/(app-shell)/explore/achievements/page.tsx` |
| `/explore/articles/[slug]` (app-shell) | `app/(app-shell)/explore/articles/[slug]/page.tsx` |
| `/explore/figures/[slug]` (app-shell) | `app/(app-shell)/explore/figures/[slug]/page.tsx` |
| `/explore/figures/article/[slug]` (app-shell) | `app/(app-shell)/explore/figures/article/[slug]/page.tsx` |
| `/explore/figures` (app-shell) | `app/(app-shell)/explore/figures/page.tsx` |
| `/explore/historical-creeds` (app-shell) | `app/(app-shell)/explore/historical-creeds/page.tsx` |
| `/explore/narrow-gate` (app-shell) | `app/(app-shell)/explore/narrow-gate/page.tsx` |
| `/explore` (app-shell) | `app/(app-shell)/explore/page.tsx` |
| `/explore/praise-worship` (app-shell) | `app/(app-shell)/explore/praise-worship/page.tsx` |
| `/explore/prayer` (app-shell) | `app/(app-shell)/explore/prayer/page.tsx` |
| `/explore/reading-planner` (app-shell) | `app/(app-shell)/explore/reading-planner/page.tsx` |
| `/explore/year-day-count` (app-shell) | `app/(app-shell)/explore/year-day-count/page.tsx` |
| `/explore/years-days-eternity` (app-shell) | `app/(app-shell)/explore/years-days-eternity/page.tsx` |
| `/index` (app-shell) | `app/(app-shell)/index/page.tsx` |
| `/journey` (app-shell) | `app/(app-shell)/journey/page.tsx` |
| `/music` (app-shell) | `app/(app-shell)/music/page.tsx` |
| `/nature` (app-shell) | `app/(app-shell)/nature/page.tsx` |
| `/offline` (app-shell) | `app/(app-shell)/offline/page.tsx` |
| `/panorama` (app-shell) | `app/(app-shell)/panorama/page.tsx` |
| `/read/[bookId]/[chapter]` (app-shell) | `app/(app-shell)/read/[bookId]/[chapter]/page.tsx` |
| `/read/catalog` (app-shell) | `app/(app-shell)/read/catalog/page.tsx` |
| `/read/favorites` (app-shell) | `app/(app-shell)/read/favorites/page.tsx` |
| `/read` (app-shell) | `app/(app-shell)/read/page.tsx` |
| `/read/plan-play` (app-shell) | `app/(app-shell)/read/plan-play/page.tsx` |
| `/read/plans/[planId]` (app-shell) | `app/(app-shell)/read/plans/[planId]/page.tsx` |
| `/read/plans` (app-shell) | `app/(app-shell)/read/plans/page.tsx` |
| `/read/read` (app-shell) | `app/(app-shell)/read/read/page.tsx` |
| `/read/search` (app-shell) | `app/(app-shell)/read/search/page.tsx` |
| `/read/translations` (app-shell) | `app/(app-shell)/read/translations/page.tsx` |
| `/relax` (app-shell) | `app/(app-shell)/relax/page.tsx` |
| `/scenes` (app-shell) | `app/(app-shell)/scenes/page.tsx` |
| `/verse` (app-shell) | `app/(app-shell)/verse/page.tsx` |
| `/web` (app-shell) | `app/(app-shell)/web/page.tsx` |
| `/welcome` (app-shell) | `app/(app-shell)/welcome/page.tsx` |
| `/login` (narrow-auth) | `app/(narrow-auth)/login/page.tsx` |
| `/` (site) | `app/(site)/page.tsx` |
| `/app` | `app/app/page.tsx` |
| `/tv` | `app/tv/page.tsx` |

### B. Web API 路由入口（共 43 个接口）
| API 路径 | HTTP 方法 | 路由源文件 |
| :--- | :--- | :--- |
| `/.well-known/mcp.json` | `GET` | `app/.well-known/mcp.json/route.ts` |
| `/.well-known/openai-apps-challenge` | `GET` | `app/.well-known/openai-apps-challenge/route.ts` |
| `/api/app-build` | `GET` | `app/api/app-build/route.ts` |
| `/api/golden-verses/backgrounds` | `GET` | `app/api/golden-verses/backgrounds/route.ts` |
| `/api/golden-verses/upload-image` | `POST` | `app/api/golden-verses/upload-image/route.ts` |
| `/api/health` | `GET` `HEAD` | `app/api/health/route.ts` |
| `/api/home/bible-translations-catalog` | `GET` | `app/api/home/bible-translations-catalog/route.ts` |
| `/api/mcp` | - | `app/api/mcp/route.ts` |
| `/api/mobile/bible/translations` | `GET` | `app/api/mobile/bible/translations/route.ts` |
| `/api/mobile/bible/youversion/books` | `GET` | `app/api/mobile/bible/youversion/books/route.ts` |
| `/api/mobile/bible/youversion/catalog` | `GET` | `app/api/mobile/bible/youversion/catalog/route.ts` |
| `/api/mobile/bible/youversion/chapter` | `GET` | `app/api/mobile/bible/youversion/chapter/route.ts` |
| `/api/mobile/content/flags` | `GET` | `app/api/mobile/content/flags/route.ts` |
| `/api/mobile/content/manifest` | `GET` | `app/api/mobile/content/manifest/route.ts` |
| `/api/mobile/explore/featured-articles` | `GET` | `app/api/mobile/explore/featured-articles/route.ts` |
| `/api/mobile/explore/legacy-figures` | `GET` | `app/api/mobile/explore/legacy-figures/route.ts` |
| `/api/mobile/explore/modules` | `GET` | `app/api/mobile/explore/modules/route.ts` |
| `/api/mobile/resource-pack/chapter-audio/manifest` | `GET` | `app/api/mobile/resource-pack/chapter-audio/manifest/route.ts` |
| `/api/mobile/resource-pack/music/manifest` | `GET` | `app/api/mobile/resource-pack/music/manifest/route.ts` |
| `/api/mobile/resource-pack/nature/manifest` | `GET` | `app/api/mobile/resource-pack/nature/manifest/route.ts` |
| `/api/music/companion` | `GET` `POST` | `app/api/music/companion/route.ts` |
| `/api/music/upload-image` | `POST` | `app/api/music/upload-image/route.ts` |
| `/api/music/upload` | `POST` | `app/api/music/upload/route.ts` |
| `/api/nature/prefetch-srcs` | `GET` | `app/api/nature/prefetch-srcs/route.ts` |
| `/api/nature/settings` | `GET` `POST` | `app/api/nature/settings/route.ts` |
| `/api/nature/upload-audio` | `POST` | `app/api/nature/upload-audio/route.ts` |
| `/api/nature/upload-thumb` | `POST` | `app/api/nature/upload-thumb/route.ts` |
| `/api/nature/upload` | `POST` | `app/api/nature/upload/route.ts` |
| `/api/read/chapter-audio` | `GET` | `app/api/read/chapter-audio/route.ts` |
| `/api/read/chapter-segments` | `GET` | `app/api/read/chapter-segments/route.ts` |
| `/api/read/chapter` | `GET` | `app/api/read/chapter/route.ts` |
| `/api/read/info-edition-v1` | `GET` `POST` | `app/api/read/info-edition-v1/route.ts` |
| `/api/read/markdown` | `GET` | `app/api/read/markdown/route.ts` |
| `/api/read/reading-plan/[planId]` | `GET` | `app/api/read/reading-plan/[planId]/route.ts` |
| `/api/read/reading-plans/registry` | `GET` | `app/api/read/reading-plans/registry/route.ts` |
| `/api/read/verse-snippets` | `POST` | `app/api/read/verse-snippets/route.ts` |
| `/api/sync/[...path]` | `GET` `POST` `PATCH` `DELETE` `OPTIONS` | `app/api/sync/[...path]/route.ts` |
| `/api/tv-report` | `POST` | `app/api/tv-report/route.ts` |
| `/llms-full.txt` | `GET` | `app/llms-full.txt/route.ts` |
| `/llms.txt` | `GET` | `app/llms.txt/route.ts` |
| `/manifest.webmanifest` | `GET` | `app/manifest.webmanifest/route.ts` |
| `/mcp` | `OPTIONS` `DELETE` `GET` `POST` | `app/mcp/route.ts` |
| `/sitemap.xml` | `GET` | `app/sitemap.xml/route.ts` |

---

## 5. 跨端数据生成与自检工具链（`tools/*`）

| 脚本路径 | 行数 | 职责摘要 |
| :--- | :--- | :--- |
| `tools/askbible-mcp-stdio.mjs` | 104 | AskBible.me · Local Stdio MCP Server（供 Claude Desktop / Cursor / Codex / |
| `tools/book-catalog-parity.mjs` | 102 | 圣经目录三端对拍：书卷号 / id / 中文名 / 章数。 |
| `tools/build-app-pack.mjs` | 427 | D-47 同源纯静态内核热更包清单生成器与校验门禁（pack-manifest.json） |
| `tools/build-edge-assets.mjs` | 80 | 组装 Cloudflare Workers Static Assets 发布目录（dist-edge-assets/）： |
| `tools/build-verse-timings-db.mjs` | 78 | 从真源 `public/verse-timings/`（cuv-v20 / cuv-simp 根级 / web-en）直接生成原生侧 SQLit |
| `tools/build-web-pack.mjs` | 766 | D-44 同源离线 UI 胶囊生成器（web-pack.json） |
| `tools/carry-previous-edge-assets.mjs` | 82 | O-44：发布时把线上「上一版」的 assets/ 一并带进 dist-edge-assets/assets/。 |
| `tools/chapter-audio-check.mjs` | 112 | 整章朗读音源自检。 |
| `tools/check-app-size.mjs` | 134 | App 安装包与随包资源体积硬门禁（tools/check-app-size.mjs） |
| `tools/check-contracts.mjs` | 426 | D-47 三端 NativeBridge 双向契约与热更协议静态门禁（tools/check-contracts.mjs） |
| `tools/check-page-titles.mjs` | 54 | 页面标题门禁（D-270）：<h1> 只准挂 .ab-page-title / .ab-doc-title 或既有语义类， |
| `tools/endpoints-live-check.mjs` | 58 | 防封换线的联网自检（docs/anti-block-endpoints.md）。要联网，所以不进 check:native。 |
| `tools/endpoints-sync.mjs` | 91 | 防封换线的候选域表（docs/anti-block-endpoints.md、DECISIONS D-20）。 |
| `tools/export-original-icon-glyphs.py` | 46 | """从原版图标字体导出 24×24 矢量路径（components/shell/original-icon-glyphs.ts 的来源）。 |
| `tools/gen-achievement-sfx.py` | 89 | AskBible 成就音效合成。 |
| `tools/gen-chapter-segments.mts` | 61 | 章节分段（小标题 + 段落起点）→ 两端静态 JSON。 |
| `tools/gen-explore-articles.mjs` | 117 | 探索页精选文章（查经资料）→ 两端原生。 |
| `tools/gen-info-edition.mjs` | 25 | 「读后两版」插画（陪你探索 / 查找资料）→ 两端原生。 |
| `tools/gen-language-names.mjs` | 46 | 重新生成 data/youversion-language-names.json。 |
| `tools/gen-language-order.mjs` | 78 | 译本面板语言行的排序表 → 两端静态表。 |
| `tools/gen-locale-tables.mts` | 108 | 语言展示用的静态表 → 两端（Swift / Kotlin）： |
| `tools/gen-medals.mjs` | 239 | 成就系统的勋章 / 等级 / XP 表（DECISIONS「成就系统：复用 MY CLASS 勋章图」「XP 要一直在涨」）。 |
| `tools/gen-music-catalog.mjs` | 138 | 从 RN 的 assets/content/music-companion.json 生成两端的音乐曲库（MusicCatalog.swift  |
| `tools/gen-nature-scenes.mjs` | 95 | 首页自然场景素材 + 场景表： |
| `tools/gen-reading-plans.mjs` | 182 | 读经计划目录 + 文案 → 两端静态表；日课表 JSON 原样拷进两端包。 |
| `tools/gen-site-copy.mjs` | 159 | 原生两端共用的界面文案表 SiteCopy（简 / 英；繁体运行时由 ZhTw 转）。 |
| `tools/gen-solid-joys.py` | 208 | 纯全喜乐（约翰·派博每日灵修，忠信福音事工中文版）：58 个 Word 稿 → 365 天的 JSON。 |
| `tools/gen-translation-catalog.mts` | 148 | 译本目录 → 两端静态表。真源就是 RN 生产环境实际用的那份： |
| `tools/reading-plan-check.mjs` | 97 | 读经计划三方对拍（TS 共享库 ↔ Swift ↔ Kotlin）。 |
| `tools/reading-plan-expect.mts` | 101 | TS 侧期望值：直接调共享库 lib/bible/reading-plans/* 与 lib/read/*（tsx + tsconfig pat |
| `tools/reading-plan-usability-check.mjs` | 85 | 读经计划可用性：12 个计划的每一天、每一段，逐章对着四个内置译本库核对—— |
| `tools/rebuild-post-reading-editions.mjs` | 304 | 重构 AskBible 读后两版（陪你探索 + 查找资料）全库 4,756 篇数据： |
| `tools/scripture-data-check.mjs` | 60 | 原生数据层自检：四个内置译本 + xref 库能否打开、内容是否确实不同、章数是否正确。 |
| `tools/upload-app-pack-r2.mjs` | 116 | 将 kernel/dist-pack/ 极速增量原子上传至 Cloudflare R2 (askbible-media/v3/app-pack/ |
| `tools/verse-timing-check.mjs` | 105 | 跟读时间轴自检：SQLite 查询 + 由播放位置定位当前节的算法。 |
