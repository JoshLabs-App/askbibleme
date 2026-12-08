# docs 地图：什么放哪、AI 先读什么（2026-12-08 立）

给所有 AI（Claude / Cursor / Codex / Antigravity / 本地千问）看。目的只有一个：**开工读得最少、放东西不乱、多个 AI 同时干活不打架**。

## 1. 开工读取顺序（按需往下，读够就停）

| 顺序 | 文件 | 读多少 | 什么时候读 |
|---|---|---|---|
| 1 | `docs/HANDOFF.md` | 只读「当前状态 / 下一步」一节 | 每次开工 |
| 2 | `docs/OWNERSHIP.md` | 全文（小） | 动代码前 |
| 3 | `docs/CODE_MAP.md` | `rg -n "关键词" docs/CODE_MAP.md` 找路径 | 找文件时，不整读 |
| 4 | `AGENTS.md` | 按 `## ` 标题 `rg` 跳到相关节 | 碰产品边界、发布、红线时 |
| 5 | `docs/DECISIONS.md` / `docs/OPEN-ITEMS.md` | `rg -n "D-3xx\|关键词"` 只读命中条目 | 查某个决定 / 待办时 |
| 6 | `docs/archive/` | 只在主文件查不到旧编号时 | 几乎不读 |

不要整读：`DECISIONS.md`、`OPEN-ITEMS.md`、`archive/*`、`data/**`、`apps/*/app-pack*`、任何 >40KB 的 JSON。

## 2. 文档分类：一类事只有一个家

| 类别 | 放哪 | 写法 |
|---|---|---|
| 当前进度 / 下一步 / 别踩的坑 | `docs/HANDOFF.md` | 覆盖式快照，不追加历史；旧内容挪 `archive/HANDOFF-ARCHIVE.md` |
| 定下来的决定 | `docs/DECISIONS.md` | `~/bin/take-id D` 取号，追加文件末尾；三行：决定了什么 / 为什么 / 日期 |
| 没做完 / 等 JOSHUA 决定 | `docs/OPEN-ITEMS.md` | `~/bin/take-id O` 取号；现状 / 影响 / 需要决定什么（附推荐） |
| 产品理念（长期不变） | `docs/01-*.md` ~ `docs/11-*.md` | 改动要有对应 D 编号 |
| 架构、目录、依赖方向 | `docs/ARCHITECTURE.md`、`docs/OWNERSHIP.md`、`docs/11-module-boundaries.md` | 改目录结构时同步 |
| 代码地图 | `docs/CODE_MAP.md` | `npm run map` 生成，不手改 |
| 专项规范（配色、命名、人物图、视频版式…） | `docs/*-spec.md` / `docs/design-*.md` / `docs/figure-*.md` | 一个主题一份，别塞进 AGENTS |
| 发版记录 / 验收记录 | `docs/releases/`、`docs/verification/` | 文件名 `YYYY-MM-DD-主题.md` |
| 性能预算 | `docs/perf/budgets.json` | 夜间结果 `docs/perf/nightly/` 不进库 |
| 设计样稿图 | `docs/design-concepts/` | 只放 WebP / SVG；原图去 `~/素材备份待移/01AskBible/` |
| 归档（已关闭 / 已作废 / 早期条目） | `docs/archive/` | 原样挪入，不删内容 |

根目录只放：`AGENTS.md`（所有 AI 通用入口）、`CLAUDE.md`（Claude 指路，≤3KB）、`README.md`、工程配置。
**不准放根目录**：临时文件（去 `~/Desktop/APP/TEMP/01AskBible-TEMP/`）、原素材（去 `~/素材备份待移/01AskBible/`）、凭据（正本在 `~/Desktop/APP/00/`，`AA/` 只留软链）。

## 3. 体积上限（`npm run check:boundaries` 硬卡，超了不能提交）

`CLAUDE.md` 3KB · `AGENTS.md` 26KB · `HANDOFF.md` 24KB（目标 8KB）· `OWNERSHIP.md` / 本文件 8KB · `DECISIONS.md` 90KB · `OPEN-ITEMS.md` 80KB · `CODE_MAP.md` 30KB。
超了就把最旧 / 已关闭的条目原样挪进 `docs/archive/`，上限只准往下调（棘轮）。

## 4. 多 AI 同时干活不乱：五条硬规矩

1. **一条线一个会话**：按 `OWNERSHIP.md` 的线认领目录，只改本线文件；跨线改动在提交说明写明涉及哪几条线。
2. **编号只用 `take-id`**：D / O 编号由 `~/bin/take-id` 发，禁止自己取最大号加一（多个 AI 同时加会撞号）。
3. **共享文档定点改**：`DECISIONS` / `OPEN-ITEMS` 只在末尾追加或改自己那一条；`HANDOFF` 只改「当前状态 / 下一步」；改前重读那一段，改完当轮提交。
4. **提交只带自己的文件**：`git commit -m "…" -- <路径>`；`git status` 里别人的改动不碰、不还原；同文件混改用独立 `GIT_INDEX_FILE`。
5. **生成物不手改**：`apps/*/app-pack*`、`docs/CODE_MAP.md`、`public/app-build.json`、`public/data/**` 只由脚本生成。

## 5. 搜索省积分

`.rgignore` 已屏蔽构建产物、经文数据、媒体、归档（Claude Grep / rg / Cursor 都认），日常搜索只扫约 1900 个源码文件。
要搜被屏蔽的目录就显式写路径（`rg -n "x" data/bible`）。新增大体积目录时同时加进 `.rgignore`。
