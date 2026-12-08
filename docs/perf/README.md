# 发布前门禁（D-324，每次上传前自动跑，不过就拦）

标准唯一真源：`docs/perf/budgets.json`（每晚体检 `speed-check.mjs` 也读它，不再各写一份）。
`npm run ship` 在本机构建完、**上传任何东西之前**，用 `wrangler dev` 起一份和线上同一套 Worker + 产物，跑 `scripts/release-gate.mjs`：

| 关 | 查什么 | 标准 |
|---|---|---|
| 1 标准 | `budgets.json` 比 `origin/main` 放宽了（数值变大、路由/宽度变少、新增欠账） | 必须有 `relaxLog` 里 JOSHUA 的原话，否则拦 |
| 多端 | 三端桥接接口、66 卷目录与分组、接口地址清单、离线胶囊三端同版（构建前，在发布的同一份代码上查） | 全部一致 |
| 查重 | `jscpd` 扫网页 / 内核 / Worker / iOS / 安卓代码，约 10 行以上整段相同算重复（`npm run check:dupes`） | 不许新增；基线 `scripts/dupes-baseline.json` 只减不增 |
| 2 体积 | 首页 / 读经 / 人物 / 地图：HTML、首屏 JS、首屏 CSS，各自 gzip | HTML ≤30KB、JS ≤150KB、CSS ≤35KB（2026-12-08 线上 20 / 122 / 24） |
| 3 溢出 | 390 和 1280 宽下 5 条主路由：页面不得横向滚动，可见元素不得伸出屏幕（横滑/裁切容器内除外） | 0px（容差 1px），报出最外层越界元素 |
| 4 速度 | 中档安卓 4G 档冷开、翻章、起播、搜索、地图，3 轮取中位 | 上表 D-304 上限；`debt` 里的项按 cap（只许变好） |

不过时只有两条路：
- **A 修（默认）**：按门禁给的提示改，`npm run gate -- --base http://localhost:4173` 本机反复跑到通过，再 `npm run ship`。AI 自己修，不问。
- **B 放宽**：修不动 / 不值得修时，AI 把「哪项、实测多少、想放宽到多少、为什么」报给 JOSHUA；他同意后才跑 `node scripts/release-gate.mjs --relax <项> <新值> --quote "JOSHUA 原话"`，再记一条 DECISIONS。**AI 不得自行放宽、不得加跳过开关。**
- 查重不过：默认把重复段抽成共用组件 / 函数（准则 A+）；确属不该合并（中英两份数据、生成文件）用 `check-dupes.mjs --allow ... --reason ...` 登记，并在汇报里列给 JOSHUA。重复变少后跑 `--tighten` 收紧基线。
- 收紧随时可以直接改 `budgets.json`；`debt` 项回到标准内时门禁会提示删掉。

# AskBible 每周速度体检

- 脚本：`node scripts/speed-check.mjs [--runs 5] [--base https://askbible.me]`（系统 Chrome + npx 缓存 playwright-core，单实例），结果写 `docs/perf/runs/<日期>.json`，自动对比上一份。
- 定时：每晚 02:30 `~/bin/speed-nightly.mjs`（launchd）跑本脚本，存 `docs/perf/nightly/`，超标 / 退步写 `~/Desktop/APP/TEMP/speed-nightly/flags.json`；每周一 04:00 定时任务 `askbible-weekly-speed-checkup` 读 flags + 近 7 晚数据，只处理超标 / 退步项。手动跑另存 `docs/perf/runs/`。
- 规则：超上限 / 比上周退步 >20% / 每类最慢的一项 → 查原因、优化、验证、`npm run ship` 上线，决定写 DECISIONS。不整体移植 Rust（D-301）。

## 测速档位

默认模拟中档安卓（4G 1.6Mbps / 150ms + CPU 慢 4 倍），上限见 D-304；`--fast` 是 Mac 参考档，用下面 D-301 原上限。`--save` 才写 `docs/perf/runs/`。

## 量法与 Mac 档上限（ms）

| 项 | 量法 | 上限 |
|---|---|---|
| audio.start | 翻到章页 1.5 秒后点播放坞 → 首个 `playing` 事件 | 300 |
| chapter.next | 点章末「第 N+1 章」→ 标题换章且正文出现后下一帧 | 150 |
| open.home / open.read / open.figures | 新 context 冷开 → 关键元素可见（底栏 / 节号 / 人物链接） | 2000 |
| search.result | 搜索页输入关键词 → 结果链接出现 | 300 |
| map.open | 冷开 /panorama → 地图 iframe 的 canvas 可见 | 3000 |
| map.frame.p95 | 拖动 + 滚轮缩放期间每帧间隔 p95（无头锁 60Hz） | 20 |

## 基线（2026-12-04，390×844，线上）

# AskBible 速度体检 2026-12-04（https://askbible.me，每项 5 次）

| 项 | 中位 ms | 最慢 ms | 上限 | 上周中位 | 结论 |
|---|---|---|---|---|---|
| open.home | 426 | 930 | 2000 | - | 达标 |
| open.read | 905 | 913 | 2000 | - | 达标 |
| open.figures | 949 | 981 | 2000 | - | 达标 |
| chapter.next | 29.9 | 38.4 | 150 | - | 达标 |
| audio.start | 175.5 | 262 | 300 | - | 达标 |
| search.result | 108 | 114 | 300 | - | 达标 |
| map.open | 1548 | 1751 | 3000 | - | 达标 |
| map.frame.p95 | 16.8 | 16.8 | 20 | - | 达标 |

结论：全部达标，本次无需优化。最慢的是 open.read / open.figures（约 0.9s，主要是首包 JS + 数据请求），下周起作为「每类最慢」持续观察。
