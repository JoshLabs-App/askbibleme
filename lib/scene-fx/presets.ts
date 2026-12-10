import type { SceneFxPreset, SceneFxPresetId } from "./types";

/**
 * 9 个首页自然场景的声明式微动效预设：
 * - 所有坐标均基于原图左上 (0,0) -> 右下 (1,1) 归一化测绘；
 * - 颜色全部使用 [r, g, b] 浮点元组，遵守零硬编码色值门禁；
 * - 雨景严禁使用玻璃雨滴，仅保留窗外斜细雨丝、远雾、河面柔波与室内暖光热气。
 */
export const SCENE_FX_PRESETS: Record<SceneFxPresetId, SceneFxPreset> = {
  "snow-lake": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "snow-lake",
    targetFps: 24,
    sky: {
      // 山脊线整体上抬并在山顶上方留余量：原线压到左侧雪峰顶，云流画到山顶上看起来「山顶在飘」（JOSHUA 2026-12-10）
      ridgeLine: [
        [0.0, 0.07],
        [0.06, 0.12],
        [0.12, 0.18],
        [0.18, 0.24],
        [0.26, 0.34],
        [0.34, 0.44],
        [0.49, 0.54],
        [0.64, 0.53],
        [0.77, 0.47],
        [0.88, 0.5],
        [1.0, 0.48],
      ],
      flowSpeed: 0.1312,
      flowDrift: 0.0672,
      cloudAlpha: 0.4,
      cloudVelocity: [-0.1152, -0.1408],
      litColor: [1.0, 0.99, 0.975],
      shadowColor: [0.66, 0.79, 0.92],
      maxY: 0.58,
      birds: true,
    },
    water: {
      kind: "lake",
      shoreLine: [
        [0.0, 0.752],
        [0.28, 0.728],
        [0.47, 0.706],
        [0.84, 0.706],
        [0.9, 0.71],
        [1.0, 0.712],
      ],
      ampX: 0.0065,
      ampY: 0.0018,
      glint: true,
      occasionalRings: true,
    },
  },

  "morning-read": {
    id: "morning-read",
    targetFps: 24,
    // 晨读：窗外几乎没有天空，原流云压到室内白墙与高楼上，整段关掉（JOSHUA 2026-12-10）
    steam: [
      {
        x: 0.262,
        y: 0.595,
        halfWidth: 0.044,
        riseHeight: 0.3,
        phase: 1.7,
        strength: 0.62,
        color: [1.0, 0.995, 0.97],
      },
      {
        x: 0.728,
        y: 0.616,
        halfWidth: 0.04,
        riseHeight: 0.27,
        phase: 7.3,
        strength: 0.56,
        color: [1.0, 0.995, 0.97],
      },
    ],
    glows: [
      {
        x: 0.838,
        y: 0.703,
        aspectY: 1.65,
        falloff: 1700,
        amplitude: 0.045,
        freq: 1.9,
        phase: 0.0,
        color: [1.0, 0.76, 0.42],
      },
      {
        x: 0.097,
        y: 0.312,
        aspectY: 1.65,
        falloff: 3200,
        amplitude: 0.032,
        freq: 1.7,
        phase: 2.5,
        color: [1.0, 0.78, 0.46],
      },
      {
        x: 0.5,
        y: 0.36,
        aspectY: 0.9,
        falloff: 14,
        amplitude: 0.034,
        freq: 0.55,
        phase: 0.7,
        color: [1.0, 0.96, 0.86],
      },
    ],
    dust: {
      xMin: 0.25,
      yMax: 0.66,
      alpha: 0.095,
      color: [1.0, 0.96, 0.86],
    },
  },

  "rain-night": {
    id: "rain-night",
    targetFps: 24,
    glassMask: {
      leftEdgeByY: [
        [0.0, 0.155],
        [0.48, 0.145],
        [0.64, 0.175],
        [0.8, 0.235],
        [1.0, 0.245],
      ],
      bottomEdgeByX: [
        [0.0, 0.798],
        [0.24, 0.798],
        [0.5, 0.798],
        [0.78, 0.862],
        [1.0, 0.892],
      ],
    },
    water: {
      kind: "river",
      yBand: [0.53, 0.64],
      ampX: 0.0056,
      ampY: 0.0016,
      glint: false,
      occasionalRings: false,
    },
    // 雨丝与杯口热气加强：原值在深色画面上几乎看不见（JOSHUA 2026-12-10「没看到咖啡杯有烟气，外面有雨」）
    rainStreaks: {
      alpha: 0.15,
      speed: 5.5,
      slant: 2.4,
      color: [0.68, 0.78, 0.9],
    },
    glows: [
      {
        x: 0.846,
        y: 0.3,
        aspectY: 1.45,
        falloff: 280,
        amplitude: 0.048,
        freq: 1.3,
        phase: 0.4,
        color: [1.0, 0.8, 0.46],
      },
      {
        x: 0.09,
        y: 0.57,
        aspectY: 1.35,
        falloff: 120,
        amplitude: 0.055,
        freq: 1.15,
        phase: 1.2,
        color: [1.0, 0.78, 0.48],
      },
    ],
    steam: [
      {
        x: 0.168,
        y: 0.806,
        halfWidth: 0.02,
        riseHeight: 0.17,
        phase: 4.1,
        strength: 0.34,
        color: [0.94, 0.91, 0.86],
      },
    ],
  },

  "rain-window": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "rain-window",
    targetFps: 24,
    glassMask: {
      leftEdgeByY: [
        [0.0, 0.098],
        [1.0, 0.098],
      ],
      bottomEdgeByX: [
        [0.0, 0.675],
        [0.26, 0.675],
        [0.455, 0.775],
        [1.0, 0.862],
      ],
    },
    mist: [
      {
        xMin: 0.1,
        xMax: 1.0,
        yMin: 0.14,
        yMax: 0.76,
        speedX: -0.06,
        speedY: 0.012,
        scaleX: 1.8,
        scaleY: 2.8,
        // 雨窗本身雾蒙蒙，再加雾就像起烟（JOSHUA 2026-12-10「烟太多了」），降到比原来 0.15 还淡
        alpha: 0.11,
        color: [0.76, 0.82, 0.85],
      },
    ],
    rainStreaks: {
      alpha: 0.062,
      speed: 5.8,
      slant: 2.6,
      color: [0.8, 0.86, 0.9],
    },
    glows: [
      {
        x: 0.072,
        y: 0.752,
        aspectY: 1.25,
        falloff: 220,
        amplitude: 0.068,
        freq: 1.8,
        phase: 1.1,
        color: [1.0, 0.74, 0.4],
      },
    ],
    steam: [
      {
        x: 0.145,
        y: 0.812,
        halfWidth: 0.016,
        riseHeight: 0.135,
        phase: 2.3,
        strength: 0.15,
        color: [0.94, 0.93, 0.89],
      },
    ],
  },

  "cloud-sea": {
    id: "cloud-sea",
    targetFps: 24,
    sky: {
      // JOSHUA 2026-12-10 逐场景核对：山脊线抬到山顶上方留余量，亮色山尖不再随云流飘
      ridgeLine: [
        [0, 0.5],
        [0.28, 0.5],
        [0.41, 0.44],
        [0.55, 0.37],
        [0.66, 0.31],
        [0.72, 0.27],
        [0.77, 0.25],
        [0.82, 0.27],
        [0.88, 0.35],
        [1, 0.4],
      ],
      // 云要看得出在动（JOSHUA 2026-12-10「没看到云会动」）：流速、漂移、浓度都加大
      flowSpeed: 0.1,
      flowDrift: 0.05,
      cloudAlpha: 0.38,
      cloudVelocity: [-0.052, -0.028],
      litColor: [0.99, 0.92, 0.94],
      shadowColor: [0.76, 0.75, 0.88],
      maxY: 0.44,
      birds: false,
    },
    mist: [
      {
        xMin: 0.0,
        xMax: 1.0,
        yMin: 0.52,
        yMax: 0.96,
        speedX: -0.09,
        speedY: -0.012,
        scaleX: 1.4,
        scaleY: 2.2,
        alpha: 0.36,
        flowDrift: 0.045,
        color: [0.96, 0.89, 0.92],
      },
      {
        xMin: 0.64,
        xMax: 1.0,
        yMin: 0.46,
        yMax: 0.78,
        speedX: -0.095,
        speedY: 0.025,
        scaleX: 2.1,
        scaleY: 2.6,
        alpha: 0.3,
        flowDrift: 0.036,
        color: [0.88, 0.88, 0.96],
      },
    ],
    glows: [
      {
        x: 0.05,
        y: 0.44,
        aspectY: 0.85,
        falloff: 16,
        amplitude: 0.026,
        freq: 0.45,
        phase: 0.0,
        color: [1.0, 0.78, 0.72],
      },
    ],
  },

  "layered-peaks": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "layered-peaks",
    targetFps: 24,
    sky: {
      // JOSHUA 2026-12-10 逐场景核对：山脊线抬到山顶上方留余量，亮色山尖不再随云流飘
      ridgeLine: [
        [0, 0.62],
        [0.14, 0.59],
        [0.31, 0.56],
        [0.42, 0.47],
        [0.62, 0.54],
        [0.86, 0.53],
        [1, 0.56],
      ],
      flowSpeed: 0.1088,
      flowDrift: 0.0512,
      cloudAlpha: 0.4,
      cloudVelocity: [-0.0832, -0.0288],
      litColor: [1.0, 0.88, 0.74],
      shadowColor: [0.68, 0.62, 0.78],
      maxY: 0.44,
      birds: true,
    },
    mist: [
      {
        xMin: 0.0,
        xMax: 0.86,
        yMin: 0.58,
        yMax: 0.92,
        speedX: -0.0748,
        speedY: 0.006,
        scaleX: 1.5,
        scaleY: 3.2,
        alpha: 0.3,
        flowDrift: 0.0224,
        color: [0.88, 0.78, 0.76],
      },
    ],
    glows: [
      {
        x: 0.02,
        y: 0.48,
        aspectY: 0.9,
        falloff: 14,
        amplitude: 0.042,
        freq: 0.48,
        phase: 0.5,
        color: [1.0, 0.74, 0.44],
      },
    ],
  },

  "morning-light": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "morning-light",
    targetFps: 24,
    sky: {
      // JOSHUA 2026-12-10 逐场景核对：山脊线抬到山顶上方留余量，亮色山尖不再随云流飘
      ridgeLine: [
        [0, 0.5],
        [0.13, 0.48],
        [0.36, 0.52],
        [0.56, 0.5],
        [0.76, 0.55],
        [0.84, 0.5],
        [0.9, 0.49],
        [1, 0.55],
      ],
      flowSpeed: 0.064,
      flowDrift: 0.032,
      cloudAlpha: 0.261,
      cloudVelocity: [-0.0448, -0.0192],
      litColor: [1.0, 0.97, 0.9],
      shadowColor: [0.78, 0.84, 0.92],
      maxY: 0.46,
      birds: false,
    },
    mist: [
      {
        xMin: 0.0,
        xMax: 0.58,
        yMin: 0.64,
        yMax: 0.95,
        speedX: -0.0374,
        speedY: -0.0045,
        scaleX: 1.6,
        scaleY: 2.6,
        alpha: 0.24,
        color: [0.96, 0.94, 0.9],
      },
    ],
    sunRays: {
      anchorX: 0.7,
      anchorY: 0.4,
      dirRad: 2.38,
      spreadRad: 0.55,
      alpha: 0.085,
      color: [1.0, 0.91, 0.7],
    },
    glows: [
      {
        x: 0.7,
        y: 0.4,
        aspectY: 1.0,
        falloff: 32,
        amplitude: 0.042,
        freq: 0.55,
        phase: 0.0,
        color: [1.0, 0.9, 0.68],
      },
    ],
    foliage: [
      {
        xMin: 0.54,
        xMax: 1.0,
        yMin: 0.8,
        yMax: 0.99,
        anchorX: 0.78,
        anchorY: 0.99,
        amp: 0.0022,
        freq: 1.1,
        phase: 0.8,
      },
    ],
  },

  "misty-forest": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "misty-forest",
    targetFps: 24,
    mist: [
      {
        xMin: 0.0,
        xMax: 1.0,
        yMin: 0.36,
        yMax: 1.0,
        speedX: -0.0714,
        speedY: 0.012,
        scaleX: 3.2,
        scaleY: 1.7,
        alpha: 0.38,
        warp: 0.22,
        contrast: [0.46, 0.84],
        blend: "screen",
        color: [0.96, 1.0, 0.98],
        shadowColor: [0.48, 0.68, 0.62],
        shadowAlpha: 0.045,
      },
      {
        xMin: 0.0,
        xMax: 1.0,
        yMin: 0.0,
        yMax: 0.72,
        speedX: -0.0476,
        speedY: 0.0075,
        scaleX: 3.8,
        scaleY: 2.1,
        alpha: 0.27,
        warp: 0.2,
        contrast: [0.5, 0.86],
        blend: "screen",
        color: [0.97, 1.0, 0.99],
      },
    ],
    glows: [
      {
        x: 0.25,
        y: 0.1,
        aspectY: 0.8,
        falloff: 8,
        amplitude: 0.025,
        freq: 0.42,
        phase: 1.3,
        color: [0.92, 0.97, 0.95],
      },
    ],
    foliage: [
      {
        xMin: 0.0,
        xMax: 0.26,
        yMin: 0.12,
        yMax: 0.96,
        anchorX: 0.08,
        anchorY: 0.96,
        amp: 0.0024,
        freq: 0.95,
        phase: 0.2,
      },
      {
        xMin: 0.6,
        xMax: 1.0,
        yMin: 0.6,
        yMax: 1.0,
        anchorX: 0.78,
        anchorY: 0.99,
        amp: 0.002,
        freq: 1.05,
        phase: 2.4,
      },
    ],
  },

  "dusk-lake": {
    // 流云 / 雾气统一加速加浓，看得出在动（JOSHUA 2026-12-10「这些都没有动」）
    id: "dusk-lake",
    targetFps: 24,
    sky: {
      // JOSHUA 2026-12-10 逐场景核对：山脊线抬到山顶上方留余量，亮色山尖不再随云流飘
      ridgeLine: [
        [0, 0.1],
        [0.1, 0.17],
        [0.2, 0.25],
        [0.29, 0.31],
        [0.38, 0.39],
        [0.46, 0.47],
        [0.54, 0.56],
        [0.6, 0.57],
        [0.79, 0.5],
        [1, 0.52],
      ],
      flowSpeed: 0.0704,
      flowDrift: 0.0352,
      cloudAlpha: 0.232,
      cloudVelocity: [-0.048, -0.0352],
      litColor: [0.99, 0.84, 0.88],
      shadowColor: [0.56, 0.6, 0.78],
      maxY: 0.52,
      birds: false,
    },
    water: {
      kind: "lake",
      shoreLine: [
        [0.0, 0.72],
        [0.16, 0.7],
        [0.32, 0.69],
        [0.46, 0.68],
        [0.58, 0.675],
        [0.85, 0.675],
        [1.0, 0.675],
      ],
      ampX: 0.0034,
      ampY: 0.001,
      glint: true,
      occasionalRings: true,
    },
    glows: [
      {
        x: 0.55,
        y: 0.61,
        aspectY: 0.95,
        falloff: 22,
        amplitude: 0.032,
        freq: 0.45,
        phase: 0.6,
        color: [0.98, 0.72, 0.78],
      },
    ],
  },
};

export function getSceneFxPreset(id: string | undefined | null): SceneFxPreset | null {
  if (!id) return null;
  const key = id.trim() as SceneFxPresetId;
  return Object.prototype.hasOwnProperty.call(SCENE_FX_PRESETS, key)
    ? SCENE_FX_PRESETS[key]
    : null;
}
