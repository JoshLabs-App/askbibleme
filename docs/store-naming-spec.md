# 「X到」圣经家族全端与商店统一命名规范（唯一真源）

> 定稿时间：2026-12-07（JOSHUA 确认）。  
> 适用范围：iOS App Store、Google Play、手机桌面图标名、官网切换条/卡片、[data/sibling-apps/apps.json](../data/sibling-apps/apps.json)（同步至 R2 `sibling-apps/apps.json`）。

---

## 一、核心原则

1. **手机桌面图标名（`CFBundleDisplayName` / `app_name` / PWA `short_name`）**：寻到安装后在手机主屏显示 **`圣经`**（繁中 **`聖經`**，英文 `AskBible`），让用户找圣经更直觉；其它三兄弟中文留 2 字产品名（`听到` / `查到` / `看到`）；商店主标题仍保留 **`寻到 · 安静读圣经`**。
2. **商店主标题（App Store Name / Google Play Title，≤ 30 字符）**：统一使用 **`·`（中圆点，前后各 1 个半角空格）** 分隔 **`品牌 · 品类`**，四兄弟严禁混用 `|`、`-`、`·`。
3. **老品牌搜索承接**：寻到中文主标题采用纯中文 **`寻到 · 安静读圣经`**，与其它三兄弟格式完全一致；英文品牌 **`AskBible`** 放在中文副标题及关键词首词，确保老用户搜 `AskBible` 仍可直达。
4. **合规防撞审（遵循 `app-store-anti-spam-4-3-gate.md`）**：
   - 四款 App 的商店名称、副标题、更新说明与支持页必须清晰体现各自不可替代的主轴（个人安静读经 / 中文讲道音频 / 小组归纳法查经 / 3D 圣地地图）；
   - 同大类多 App 修改元数据或提审时**错峰提交**（先过审一款再提交下一款），严禁跨 App 复制粘贴更新日志，严禁出现「轻量版」「热更新」「静默更新」等词；
   - 各款 App 通过差异化功能描述、独立更新日志与错峰提审规避 4.3(a) 撞审；图标视觉风格按家族色系规划另行定稿。

---

## 二、全系列对照总表

### 1. 手机桌面显示名（`CFBundleDisplayName` / `strings.xml`）

| 产品 | 简体中文（`zh-Hans` / `zh`） | 繁体中文（`zh-Hant` / `zh-rTW`） | 英文（`en`） |
|---|---|---|---|
| **寻到** | 圣经 | 聖經 | AskBible |
| **听到** | 听到 | 聽到 | Tingdao |
| **查到** | 查到 | 查到 | Chadao |
| **看到** | 看到 | 看到 | SeeBible |
| **诗歌**（参考） | 诗歌 | 詩歌 | TovCore |

### 2. App Store / Google Play 商店元数据建议（主标题 ≤ 30 字符 · 副标题 ≤ 30 字符 · 关键词 ≤ 100 字符）

| App | 语言 | 商店主标题（≤30） | App Store 副标题（≤30） | App Store 关键词（≤100，英文逗号分隔） | 差异化定位（Review Notes 要点） |
|---|---|---|---|---|---|
| **寻到** | 简中 | `寻到 · 安静读圣经` | `每日金句、听经与读经计划 · AskBible` | `AskBible,圣经,和合本,读经,听经,每日金句,灵修,有声圣经,读经计划,圣经朗读` | 个人安静读经入口：自然静修、多译本对照、章节朗读、读经循环计划与每日金句。 |
| **寻到** | 繁中 | `尋到 · 安靜讀聖經` | `每日金句、聽經與讀經計畫 · AskBible` | `AskBible,聖經,和合本,讀經,聽經,每日金句,靈修,有聲聖經,讀經計畫,聖經朗讀` | 同上（繁體本地化）。 |
| **寻到** | 英文 | `AskBible · Quiet Scripture` | `Daily Verse, Audio & Reading` | `Bible,Scripture,Audio Bible,Daily Verse,Devotional,Reading Plan,Quiet,KJV,WEB,CUV` | Quiet entry into Scripture with multi-translation reading, chapter audio, daily verses, and non-streak reading loops. |
| **听到** | 简中 | `听到 · 中文讲道` | `按书卷收听全球华人讲道与查经` | `讲道,中文讲道,查经,听道,基督教,圣经音频,福音,主日信息,播客,Tingdao` | 全球华人查经与主日讲道音频库，按圣经 66 卷编排，支持文稿边听边读。 |
| **听到** | 繁中 | `聽到 · 中文講道` | `按書卷收聽全球華人講道與查經` | `講道,中文講道,查經,聽道,基督教,聖經音頻,福音,主日信息,播客,Tingdao` | 同上（繁體本地化）。 |
| **听到** | 英文 | `Tingdao · Chinese Sermons` | `Mandarin Sermons & Bible Audio` | `Chinese sermons,Mandarin,Bible teaching,Christian audio,Sunday sermon,expository` | Audio library of Mandarin sermons and verse-by-verse teachings organized by book of the Bible. |
| **查到** | 简中 | `查到 · 小组查经` | `归纳法查经备课、带组与排期助手` | `查经,小组查经,归纳法查经,圣经研读,教会小组,主日学,备课,带组,Chadao` | 面向小组长与查经班的归纳法查经工作台：观察/解释/应用笔记、带组排期与同工协作。 |
| **查到** | 繁中 | `查到 · 小組查經` | `歸納法查經備課、帶組與排期助手` | `查經,小組查經,歸納法查經,聖經研讀,教會小組,主日學,備課,帶組,Chadao` | 同上（繁體本地化）。 |
| **查到** | 英文 | `Chadao · Group Bible Study` | `Inductive Study & Group Prep` | `inductive Bible study,small group,Bible study guide,leader prep,Christian group` | Inductive Bible study tool for small-group leaders with structured observation/application and session scheduling. |
| **看到** | 简中 | `看到 · 3D 圣经地图` | `真实 3D 圣地地形与历史路线实景` | `圣经地图,3D圣经,圣地,以色列,耶路撒冷,圣经历史,圣经考古,SeeBible,Kandao` | 基于真实高程的 3D 圣经地理、32 条历史行军路线与 7 大时代微缩实景场景。 |
| **看到** | 繁中 | `看到 · 3D 聖經地圖` | `真實 3D 聖地地形與歷史路線實景` | `聖經地圖,3D聖經,聖地,以色列,耶路撒冷,聖經歷史,聖經考古,SeeBible,Kandao` | 同上（繁體本地化）。 |
| **看到** | 英文 | `SeeBible · 3D Bible Atlas` | `3D Biblical Terrain & Routes` | `Bible atlas,Bible map,3D map,Israel,Jerusalem,biblical history,archaeology` | Interactive 3D biblical terrain explorer with 32 historical routes and miniature era dioramas. |
| **诗歌**（参考） | 简中 | `诗歌 · 歌评与电台` | `给敬拜诗歌看神学评分，听好歌` | `赞美诗,基督教音乐,诗歌,敬拜,歌评,电台,TovCore` | 敬拜诗歌神学评级与精选电台（App 内与官网简称为 `诗歌` / `TovCore`）。 |

---

## 三、关联文件

- 官网切换条与卡片文案：[components/site/site-home-copy.ts](../components/site/site-home-copy.ts)
- 全系列 App 共用清单真源：[data/sibling-apps/apps.json](../data/sibling-apps/apps.json)（修改后运行 `bash scripts/upload-sibling-apps.sh` 同步至 R2 `askbible-media/sibling-apps/apps.json`）
- 寻到中文产品名真源：[lib/askbible-product-name.ts](../lib/askbible-product-name.ts)
