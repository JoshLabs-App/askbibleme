import { useMemo, useState } from "react";
import type { AudioStateSnapshot } from "../bridge/contracts";
import { isNativeShell, platformBridge } from "../bridge/platform-adapter";
import { resolveR2MediaUrl } from "../bridge/web-fallback";
import { SfIcon } from "../components/SfIcons";
import { renderVerseBookmarkDataUrl } from "../reader/bookmark-card";

export interface HomePageProps {
  audioState: AudioStateSnapshot | null;
  onOpenReader: (bookId: string, chapter: number) => void;
  onNavigate: (path: string) => void;
}

export const NATURE_SCENES = [
  {
    id: "alpine-lake",
    title: "雪山湖",
    videoKey: "nature/uploads/9a090c2be6a34caa9536861005726781-720.mp4",
    posterKey: "nature/preview-posters/9a090c2be6a34caa9536861005726781.jpg",
  },
  {
    id: "cloud-sea",
    title: "云海",
    videoKey: "nature/uploads/005ff1000c2046e2af6055b0d0d78792-720.mp4",
    posterKey: "nature/preview-posters/005ff1000c2046e2af6055b0d0d78792.jpg",
  },
  {
    id: "mountain-ridges",
    title: "层峦",
    videoKey: "nature/uploads/3adc833b30b4495fb8c46a48cc11afe9-720.mp4",
    posterKey: "nature/preview-posters/3adc833b30b4495fb8c46a48cc11afe9.jpg",
  },
  {
    id: "morning-light",
    title: "晨光",
    videoKey: "nature/uploads/0b288d8250b2460788fd0f0e2efa828d-720.mp4",
    posterKey: "nature/preview-posters/0b288d8250b2460788fd0f0e2efa828d.jpg",
  },
  {
    id: "misty-woods",
    title: "雾林",
    videoKey: "nature/uploads/3f24c668f5eb4be889950a7874a2464d-720.mp4",
    posterKey: "nature/preview-posters/3f24c668f5eb4be889950a7874a2464d.jpg",
  },
  {
    id: "rain-window",
    title: "雨窗",
    videoKey: "nature/uploads/3736d8d552da45de84099a78ad8cc3eb-720.mp4",
    posterKey: "nature/preview-posters/3736d8d552da45de84099a78ad8cc3eb.jpg",
  },
] as const;

export const GOLDEN_VERSES = [
  { ref: "诗篇 23:1-2", bookId: "PSA", chapter: 23, text: "耶和华是我的牧者，我必不致缺乏。他使我躺卧在青草地上，领我在可安歇的水边。" },
  { ref: "约翰福音 1:4-5", bookId: "JHN", chapter: 1, text: "生命在他里头，这生命就是人的光。光照在黑暗里，黑暗却不接受光。" },
  { ref: "以赛亚书 30:15", bookId: "ISA", chapter: 30, text: "你们得救在乎归回安息，你们得力在乎平静安稳。" },
  { ref: "马太福音 11:28", bookId: "MAT", chapter: 11, text: "凡劳苦担重担的人，可以到我这里来，我就使你们得安息。" },
  { ref: "诗篇 46:10", bookId: "PSA", chapter: 46, text: "你们要休息，要知道我是神！" },
  { ref: "约翰福音 14:27", bookId: "JHN", chapter: 14, text: "我留下平安给你们，我将我的平安赐给你们。我所赐的，不像世人所赐的。你们心里不要忧愁，也不要胆怯。" },
  { ref: "腓立比书 4:6-7", bookId: "PHP", chapter: 4, text: "应当一无挂虑，只要凡事借着祷告、祈求和感谢，将你们所要的告诉神。神所赐出人意外的平安，必在基督耶稣里保守你们的心怀意念。" },
  { ref: "诗篇 119:105", bookId: "PSA", chapter: 119, text: "你的话是我脚前的灯，是我路上的光。" },
  { ref: "耶利米哀歌 3:22-23", bookId: "LAM", chapter: 3, text: "我们不致消灭，是出于耶和华诸般的慈爱，是因他的怜悯不致断绝。每早晨这都是新的，你的诚实极其广大！" },
  { ref: "罗马书 8:38-39", bookId: "ROM", chapter: 8, text: "无论是死，是生，是天使，是掌权的，是有能的，是现在的事，是将来的事，都不能叫我们与神的爱隔绝。" },
] as const;

function dayOfYearIndex(len: number): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const day = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  return Math.abs(day) % len;
}

export default function HomePage({ audioState, onOpenReader, onNavigate }: HomePageProps) {
  const isNative = isNativeShell();
  const [sceneIdx, setSceneIdx] = useState<number>(() => dayOfYearIndex(NATURE_SCENES.length));
  const [verseIdx, setVerseIdx] = useState<number>(() => dayOfYearIndex(GOLDEN_VERSES.length));
  const [useFallbackVideo, setUseFallbackVideo] = useState(false);
  const [toast, setToast] = useState("");

  const scene = NATURE_SCENES[sceneIdx];
  const verse = GOLDEN_VERSES[verseIdx];
  const musicPlaying = Boolean(audioState?.music.isPlaying);

  const videoUrl = useMemo(
    () => resolveR2MediaUrl(scene.videoKey, useFallbackVideo),
    [scene.videoKey, useFallbackVideo],
  );
  const posterUrl = useMemo(
    () => resolveR2MediaUrl(scene.posterKey, useFallbackVideo),
    [scene.posterKey, useFallbackVideo],
  );

  async function toggleQuietMusic() {
    await platformBridge.call("shell.haptic", { style: "light" });
    await platformBridge.call("audio.intent", {
      stream: "music",
      action: musicPlaying ? "pause" : "play",
      payload: { albumId: "quiet" },
      origin: "home-quiet-music",
    });
  }

  async function shareVerse() {
    await platformBridge.call("shell.haptic", { style: "light" });
    const dataUrl = renderVerseBookmarkDataUrl(verse.ref, verse.text);
    const res = await platformBridge.call("sys.shareImage", {
      dataUrl,
      text: `${verse.text}\n—— ${verse.ref}（AskBible.me）`,
    });
    setToast(res.method === "clipboard" ? "金句已复制" : "已打开分享");
    window.setTimeout(() => setToast(""), 2200);
  }

  return (
    <div className="ab-stack">
      {/* D-39 首页打开零打扰：仅保留自然场景 + 金句 + 安静音乐控制 */}
      <section className="ab-nature-stage" aria-label="每日安静经文场景">
        <video
          key={videoUrl}
          className="ab-nature-video"
          src={videoUrl}
          poster={posterUrl}
          autoPlay
          loop
          muted
          playsInline
          onError={() => {
            if (!useFallbackVideo) setUseFallbackVideo(true);
          }}
        />
        <div className="ab-nature-overlay" />

        <div className="ab-nature-content">
          <div className="ab-row-between">
            <button
              type="button"
              className="ab-stage-pill"
              onClick={() => {
                void platformBridge.call("shell.haptic", { style: "light" });
                setSceneIdx((prev) => (prev + 1) % NATURE_SCENES.length);
                setUseFallbackVideo(false);
              }}
            >
              <SfIcon name="sparkles" size={14} />
              <span>场景 · {scene.title}</span>
            </button>

            <div className="ab-row" style={{ gap: 8 }}>
              <button
                type="button"
                className="ab-stage-pill"
                onClick={() => void toggleQuietMusic()}
              >
                <SfIcon name={musicPlaying ? "pause" : "music"} size={14} />
                <span>{musicPlaying ? "暂停安静乐" : "安静背景乐"}</span>
              </button>
              {!isNative && (
                <button
                  type="button"
                  className="ab-stage-pill"
                  aria-label="电视全屏安静模式"
                  title="电视全屏安静模式"
                  onClick={() => onNavigate("/tv")}
                >
                  <SfIcon name="tv" size={14} />
                </button>
              )}
            </div>
          </div>
          {toast && (
            <div style={{ alignSelf: "flex-start" }}>
              <span className="ab-stage-pill">{toast}</span>
            </div>
          )}
        </div>

        <div className="ab-nature-content" style={{ marginTop: "auto", paddingTop: 48 }}>
          <blockquote style={{ margin: 0 }}>
            <p className="ab-stage-verse-text">{verse.text}</p>
          </blockquote>

          <div className="ab-row-between" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="ab-btn-ghost"
              style={{ padding: 0, color: "inherit" }}
              onClick={() => onOpenReader(verse.bookId, verse.chapter)}
            >
              <span className="ab-stage-verse-ref">{verse.ref}</span>
            </button>

            <div className="ab-row" style={{ gap: 8 }}>
              <button
                type="button"
                className="ab-stage-pill"
                aria-label="切换另一句金句"
                onClick={() => {
                  void platformBridge.call("shell.haptic", { style: "light" });
                  setVerseIdx((prev) => (prev + 1) % GOLDEN_VERSES.length);
                }}
              >
                <SfIcon name="refresh" size={14} />
                <span>换一句</span>
              </button>
              <button
                type="button"
                className="ab-stage-pill"
                onClick={() => void shareVerse()}
              >
                <SfIcon name="share" size={14} />
                <span>分享</span>
              </button>
              <button
                type="button"
                className="ab-stage-pill"
                onClick={() => onOpenReader(verse.bookId, verse.chapter)}
              >
                <SfIcon name="book-open" size={14} />
                <span>进入本章</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Web 官网访客下方提供干净的产品下载与同系列工具入口（D-38 / D-42） */}
      {!isNative && (
        <section className="ab-card ab-stack">
          <div className="ab-row-between">
            <div>
              <h2 className="ab-card-title" style={{ margin: 0 }}>
                一个安静回到经文的入口
              </h2>
              <div className="ab-card-meta">
                支持 Web 离线安装、iOS、Android 与电视大屏 · 免费使用
              </div>
            </div>
            <button
              type="button"
              className="ab-btn ab-btn-primary"
              onClick={() => onNavigate("/app")}
            >
              <SfIcon name="download" size={14} />
              <span>下载客户端</span>
            </button>
          </div>

          <hr className="ab-divider" style={{ margin: "2px 0" }} />

          <div className="ab-grid-2">
            <a
              href="https://td.askbible.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-list-row"
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>听到 · TingDao</div>
                <div className="ab-card-meta">安静听道与逐章释经讲道归档</div>
              </div>
              <SfIcon name="chevron-right" size={15} />
            </a>

            <a
              href="https://cd.askbible.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-list-row"
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>查到 · ChaDao</div>
                <div className="ab-card-meta">归纳式研经提问 · 工具只做参考，理念与方法全部公开</div>
              </div>
              <SfIcon name="chevron-right" size={15} />
            </a>

            <a
              href="https://tovcore.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="ab-list-row"
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>诗歌 · TovCore</div>
                <div className="ab-card-meta">经典赞美诗与敬拜诗歌伴奏</div>
              </div>
              <SfIcon name="chevron-right" size={15} />
            </a>

            <button
              type="button"
              className="ab-list-row ab-card-btn"
              onClick={() => onNavigate("/privacy")}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>隐私说明与联系我们</div>
                <div className="ab-card-meta">hello@askbible.me</div>
              </div>
              <SfIcon name="chevron-right" size={15} />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
