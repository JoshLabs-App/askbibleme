# 文件归属与防互窜规则（D-303）

给所有 AI / 并行会话看：开工先读本页 + `docs/CODE_MAP.md`，只改本任务所属那条线的目录。模块细分见 `docs/11-module-boundaries.md`。

## 1. 目录归属（一条线 = 一个会话）

| 线 | 目录 | 说明 |
|---|---|---|
| 阅读 | `components/bible` `components/scripture` `components/verse` `lib/bible` `lib/read` `app/(app-shell)/read` | 章页、译本、读经计划 |
| 音频 | `components/music` `components/media` `lib/music*` `lib/audio*` | 壳层播放、音乐、读经音频 |
| 首页 / 自然 / 探索 | `components/home` `components/nature` `components/explore` `lib/home` `lib/nature` | 首页、金句、探索 |
| 壳层 / 主题 | `components/app-shell` `app/tokens.css` `lib/theme-palette.ts` `kernel/src/routes` | 壳、底栏、令牌（唯一色板来源） |
| 登录 / 同步 | `components/auth` `workers/askbible-sync` | 邮箱登录、跨设备同步 |
| 边缘 / 发布 | `workers/askbible-edge` `scripts/deploy-direct.sh` `tools/build-*` | SEO Worker、打包、上线 |
| 原生壳 | `apps/askbible-ios` `apps/askbible-android` | 只写原生硬件桥；`app-pack` 目录是构建产物 |
| 内容数据 | `data/` `public/data` `scripts/build-*` | 经文、灵修、计划数据 |

跨线改动（共享签名、令牌、协议）要在同一个提交里同时改好调用方，并在提交说明里写明涉及哪几条线。

## 2. 依赖方向（`npm run check:boundaries` 强制，违规不能提交 / 上线）

- `lib/` 只放纯逻辑，不引用 `components/ app/ hooks/ store/`
- `components/ hooks/` 不引用 `app/` 路由页面
- `store/` 不引用界面层；`workers/` 不引用任何前端代码
- `kernel/src/` 不引用 `app/`
- 单文件不超过 800 行，超了先拆
- 历史遗留违规记在 `scripts/boundaries-baseline.json`，只拦新增；修掉一条就跑 `node scripts/check-boundaries.mjs --update` 把它移出基线。**不准为了过门禁把新违规写进基线。**

## 3. 并行会话守则

1. 并行任务各开 worktree（`.worktrees/<名>`），主工作区同一时间只做一件事。
2. 提交只含本任务文件：`git commit -- <路径>`；`git status` 里别人的改动一律不碰、不还原。
3. 构建产物不手改、不顺手提交：`apps/*/app-pack*`、`docs/CODE_MAP.md`（`npm run map` 生成）、`public/app-build.json`。
4. 每晚产物只留本机不进库：`docs/perf/nightly/`、`docs/perf/runs/`（已 gitignore）。
5. 生成文件不写易变的数字（如行数），免得每次编辑都出现无意义的改动和冲突。
6. 文档放哪、读取顺序、体积上限、编号规则见 `docs/README.md`（2026-12-08，D-326）。
