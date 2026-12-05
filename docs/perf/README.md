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
