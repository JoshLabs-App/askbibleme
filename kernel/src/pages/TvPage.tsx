import { useEffect, useState } from "react";
import type { AudioStateSnapshot } from "../bridge/contracts";
import { platformBridge } from "../bridge/platform-adapter";
import { resolveR2MediaUrl } from "../bridge/web-fallback";
import { SfIcon } from "../components/SfIcons";
import { GOLDEN_VERSES, NATURE_SCENES } from "./HomePage";

/**
 * `/tv` 客厅电视 10 英尺安静模式（支持遥控器方向键切换金句/场景、确定键播放安静背景乐）
 */
export default function TvPage({
  audioState,
  onExit,
}: {
  audioState: AudioStateSnapshot | null;
  onExit: () => void;
}) {
  const [verseIdx, setVerseIdx] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);

  const verse = GOLDEN_VERSES[verseIdx];
  const scene = NATURE_SCENES[sceneIdx];
  const musicPlaying = Boolean(audioState?.music.isPlaying);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVerseIdx((prev) => (prev + 1) % GOLDEN_VERSES.length);
    }, 28000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const hideTimer = window.setTimeout(() => setControlsVisible(false), 10000);
    return () => window.clearTimeout(hideTimer);
  }, [controlsVisible, verseIdx, sceneIdx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      setControlsVisible(true);
      if (e.key === "ArrowRight") {
        setVerseIdx((prev) => (prev + 1) % GOLDEN_VERSES.length);
      } else if (e.key === "ArrowLeft") {
        setVerseIdx((prev) => (prev - 1 + GOLDEN_VERSES.length) % GOLDEN_VERSES.length);
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        setSceneIdx((prev) => (prev + 1) % NATURE_SCENES.length);
      } else if (e.key === "Enter" || e.key === " ") {
        void platformBridge.call("audio.intent", {
          stream: "music",
          action: musicPlaying ? "pause" : "play",
          payload: { albumId: "quiet" },
          origin: "tv-remote",
        });
      } else if (e.key === "Escape") {
        onExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [musicPlaying, onExit]);

  return (
    <div
      className="ab-nature-stage"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        borderRadius: 0,
        minHeight: "100dvh",
        padding: "40px 56px",
      }}
      onMouseMove={() => setControlsVisible(true)}
      onClick={() => setControlsVisible(true)}
    >
      <video
        key={scene.id}
        className="ab-nature-video"
        src={resolveR2MediaUrl(scene.videoKey)}
        poster={resolveR2MediaUrl(scene.posterKey)}
        autoPlay
        loop
        muted
        playsInline
      />
      <div className="ab-nature-overlay" />

      <div
        className="ab-nature-content"
        style={{ opacity: controlsVisible ? 1 : 0, transition: "opacity 0.4s ease" }}
      >
        <div className="ab-row-between">
          <button type="button" className="ab-stage-pill" onClick={onExit}>
            <SfIcon name="chevron-left" size={16} />
            <span>返回 AskBible.me</span>
          </button>
          <div className="ab-row" style={{ gap: 10 }}>
            <button
              type="button"
              className="ab-stage-pill"
              onClick={() => setSceneIdx((p) => (p + 1) % NATURE_SCENES.length)}
            >
              <span>场景 · {scene.title}</span>
            </button>
            <button
              type="button"
              className="ab-stage-pill"
              onClick={() =>
                void platformBridge.call("audio.intent", {
                  stream: "music",
                  action: musicPlaying ? "pause" : "play",
                  payload: { albumId: "quiet" },
                  origin: "tv-music-btn",
                })
              }
            >
              <SfIcon name={musicPlaying ? "pause" : "music"} size={15} />
              <span>{musicPlaying ? "暂停安静乐" : "播放安静乐"}</span>
            </button>
          </div>
        </div>
      </div>

      <div
        className="ab-nature-content"
        style={{ margin: "auto", maxWidth: 960, textAlign: "center", alignItems: "center" }}
      >
        <p
          className="ab-stage-verse-text"
          style={{ fontSize: "clamp(26px, 3.8vw, 46px)", lineHeight: 1.6 }}
        >
          {verse.text}
        </p>
        <div className="ab-stage-verse-ref" style={{ fontSize: 20 }}>
          {verse.ref}
        </div>
      </div>

      <div
        className="ab-nature-content"
        style={{
          opacity: controlsVisible ? 0.82 : 0,
          transition: "opacity 0.4s ease",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 13 }}>
          左右方向键换金句 · 上下方向键换自然场景 · 确定键开关安静背景乐
        </span>
      </div>
    </div>
  );
}
