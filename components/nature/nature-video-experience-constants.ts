
/**
 * 停留后再挂 `<video>` 解码（非「切换」时刻）。
 * 有首图时：揭晓 = 本延迟 + {@link INTRO_REVEAL_MIN_DELAY_MS} + 整段缓冲完成；弱网多停静图。
 */
export const NATURE_SCENE_DWELL_MS = 3000;

/** 无滚动：先整体 `scale`；仍超出带区时再收紧行数（`line-clamp`）并二次压缩 */
export const NATURE_VERSE_FIT_COMPRESS_MIN = 0.06;


/** 背景视频槽：与滚动区 `canvas` 对齐；flex 填满顶栏以下区域 */
export const NATURE_VIDEO_STAGE_FRAME =
  "relative z-[1] flex min-h-0 w-full flex-1 overflow-hidden bg-canvas transform-gpu";

/** 与背景 `<video>` 同定位；竖屏贴左 cover，见 `nature-home-portrait-pan.css` */
export const NATURE_BG_COVER_MEDIA =
  "nature-bg-cover-media absolute top-1/2 h-full min-h-full w-full min-w-full object-cover";

/** 有首图时：至少停留静图此时长，且视频完全载入后，才淡出静图露出 `<video>` */
export const INTRO_REVEAL_MIN_DELAY_MS = 5000;

/** 流式揭晓：整段循环影片已缓冲就绪 */
export function isNatureVideoFullyLoaded(v: HTMLVideoElement): boolean {
  if (v.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return false;
  const dur = v.duration;
  if (!Number.isFinite(dur) || dur <= 0) return false;
  try {
    const ranges = v.buffered;
    if (ranges.length === 0) return false;
    return ranges.end(ranges.length - 1) >= dur - 0.2;
  } catch {
    return false;
  }
}

/** 静图阶段：超过揭晓最短等待后再提示加载慢 */
export const SLOW_INTRO_HINT_DELAY_MS = INTRO_REVEAL_MIN_DELAY_MS + 2500;
/** 播放中 rebuffer 稍候再提示，避免闪一下 */
export const PLAYBACK_WAIT_HINT_DELAY_MS = 2800;

/** 首页闲置收起（D-28）：设置簇收起后再等这么久，底栏藏起、常用键压淡（iOS toolsAutoCloseNs 同值） */
export const HOME_CHROME_AUTO_HIDE_MS = 7000;
