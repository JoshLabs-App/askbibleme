/** 0..1 归一化 RGB 浮点色值，严禁在业务/引擎中使用硬编码 hex/rgb 字符串 */
export type RgbVec3 = readonly [number, number, number];

/** 归一化 2D 点坐标（x: 0..1 左→右，y: 0..1 上→下） */
export type NormPoint = readonly [number, number];

export type SceneFxPresetId =
  | "snow-lake"
  | "rain-night"
  | "cloud-sea"
  | "layered-peaks"
  | "morning-light"
  | "misty-forest"
  | "rain-window"
  | "morning-read"
  | "dusk-lake";

export type SteamEmitterSpec = {
  x: number;
  y: number;
  halfWidth: number;
  riseHeight: number;
  phase: number;
  strength: number;
  color: RgbVec3;
};

export type GlowPointSpec = {
  x: number;
  y: number;
  /** 椭圆纵横拉伸（>1 表示纵向偏窄的火苗/灯笼感） */
  aspectY: number;
  /** 指数衰减系数，越大光斑越紧凑 */
  falloff: number;
  amplitude: number;
  freq: number;
  phase: number;
  color: RgbVec3;
};

export type WaterSpec = {
  kind: "lake" | "river";
  /** 分段水岸线（按 x 升序），river 模式可省略 */
  shoreLine?: readonly NormPoint[];
  /** river 模式的垂直生效区间 [yMin, yMax] */
  yBand?: readonly [number, number];
  /** 水平阵风/波纹置换幅度 */
  ampX: number;
  /** 垂直置换幅度 */
  ampY: number;
  /** 是否叠加微弱云影联动呼吸与碎银微粼 */
  glint: boolean;
  /** 是否偶发极淡同心微涟 */
  occasionalRings: boolean;
};

export type SkySpec = {
  /** 分段山脊保护线（按 x 升序），仅对线以上生效 */
  ridgeLine: readonly NormPoint[];
  /** 可选水平生效范围（例如室内窗户仅右侧有天空） */
  xMin?: number;
  xMax?: number;
  /** 原图白云 Flow-Map 流速 */
  flowSpeed: number;
  /** 原图白云最大漂移幅度 */
  flowDrift: number;
  /** 透视体积薄云强度（0 表示关闭叠加，仅流原云） */
  cloudAlpha: number;
  /** 云流主速度（x, y） */
  cloudVelocity: readonly [number, number];
  /** 向阳面云色与阴影面云色 */
  litColor: RgbVec3;
  shadowColor: RgbVec3;
  /** 最高生效 y 下界 */
  maxY: number;
  /** 远方左→右多变飞鸟（默认仅山谷全景图开启） */
  birds?: boolean;
};

export type MistLayerSpec = {
  yMin: number;
  yMax: number;
  xMin: number;
  xMax: number;
  speedX: number;
  speedY: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  /** 可选对底图该雾/云海区域施加双相位缓慢平流幅度 */
  flowDrift?: number;
  /** 烟雾域扭曲强度（0 表示关闭；0.25~0.45 呈现丝缕卷涌烟雾） */
  warp?: number;
  /** 雾团显影阈值 [low, high]，默认 [0.38, 0.74] */
  contrast?: readonly [number, number];
  /** 混合模式，默认 "mix"；"screen" 更通透发亮 */
  blend?: "mix" | "screen";
  /** 可选雾谷微影色与强度，用于在浅色底图上拉开烟雾纵深层次 */
  shadowColor?: RgbVec3;
  shadowAlpha?: number;
  color: RgbVec3;
};

export type RainStreaksSpec = {
  alpha: number;
  speed: number;
  slant: number;
  color: RgbVec3;
};

export type SunRaysSpec = {
  anchorX: number;
  anchorY: number;
  /** 投射主方向角度（弧度，0 为向右，PI/2 为向下） */
  dirRad: number;
  spreadRad: number;
  alpha: number;
  /** 可选对底图该雾/云海区域施加双相位缓慢平流幅度 */
  flowDrift?: number;
  color: RgbVec3;
};

export type DustSpec = {
  xMin: number;
  yMax: number;
  alpha: number;
  /** 可选对底图该雾/云海区域施加双相位缓慢平流幅度 */
  flowDrift?: number;
  color: RgbVec3;
};

export type FoliageZoneSpec = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  anchorX: number;
  anchorY: number;
  amp: number;
  freq: number;
  phase: number;
};

export type GlassMaskSpec = {
  /** 左侧遮挡折线（如窗帘/窗框/台灯）[(y, xMin), ...] 按 y 升序 */
  leftEdgeByY: readonly NormPoint[];
  /** 底部遮挡折线（如桌面/毛毯/窗台）[(x, yMax), ...] 按 x 升序 */
  bottomEdgeByX: readonly NormPoint[];
};

export type SceneFxPreset = {
  id: SceneFxPresetId;
  targetFps?: number;
  steam?: readonly SteamEmitterSpec[];
  glows?: readonly GlowPointSpec[];
  water?: WaterSpec;
  sky?: SkySpec;
  mist?: readonly MistLayerSpec[];
  rainStreaks?: RainStreaksSpec;
  sunRays?: SunRaysSpec;
  dust?: DustSpec;
  foliage?: readonly FoliageZoneSpec[];
  glassMask?: GlassMaskSpec;
};

export type SceneFxControllerOptions = {
  stillSrc: string;
  presetId: SceneFxPresetId;
  intensity?: number;
  speed?: number;
  onReady?: () => void;
  onFallback?: (reason: string) => void;
};

export type SceneFxController = {
  setActive: (active: boolean) => void;
  updateScene: (stillSrc: string, presetId: SceneFxPresetId) => void;
  destroy: () => void;
};
