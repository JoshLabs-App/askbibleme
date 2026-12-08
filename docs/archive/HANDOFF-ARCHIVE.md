# HANDOFF 归档

从 `docs/HANDOFF.md` 挪出来的旧「当前状态」条目，平时不读，要查再看。

## 2026-12-08 挪出（2026-12-01 的条目）

- 2026-12-01 修安卓/iOS 原生读经页「暂时无法取得本章经文」：1.0.68 起网页端调 `/local-db/chapter` 用了 `translation/book/ch`，原生壳只认 `t/b/c`，且返回行被转成元组解析为空；兜底取 askbible.me `/scripture/` 又缺 CORS 被 WebView 拦。已改 `lib/read/read-chapter-client.ts`（+ 回归测试 `read-chapter-client.native.test.ts`）与 edge Worker 给 `/scripture/ /xrefs/ /data/` 加 `Access-Control-Allow-Origin: *`，走 R2 热更，无需重发 APK。**改原生 local-db 路由参数前务必同步改这里。**
- 2026-12-01 主 Tab 页底部渐隐抬到底栏上方（`--read-parchment-edge-clear-bottom`，章页/播放坞置 0）；全站图标恢复原版 Material / MDI 造型、章末两卡去插画（D-269，`components/shell/original-icon-glyphs.ts`，新图标名用 `tools/export-original-icon-glyphs.py` 补导出）；本地 `npm run dev` 读经页取不到经文/讲解＝kernel dev 不发根 `public/`，已在 `kernel/vite.config.ts` 加 dev 兜底。
- 2026-12-01 全面检查（D-270）：设置只留左上抽屉（去 `ScriptureChrome` 齿轮）；页面标题统一 `.ab-page-title` / `.ab-doc-title`（令牌 `--ab-title-*`）；原生 `/local-db/xrefs`、`/local-db/info-edition` 参数改 `b/c`；原生壳外链交系统打开（已编译未发版，O-39）；听到安卓下载死链已换（含 R2 `sibling-apps/apps.json`）。
- 2026-12-01 D-271：二级页统一壳层返回键（`ShellSecondaryBackButton` + `shellSecondaryBackHref`）、卡片圆角令牌 `--ab-radius-card`、全站去 Emoji（门禁扩到 components/app）、`npm run check:titles` 标题门禁。
- 2026-12-01 D-272：固定色板 `--ab-c-*`（`lib/theme-palette.ts` → `app/tokens.css`），手抄色值 2145 → 1600；D-273 第 2 步（RGB 通道令牌 + Tailwind `ab-*` 颜色名）→ 1239；剩余见 O-42，O-43（29 处失效透明度类）2026-12-02 已按原设计生效上线；D-277 长尾聚类新增 53 个色板令牌 → 607。 D-278 删 5 个无引用旧文件 + 金句阴影收 3 色 → 487；D-279 数据配色单列 + 删 12 套未用主题预设 → 界面写死 227 处、数据配色 106 处（O-42/O-47/O-48 已关）。 配色改为从界面反推核心色（D-280）；D-282 / D-286 全站并成 18 个核心色（固定色板 + Tailwind 自带色阶改指核心色，见 `TAILWIND_NAMED_TO_CORE`）；**新组件只准用这 18 色或功能色**，神的话语藏青色按 JOSHUA 决定保留（O-49 已关）。
