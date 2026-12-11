# 复兴堂潮语全本圣经朗读 → 逐章音频 + 逐节时间轴 + TTS 训练集

来源：YouTube「复兴堂潮语崇拜 Revival Center Church Teochew Ministry」
（`UCf0Zgi4COKmH9h-Ux3pd2Dw`）66 个「潮语（旧约）圣经朗读」视频，一卷一个，和合本，共 92.27 小时。
2026-12-11 跑完（D-375）。**未接入网站、未部署**，接不接见 `docs/OPEN-ITEMS.md` O-77。

## 产出在哪

| 产出 | 位置 | 说明 |
|---|---|---|
| 原始音频 + info json | `~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang/raw/` | `{youtubeId}.webm`（opus）4.8GB，不删 |
| 逐章音频 | `…/fuxingtang/chapters/{BOOK}-{章}.mp3` | 1189 个，24kHz 单声道 64kbps，2.5GB，不入库 |
| **产出 A** 逐节时间轴 | 仓库 `data/bible/verse-timings-teochew-fxt/{BOOK}-{章}.json` | 格式同 `public/verse-timings/teochew-nt/`：`[{verse,start,end}]`，相对章 mp3 起点 |
| 产出 A 清单 | 仓库 `data/bible/teochew-fxt-audio-manifest.json` | 每章 YouTube id、在视频里的 offset、时长、朗读者；`lowConfidenceVerses` 701 条 |
| **产出 B** 逐节 flac | `…/fuxingtang/verses/{BOOK}-{章}_{节}.flac` | 31100 个，24kHz 单声道 16bit，首尾静音已裁，7.1GB |
| 产出 B 清单 | `…/verses/metadata.jsonl`（全部，带 speaker / flagged / why）、`…/verses/train_raw.jsonl`（训练用，格式同上级 `train_raw.jsonl`：audio/text/ref_audio + speaker） | 训练集 29615 节 82.7h |
| 参考音 | `…/fuxingtang/ref/ref_{A_ot,B_ntLinYuexi,C_psaPro}.wav` + `refs.json` | 每位朗读者一条 6–9 秒 |

文字：`data/bible/uploads/cuv-simp.json`（和合本简体），去掉〔…〕小注和引号；每章前加「书名第X章/篇」作为第 0 节一起对齐，输出里不含第 0 节。

## 结果

- **章数核对**：66 卷 1189 章、31100 节，全部与和合本（cuv-simp）一致。
- 视频说明里的章节时间有问题的（已自动处理）：
  - 诗篇按每 3 篇一个标记（50 个）；俄巴底亚、犹大、腓利门、约翰二/三书没有章标记（单章，整段）。
  - 时间倒退的笔误：以西结书 33 章（02:29:34）、约伯记 3 章、申命记 33 章。
  - 超出视频长度：撒母耳记下 24 章（02:28:45，视频只有 2:14:17）。
  - 按章字数估算语速明显不对、已丢弃的标记：约伯记 4、出埃及记 11、约书亚记 13、希伯来书 5 章。
  - 丢掉标记后相邻章合成一个对齐单元，章边界由对齐结果推出。
- **朗读者**（ECAPA 声纹，每单元 1 节共 1069 段聚类，卷内无离群）：3 位。
  - A：旧约 37 卷（除诗篇、箴言），音高中位约 160Hz（男女未人工确认）。
  - B：新约 27 卷，视频说明写明「林悦禧女士朗读」，约 198Hz。
  - C：诗篇 + 箴言，约 246Hz（女声）。
- **口音**：频道和视频说明没有写地区，网上也查不到这间「复兴堂」在哪；工具判断不了潮州话片区（潮州 / 汕头 / 揭阳 / 海外），需要人耳听样本确认。
- **对齐质量**：
  - 边界离停顿：以西结书 1–2 章试跑，节边界 84% 在停顿 0.3s 内、100% 在 0.7s 内；全量组装时再吸附到 ±0.8s 内最近停顿中点。
  - 转写抽查（turbo 转写每节音频，看转写最像本节还是前/后节）：随机 130 节里能判定的 86 节，85 节（99%）最像本节；方法分歧大的单元里抽 80 节，可判定的 49 节，48 节（98%）对。两节错的是相邻节文字很像（撒上 5:5、诗 66:18）。
  - 停顿+字数动态规划做对照，准确率只有 95% / 69%，所以只当后备。
- **可疑节 701 / 31100（2.3%）**，已在清单里标出、不进训练集：
  - 起点不在停顿附近 382；
  - 低置信 202：申 9–10、书 12–14、诗 94–99 三个单元的录音里有文本外内容（多半是重复读了一段，多出 100–320 秒）。stable-ts 各种设置都在同一位置提前结束，这三段改用「整段转写定位 + 停顿吸附」；
  - 过短 61；语速异常（0.5–2 倍以外）约 230；过长 4。

## 怎么重跑（脚本都在本目录，路径写死在 `~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang/`）

1. `download.sh`：yt-dlp `-f ba` + info json，`--download-archive` 断点续传，失败最多重试 8 轮。
2. `parse_chapters.py`：解析说明里的「►内容纲要」→ `work/marks.json`，列出章数不符的卷。
3. `make_units.py`（Mac，只用 ffmpeg + numpy）：标记吸附静音，去掉倒退 / 越界 / 语速离群的标记，切 16k 单元 flac + 文本。`pipe.sh` 是边下边切边推到 DELL 的循环。
4. `align_units.py`（DELL `ssh win2`，RTX 3050）：直接加载仓库 `scripts/whisper-verse-align.py`，用和众生命堂新约时间轴（`generate-teochew-nt-verse-timings.mjs`）同一套 stable-ts `small` 强制对齐和字符映射，约 50 倍实时。
5. 检查「尾部还有人声 / 零长节」的单元：先 `merge_units.py` 和下一单元合并重对齐（修好 1CO、AMO、DEU 14、ZEP），仍不行的用 `transcribe_units.py` + `lowconf.json`。
6. `assemble.py`（Mac）：边界吸附停顿 → 切章 mp3 → 产出 A json → 产出 B flac；标出可疑节。
7. 抽查：`qa_spk.py`（DELL：ECAPA 声纹 + turbo 转写），`agree_all.py` / `dp_align.py`（对照）。

坑：
- Windows 上 ssh 起的进程随会话退出被杀，要用 `schtasks /create … /run`；
- `pip install speechbrain openai-whisper` 会把 CUDA 版 torch 换成 CPU 版，装完要强制装回 `torch==2.5.1 --index-url …/cu121`；
- speechbrain 在 Windows 要 `LocalStrategy.COPY`（没有建软链权限）；
- Windows 控制台打印中文要 `PYTHONIOENCODING=utf-8`。
