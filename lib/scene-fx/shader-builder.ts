import type { NormPoint, RgbVec3, SceneFxPreset } from "./types";

function f(n: number): string {
  const s = Number(n.toFixed(5)).toString();
  return s.includes(".") ? s : `${s}.0`;
}

function v3(c: RgbVec3): string {
  return `vec3(${f(c[0])}, ${f(c[1])}, ${f(c[2])})`;
}

/** 将折线点编译为 GLSL ES 1.00 分段线性插值函数 */
function compilePiecewiseFn(fnName: string, pts: readonly NormPoint[]): string {
  if (pts.length === 0) return `float ${fnName}(float x) { return 0.5; }`;
  if (pts.length === 1) return `float ${fnName}(float x) { return ${f(pts[0][1])}; }`;
  const lines: string[] = [`float ${fnName}(float x) {`];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const span = Math.max(0.0001, x1 - x0);
    const cond = i === 0 ? `if (x < ${f(x1)})` : i === pts.length - 2 ? `else` : `else if (x < ${f(x1)})`;
    lines.push(`  ${cond} return mix(${f(y0)}, ${f(y1)}, clamp((x - ${f(x0)}) / ${f(span)}, 0.0, 1.0));`);
  }
  lines.push("}");
  return lines.join("\n");
}

function compileGlassMaskFn(preset: SceneFxPreset): string {
  if (!preset.glassMask) return "";
  return [
    compilePiecewiseFn("glassLeftBound", preset.glassMask.leftEdgeByY),
    compilePiecewiseFn("glassBottomBound", preset.glassMask.bottomEdgeByX),
    `float evalGlassMask(vec2 imgUv) {
      float lb = glassLeftBound(imgUv.y);
      float bb = glassBottomBound(imgUv.x);
      return smoothstep(lb - 0.015, lb + 0.018, imgUv.x) * smoothstep(bb + 0.015, bb - 0.018, imgUv.y);
    }`,
  ].join("\n");
}

function compileSteamHelpers(preset: SceneFxPreset): string {
  if (!preset.steam?.length) return "";
  return `
vec2 evalCupSteam(vec2 imgUv, vec2 cupCenter, float halfWidth, float riseHeight, float phase, float t) {
  float dy = cupCenter.y - imgUv.y;
  if (dy <= 0.0 || dy >= riseHeight) return vec2(0.0);
  float h = dy / riseHeight;
  float rx = halfWidth * mix(0.68, 2.05, pow(h, 0.88));
  float sway1 = sin(t * 0.38 + h * 3.2 + phase) * 0.0055 * h + 0.006 * h * h;
  float sway2 = sin(t * 0.29 - h * 2.6 + phase + 2.1) * 0.0045 * h - 0.004 * h * h;
  float sway3 = sin(t * 0.33 + h * 2.2 + phase + 4.3) * 0.0050 * h + 0.002 * h * h;
  float dx1 = (imgUv.x - (cupCenter.x + sway1)) / rx;
  float dx2 = (imgUv.x - (cupCenter.x + halfWidth * 0.24 + sway2)) / (rx * 1.15);
  float dx3 = (imgUv.x - (cupCenter.x - halfWidth * 0.28 + sway3)) / (rx * 1.12);
  if (min(min(abs(dx1), abs(dx2)), abs(dx3)) >= 1.85) return vec2(0.0);
  float env1 = exp(-dx1 * dx1 * 2.2);
  float env2 = exp(-dx2 * dx2 * 1.9);
  float env3 = exp(-dx3 * dx3 * 1.9);
  float vertEnv = smoothstep(0.0, 0.13, h) * pow(1.0 - h, 1.18);
  float n1 = texture2D(u_noise, vec2(dx1 * 0.12 + phase * 0.17, h * 0.26 - t * 0.042)).r;
  float n2 = texture2D(u_noise, vec2(dx2 * 0.10 + phase * 0.31 + 0.41, h * 0.22 - t * 0.032)).r;
  float n3 = texture2D(u_noise, vec2(dx3 * 0.11 + phase * 0.23 + 0.73, h * 0.24 - t * 0.036)).r;
  float plume1 = env1 * smoothstep(0.22, 0.80, n1);
  float plume2 = env2 * smoothstep(0.26, 0.83, n2) * 0.75;
  float plume3 = env3 * smoothstep(0.26, 0.84, n3) * 0.65;
  float density = clamp(plume1 + plume2 + plume3, 0.0, 1.0) * vertEnv;
  return vec2(density, (n1 - 0.5) * env1 * vertEnv);
}`;
}

function compileBirdHelper(): string {
  return `
float evalBird(vec2 imgUv, vec2 pos, float span, float flapPhase, float glideAmt) {
  vec2 p = (imgUv - pos) / max(0.002, span);
  p.y *= u_imgRes.y / max(1.0, u_imgRes.x);
  if (abs(p.x) > 0.78 || abs(p.y) > 0.60) return 0.0;
  float ax = abs(p.x);
  float wingSpan = 0.52;
  float u = clamp(ax / wingSpan, 0.0, 1.0);
  float flap = sin(flapPhase) * mix(0.24, 0.04, glideAmt);
  float archY = -sin(u * 2.75) * 0.11 + pow(u, 1.45) * flap;
  float distWing = abs(p.y - archY);
  float distBoost = 0.018 * clamp((0.0085 - span) / 0.0055, 0.0, 1.0);
  float wingThick = mix(0.056, 0.018, u) + distBoost;
  float wingMask = smoothstep(wingThick + 0.045, wingThick - 0.012, distWing) * smoothstep(wingSpan + 0.06, wingSpan - 0.04, ax);
  float bodyMask = smoothstep(0.075 + distBoost, 0.024, length(vec2(p.x * 1.05, (p.y + 0.012) * 1.65)));
  return clamp(max(wingMask, bodyMask), 0.0, 1.0);
}

void evalBirdFlock3D(vec2 imgUv, float t, float slotPeriod, float phaseOffset, float seedTag, float forceFirst, inout vec3 col, float skyMask) {
  float timeShifted = t + phaseOffset;
  float cycle = floor(timeShifted / slotPeriod);
  float prog = fract(timeShifted / slotPeriod);
  if (prog >= 0.88) return;
  float appearRnd = hash21(vec2(cycle, seedTag + 0.3));
  float isFirstForced = (forceFirst > 0.5 && cycle < 0.5) ? 1.0 : 0.0;
  if (isFirstForced < 0.5 && appearRnd < 0.25) return;

  float rRoute = hash21(vec2(cycle, seedTag + 1.7));
  float rCount = hash21(vec2(cycle, seedTag + 2.9));
  float rX0 = hash21(vec2(cycle, seedTag + 4.1));
  float rY0 = hash21(vec2(cycle, seedTag + 5.3));
  float rX1 = hash21(vec2(cycle, seedTag + 6.7));
  float rY1 = hash21(vec2(cycle, seedTag + 7.9));
  float rArc = hash21(vec2(cycle, seedTag + 9.1));

  int routeMode = 0;
  if (isFirstForced < 0.5) {
    if (rRoute < 0.28) routeMode = 0;
    else if (rRoute < 0.54) routeMode = 1;
    else if (rRoute < 0.78) routeMode = 2;
    else routeMode = 3;
  }

  float u = prog / 0.88;
  float zStart; float zEnd; vec2 pStart; vec2 pEnd;
  if (routeMode == 0) {
    zStart = mix(1.28, 1.55, rX0); zEnd = mix(3.25, 3.85, rX1);
    pStart = vec2(mix(0.08, 0.20, rX0), mix(0.20, 0.32, rY0));
    pEnd = vec2(mix(0.78, 0.92, rX1), mix(0.34, 0.44, rY1));
  } else if (routeMode == 1) {
    zStart = mix(1.55, 1.85, rX0); zEnd = mix(2.85, 3.35, rX1);
    pStart = vec2(mix(0.06, 0.18, rX0), mix(0.30, 0.42, rY0));
    pEnd = vec2(mix(0.80, 0.96, rX1), mix(0.14, 0.24, rY1));
  } else if (routeMode == 2) {
    zStart = mix(1.45, 1.80, rX0); zEnd = mix(2.70, 3.30, rX1);
    pStart = vec2(mix(0.08, 0.22, rX0), mix(0.15, 0.25, rY0));
    pEnd = vec2(mix(0.80, 0.94, rX1), mix(0.34, 0.44, rY1));
  } else {
    zStart = mix(1.50, 2.00, rX0); zEnd = mix(2.40, 3.10, rX1);
    float yBase = mix(0.22, 0.34, rY0);
    pStart = vec2(mix(0.06, 0.16, rX0), yBase);
    pEnd = vec2(mix(0.82, 0.95, rX1), clamp(yBase + (rY1 - 0.5) * 0.10, 0.16, 0.42));
  }

  float invZ = mix(1.0 / zStart, 1.0 / zEnd, u);
  float leadZ = 1.0 / invZ;
  float tCurve = (invZ - 1.0 / zStart) / max(0.0001, (1.0 / zEnd - 1.0 / zStart));
  if (routeMode == 3) {
    leadZ += sin(u * 3.14159 * 1.5) * 0.25;
    tCurve = mix(tCurve, u, 0.5);
  }
  vec2 leadPos = mix(pStart, pEnd, clamp(tCurve, 0.0, 1.0));
  leadPos.y += (routeMode == 3)
    ? sin(u * 6.28318) * 0.036 * ((rArc >= 0.5) ? 1.0 : -1.0)
    : sin(u * 3.14159) * (rArc - 0.5) * 0.055;

  float visEnv = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.68, u);
  int count = (isFirstForced > 0.5) ? 4 : (1 + int(floor(rCount * 4.99)));
  for (int i = 0; i < 5; i++) {
    if (i >= count) break;
    float fi = float(i);
    float s1 = hash21(vec2(cycle * 7.0 + fi, seedTag + 11.1));
    float s2 = hash21(vec2(cycle * 7.0 + fi, seedTag + 13.7));
    float s3 = hash21(vec2(cycle * 7.0 + fi, seedTag + 17.3));
    vec3 off3 = (i == 0) ? vec3(0.0) : vec3(-(0.018 + 0.022 * fi * (0.6 + 0.4 * s1)), (s2 - 0.5) * 0.036, (s3 - 0.4) * 0.35);
    float birdZ = max(0.85, leadZ + off3.z);
    float ps = 1.0 / birdZ;
    vec2 bPos = leadPos + off3.xy * (1.15 * ps);
    bPos.y += 0.0032 * sin(t * 0.72 + fi * 2.1 + s1 * 6.0) * ps;
    float bMask = evalBird(imgUv, bPos, mix(0.0145, 0.0195, s1) * ps, t * (4.9 + 1.3 * s3) + fi * 1.8 + s1 * 5.0, smoothstep(0.18, 0.84, sin(t * (0.34 + 0.14 * s2) + fi * 2.3 + s3 * 6.0)));
    if (bMask > 0.001) {
      float fog = smoothstep(1.25, 3.85, birdZ);
      vec3 birdCol = mix(vec3(0.24, 0.34, 0.46), vec3(0.50, 0.64, 0.80), fog);
      float alpha = bMask * visEnv * skyMask * (1.0 - 0.68 * fog) * clamp(0.45 + 0.55 * u_intensity, 0.0, 1.0);
      col = mix(col, birdCol, clamp(alpha, 0.0, 0.76));
    }
  }
}`;
}

function compileWaterHelpers(preset: SceneFxPreset): string {
  if (!preset.water) return "";
  const w = preset.water;
  const shoreFn = w.shoreLine ? compilePiecewiseFn("shoreY", w.shoreLine) : "float shoreY(float x) { return 0.52; }";
  const lakeHeightFn = `
float lakeHeight(vec2 xpy, float t) {
  float n1 = fastFbm(vec2(xpy.x * 1.1 - t * 0.018, xpy.y * 0.24 + xpy.x * 0.14 - t * 0.042));
  float n2 = fastFbm(vec2(xpy.x * 1.8 + t * 0.014, xpy.y * 0.38 - xpy.x * 0.18 + t * 0.032));
  float swell = sin(xpy.y * 2.2 + xpy.x * 2.9 - t * 0.78) * 0.18 + sin(xpy.y * 1.5 - xpy.x * 2.3 + t * 0.56) * 0.14;
  return (n1 - 0.5) * 0.65 + (n2 - 0.5) * 0.45 + swell * 0.35;
}`;
  return `${shoreFn}\n${lakeHeightFn}`;
}

/**
 * 为指定 preset 按需生成极简 GLSL ES 1.00 片元着色器：
 * - 不打包未使用的特效分支；
 * - 使用 256×256 LUT 噪声采样代替多层实时数学 FBM；
 * - 雨景严禁包含玻璃雨滴逻辑。
 */
export function buildFragmentShader(preset: SceneFxPreset): string {
  const parts: string[] = [
    `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_noise;
uniform vec2 u_canvasRes;
uniform vec2 u_imgRes;
uniform float u_time;
uniform float u_intensity;
uniform float u_speed;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float fastFbm(vec2 uv) {
  float a = texture2D(u_noise, uv).r;
  float b = texture2D(u_noise, uv * 2.13 + vec2(0.37, 0.71)).g;
  return a * 0.65 + b * 0.35;
}

vec2 coverUv(vec2 glUv, vec2 canvasRes, vec2 imgRes) {
  vec2 screenUv = vec2(glUv.x, 1.0 - glUv.y);
  float canvasAspect = canvasRes.x / max(1.0, canvasRes.y);
  float imgAspect = imgRes.x / max(1.0, imgRes.y);
  if (canvasAspect > imgAspect) {
    float scale = imgAspect / canvasAspect;
    return vec2(screenUv.x, (screenUv.y - 0.5) * scale + 0.5);
  }
  float scale = canvasAspect / imgAspect;
  return vec2(screenUv.x * scale, screenUv.y);
}

vec3 sampleImg(vec2 imgUv) {
  vec2 clamped = clamp(imgUv, vec2(0.001), vec2(0.999));
  return texture2D(u_tex, vec2(clamped.x, 1.0 - clamped.y)).rgb;
}`,
  ];

  if (preset.glassMask) parts.push(compileGlassMaskFn(preset));
  if (preset.sky) {
    parts.push(compilePiecewiseFn("ridgeY", preset.sky.ridgeLine));
    if (preset.sky.birds) parts.push(compileBirdHelper());
  }
  if (preset.water) parts.push(compileWaterHelpers(preset));
  if (preset.steam?.length) parts.push(compileSteamHelpers(preset));

  const mainLines: string[] = [
    `void main() {
  vec2 imgUv = coverUv(v_uv, u_canvasRes, u_imgRes);
  float t = u_time * u_speed;
  vec2 sampleUv = imgUv;`,
  ];

  if (preset.glassMask) {
    mainLines.push(`  float glassMask = evalGlassMask(imgUv);`);
  }

  // 前景枝叶微风摆动（极克制 UV 位移）
  if (preset.foliage?.length) {
    preset.foliage.forEach((zone, idx) => {
      mainLines.push(`  {
    float fxM = smoothstep(${f(zone.xMin)}, ${f(zone.xMin + 0.04)}, imgUv.x) * smoothstep(${f(zone.xMax)}, ${f(zone.xMax - 0.04)}, imgUv.x);
    float fyM = smoothstep(${f(zone.yMin)}, ${f(zone.yMin + 0.04)}, imgUv.y) * smoothstep(${f(zone.yMax)}, ${f(zone.yMax - 0.04)}, imgUv.y);
    float distAnchor = clamp(length(imgUv - vec2(${f(zone.anchorX)}, ${f(zone.anchorY)})) * 2.4, 0.0, 1.0);
    float sway = sin(t * ${f(zone.freq)} + ${f(zone.phase)} + imgUv.y * 7.0 + ${f(idx * 1.3)}) * ${f(zone.amp)} * distAnchor;
    sampleUv.x += sway * fxM * fyM * u_intensity;
  }`);
    });
  }

  // 热气 UV 微折射
  if (preset.steam?.length) {
    mainLines.push(`  float totalSteam = 0.0; vec3 steamTintAcc = vec3(0.0); float steamRefr = 0.0;`);
    preset.steam.forEach((s) => {
      mainLines.push(`  {
    vec2 stRes = evalCupSteam(imgUv, vec2(${f(s.x)}, ${f(s.y)}), ${f(s.halfWidth)}, ${f(s.riseHeight)}, ${f(s.phase)}, t);
    float amt = stRes.x * ${f(s.strength)} * u_intensity;
    totalSteam += amt;
    steamTintAcc += ${v3(s.color)} * amt;
    steamRefr += stRes.y * 0.0005 * u_intensity;
  }`);
    });
    mainLines.push(`  sampleUv += vec2(steamRefr, -abs(steamRefr) * 0.45);`);
  }

  // 水面 UV 置换（在 sampleImg 之前算好水面坐标）
  if (preset.water) {
    const w = preset.water;
    if (w.kind === "lake") {
      mainLines.push(`  float sy = shoreY(imgUv.x);
  float waterMask = smoothstep(sy - 0.003, sy + 0.015, imgUv.y);
  float waterDepth = 0.0;
  float waterGradY = 0.0;
  float waterWind = 0.0;
  float ringSpark = 0.0;
  if (waterMask > 0.001) {
    waterDepth = clamp((imgUv.y - sy) / max(0.001, 1.0 - sy), 0.0, 1.0);
    float windAngle = sin(t * 0.035) * 0.85;
    float gust = fastFbm(vec2(imgUv.x * 0.28 - t * 0.006 * cos(windAngle), waterDepth * 0.40 - t * 0.006 * sin(windAngle * 0.5 + 0.5)));
    waterWind = mix(0.45, 1.0, smoothstep(0.32, 0.72, gust)) * (0.78 + 0.22 * sin(t * 0.16));
    float py = pow(waterDepth, 0.48) * 15.0;
    vec2 xpy = vec2(imgUv.x, py);
    float h0 = lakeHeight(xpy, t);
    float hx = lakeHeight(xpy + vec2(0.008, 0.0), t);
    float hy = lakeHeight(xpy + vec2(0.0, 0.12), t);
    float gradX = (hx - h0) * 14.0;
    waterGradY = (hy - h0) * 6.5;
    float ringGradX = 0.0; float ringGradY = 0.0;`);
      if (w.occasionalRings) {
        mainLines.push(`    float cIdx = floor((t + 2.5) / 9.5);
    float cAge = fract((t + 2.5) / 9.5);
    if (hash21(vec2(cIdx, 9.2)) > 0.38 && cAge > 0.02 && cAge < 0.86) {
      float rx = mix(0.24, 0.76, hash21(vec2(cIdx, 1.7)));
      float ryRing = mix(shoreY(rx), 1.0, mix(0.18, 0.72, hash21(vec2(cIdx, 5.3))));
      vec2 rVec = vec2(imgUv.x - rx, (imgUv.y - ryRing) * 2.8);
      float rDist = length(rVec);
      float rRad = cAge * 0.115;
      float rEnv = exp(-pow((rDist - rRad) / 0.012, 2.0)) * smoothstep(0.02, 0.14, cAge) * smoothstep(0.86, 0.36, cAge);
      float rWave = sin((rDist - rRad) * 260.0) * rEnv;
      vec2 rDir = rVec / max(0.001, rDist);
      ringGradX = rDir.x * rWave; ringGradY = rDir.y * rWave;
      ringSpark = max(0.0, rWave) * 0.03;
    }`);
      }
      mainLines.push(`    // 近岸也要有水动（JOSHUA 2026-12-10「左边下面会没有水动的感觉」）：原 pow(depth,1.08) 近岸几乎为 0，改成近岸至少四成
    float pAmp = mix(0.4, 1.0, pow(waterDepth, 0.7)) * waterWind * waterMask * u_intensity;
    vec2 dUv = imgUv + vec2((gradX * ${f(w.ampX)} + ringGradX * 0.0018) * pAmp, (waterGradY * ${f(w.ampY)} + ringGradY * 0.0007) * pAmp);
    dUv.y = max(sy + 0.001, dUv.y);
    sampleUv = mix(sampleUv, dUv, waterMask);
  }`);
    } else {
      const [yMin, yMax] = w.yBand ?? [0.52, 0.86];
      const guard = preset.glassMask ? "* glassMask" : "";
      mainLines.push(`  if (imgUv.y > ${f(yMin)} && imgUv.y < ${f(yMax)}) {
    float rBand = smoothstep(${f(yMin)}, ${f(yMin + 0.08)}, imgUv.y) * smoothstep(${f(yMax)}, ${f(yMax - 0.1)}, imgUv.y) ${guard};
    float rWave = fastFbm(vec2(imgUv.x * 2.6 + t * 0.028, imgUv.y * 4.2 - t * 0.058)) - 0.5;
    sampleUv += vec2(rWave * ${f(w.ampX)}, rWave * ${f(w.ampY)}) * rBand * u_intensity;
  }`);
    }
  }

  mainLines.push(`  vec3 col = sampleImg(sampleUv);`);

  // 天空流云 + 飞鸟
  if (preset.sky) {
    const sky = preset.sky;
    const xBoundExpr =
      sky.xMin !== undefined || sky.xMax !== undefined
        ? ` * smoothstep(${f(sky.xMin ?? 0)}, ${f((sky.xMin ?? 0) + 0.025)}, imgUv.x) * smoothstep(${f(sky.xMax ?? 1)}, ${f((sky.xMax ?? 1) - 0.025)}, imgUv.x)`
        : "";
    mainLines.push(`  float ry = ridgeY(imgUv.x);
  float skyMask = smoothstep(ry, ry - 0.032, imgUv.y)${xBoundExpr};
  if (skyMask > 0.002) {
    float lumaSky = dot(col, vec3(0.299, 0.587, 0.114));
    float cloudDetect = smoothstep(0.56, 0.84, lumaSky) * smoothstep(0.36, 0.06, col.b - col.r);
    if (cloudDetect > 0.01) {
      float ph0 = fract(t * ${f(sky.flowSpeed)});
      float ph1 = fract(t * ${f(sky.flowSpeed)} + 0.5);
      float flowMix = abs(2.0 * ph0 - 1.0);
      vec2 toValley = normalize(vec2(0.56 - imgUv.x, 0.60 - imgUv.y) + vec2(0.001));
      float turb = (fastFbm(vec2(imgUv.x * 0.55 - t * 0.008, imgUv.y * 0.55)) - 0.5) * 0.011;
      vec2 windDrift = normalize(toValley * 0.42 + vec2(0.58, -0.10)) * ${f(sky.flowDrift)} + vec2(turb, turb * 0.4);
      vec2 uv0 = vec2(imgUv.x - windDrift.x * ph0, min(imgUv.y - windDrift.y * ph0, ry - 0.012));
      vec2 uv1 = vec2(imgUv.x - windDrift.x * ph1, min(imgUv.y - windDrift.y * ph1, ry - 0.012));
      col = mix(col, mix(sampleImg(uv0), sampleImg(uv1), flowMix), skyMask * cloudDetect * clamp(u_intensity * 1.15, 0.0, 1.0));
    }`);
    if (sky.cloudAlpha > 0.001) {
      mainLines.push(`    if (imgUv.y < ${f(sky.maxY)}) {
      float hSky = max(0.08, 0.64 - imgUv.y);
      vec2 skyPlane = vec2((imgUv.x - 0.56) / hSky, 1.0 / hSky);
      vec2 cCoord = skyPlane * vec2(0.044, 0.030) + vec2(${f(sky.cloudVelocity[0] * 0.12)}, ${f(sky.cloudVelocity[1] * 0.12)}) * t;
      vec2 cWarp = vec2(fastFbm(cCoord * 0.85 + vec2(0.0, t * 0.007)), fastFbm(cCoord * 0.85 + vec2(0.43, -t * 0.006)));
      float cMain = fastFbm(cCoord + (cWarp - 0.5) * 0.18);
      float cLit = fastFbm(cCoord + (cWarp - 0.5) * 0.18 + vec2(0.014, -0.009));
      float cloudShape = smoothstep(0.39, 0.76, cMain);
      float altEnv = smoothstep(0.01, 0.10, imgUv.y) * smoothstep(${f(sky.maxY)}, ${f(sky.maxY * 0.38)}, imgUv.y);
      float sunSide = clamp((cMain - cLit) * 3.4 + 0.52, 0.0, 1.0);
      vec3 cloudTint = mix(${v3(sky.shadowColor)}, ${v3(sky.litColor)}, sunSide);
      col = mix(col, cloudTint, clamp(cloudShape * altEnv * skyMask * ${f(sky.cloudAlpha)} * u_intensity, 0.0, 0.48));
    }`);
    }
    if (sky.birds) {
      mainLines.push(`    if (skyMask > 0.05) {
      evalBirdFlock3D(imgUv, t, 22.0, 3.8, 1.0, 1.0, col, skyMask);
      evalBirdFlock3D(imgUv, t, 35.0, 18.0, 9.0, 0.0, col, skyMask);
    }`);
    }
    mainLines.push(`  }`);
  }

  // 湖面微光与云影联动
  if (preset.water?.kind === "lake" && preset.water.glint) {
    mainLines.push(`  if (waterMask > 0.001) {
    float waveShade = clamp(waterGradY * 0.036 * waterWind * waterMask * u_intensity, -0.042, 0.042);
    float cloudFieldW = fastFbm(vec2(imgUv.x * 0.16 - t * 0.006, waterDepth * 0.12 - t * 0.008));
    col *= (1.0 + waveShade - (cloudFieldW - 0.5) * 0.095 * waterMask * u_intensity);
    float cReflect = smoothstep(0.56, 0.80, cloudFieldW) * smoothstep(0.04, 0.45, waterDepth) * 0.07 * waterMask * u_intensity;
    col = mix(col, vec3(0.90, 0.95, 1.0), clamp(cReflect, 0.0, 0.08));
    float lumaW = dot(col, vec3(0.299, 0.587, 0.114));
    float glintBand = smoothstep(0.52, 0.84, lumaW) * smoothstep(0.06, 0.32, waterDepth) * smoothstep(0.96, 0.42, waterDepth);
    float slopeSpark = smoothstep(0.22, 0.62, abs(waterGradY) * waterWind);
    float gMask = (glintBand * slopeSpark + ringSpark) * waterMask * smoothstep(0.18, 0.50, imgUv.x) * smoothstep(0.97, 0.62, imgUv.x);
    col += vec3(0.94, 0.97, 1.0) * gMask * 0.072 * u_intensity;
  }`);
  }

  // 山岚 / 云海 / 地雾
  if (preset.mist?.length) {
    const maskExpr = preset.glassMask ? "* glassMask" : "";
    preset.mist.forEach((m, idx) => {
      const leftExpr = m.xMin <= 0.001 ? "1.0" : `smoothstep(${f(m.xMin)}, ${f(m.xMin + 0.08)}, imgUv.x)`;
      const rightExpr = m.xMax >= 0.999 ? "1.0" : `smoothstep(${f(m.xMax)}, ${f(m.xMax - 0.08)}, imgUv.x)`;
      const topExpr = m.yMin <= 0.001 ? "1.0" : `smoothstep(${f(m.yMin)}, ${f(m.yMin + 0.08)}, imgUv.y)`;
      const bottomExpr = m.yMax >= 0.999 ? "1.0" : `smoothstep(${f(m.yMax)}, ${f(m.yMax - 0.1)}, imgUv.y)`;
      const [cLow, cHigh] = m.contrast ?? [0.38, 0.74];
      const flowBlock =
        m.flowDrift && m.flowDrift > 0.0005
          ? `
      float mPh0 = fract(t * 0.065 + ${f(idx * 0.27)});
      float mPh1 = fract(t * 0.065 + ${f(idx * 0.27)} + 0.5);
      float mFMix = abs(2.0 * mPh0 - 1.0);
      vec2 mDrift = vec2(${f(-(m.speedX >= 0 ? 1 : -1) * m.flowDrift)}, ${f(-(m.speedY >= 0 ? 1 : -1) * m.flowDrift * 0.14)});
      vec3 mFlowCol = mix(sampleImg(imgUv - mDrift * mPh0), sampleImg(imgUv - mDrift * mPh1), mFMix);
      col = mix(col, mFlowCol, mBand * 0.85 * clamp(u_intensity, 0.0, 1.0));`
          : "";
      const warpBlock =
        m.warp && m.warp > 0.001
          ? `
      vec2 mWarp = vec2(
        fastFbm(mUv * 0.92 + vec2(t * 0.008 + ${f(idx * 0.17)}, -t * 0.006)),
        fastFbm(mUv * 0.92 + vec2(0.47 - t * 0.007, 0.29 + t * 0.008 + ${f(idx * 0.23)}))
      );
      float mVal1 = fastFbm(mUv + (mWarp - 0.5) * ${f(m.warp)});
      float mVal2 = fastFbm(mUv * 1.35 - (mWarp - 0.5) * ${f(m.warp * 0.6)} + vec2(${f(idx * 0.19)}, -t * 0.006));
      float mVal = mVal1 * 0.82 + mVal2 * 0.18;`
          : `
      float mVal = fastFbm(mUv);`;
      const shadowBlock =
        m.shadowColor && m.shadowAlpha && m.shadowAlpha > 0.001
          ? `
      float mShade = smoothstep(${f(cHigh)}, ${f(cLow)}, mVal) * mBand * ${f(m.shadowAlpha)} * u_intensity;
      col = mix(col, ${v3(m.shadowColor)}, clamp(mShade, 0.0, ${f(m.shadowAlpha * 1.2)}));`
          : "";
      const blendBlock =
        m.blend === "screen"
          ? `
      float mDen = clamp(mShape * mBand * ${f(m.alpha)} * u_intensity, 0.0, ${f(Math.min(0.85, m.alpha * 1.25))});
      col = 1.0 - (1.0 - col) * (1.0 - ${v3(m.color)} * mDen);`
          : `
      float mDen = mShape * mBand * ${f(m.alpha)} * u_intensity;
      col = mix(col, ${v3(m.color)}, clamp(mDen, 0.0, ${f(m.alpha * 1.25)}));`;

      mainLines.push(`  {
    float mBand = ${leftExpr} * ${rightExpr} * ${topExpr} * ${bottomExpr} ${maskExpr};
    if (mBand > 0.005) {${flowBlock}
      vec2 mUv = vec2(imgUv.x * ${f(m.scaleX * 0.18)} + t * ${f(m.speedX * 0.45)}, imgUv.y * ${f(m.scaleY * 0.18)} + t * ${f(m.speedY * 0.45)}) + vec2(${f(idx * 0.37)}, ${f(idx * 0.21)});${warpBlock}
      float mShape = smoothstep(${f(cLow)}, ${f(cHigh)}, mVal);${shadowBlock}${blendBlock}
    }
  }`);
    });
  }

  // 室外双层错速斜细雨丝（仅玻璃窗外，无玻璃雨滴）
  if (preset.rainStreaks) {
    const r = preset.rainStreaks;
    const guard = preset.glassMask ? "* glassMask" : "";
    mainLines.push(`  {
    vec2 rainSt1 = imgUv * vec2(185.0, 14.0) + vec2(-imgUv.y * ${f(r.slant * 2.2)} - t * 2.2, -t * ${f(r.speed)});
    vec2 rId1 = floor(rainSt1);
    vec2 rGv1 = fract(rainSt1) - 0.5;
    float rRnd1 = hash21(rId1);
    float rOff1 = (hash21(rId1 + 4.7) - 0.5) * 0.58;
    float rLen1 = mix(0.22, 0.44, hash21(rId1 + 9.1));
    float rStreak1 = step(0.84, rRnd1) * smoothstep(0.085, 0.012, abs(rGv1.x - rOff1)) * smoothstep(rLen1, 0.02, abs(rGv1.y));

    vec2 rainSt2 = imgUv * vec2(275.0, 20.0) + vec2(-imgUv.y * ${f(r.slant * 1.9)} - t * 1.4, -t * ${f(r.speed * 0.72)}) + vec2(3.7, 1.9);
    vec2 rId2 = floor(rainSt2);
    vec2 rGv2 = fract(rainSt2) - 0.5;
    float rRnd2 = hash21(rId2 + 11.3);
    float rOff2 = (hash21(rId2 + 17.9) - 0.5) * 0.58;
    float rLen2 = mix(0.18, 0.38, hash21(rId2 + 23.4));
    float rStreak2 = step(0.86, rRnd2) * smoothstep(0.09, 0.012, abs(rGv2.x - rOff2)) * smoothstep(rLen2, 0.02, abs(rGv2.y));

    float rainMix = rStreak1 * 0.85 + rStreak2 * 0.45;
    col += ${v3(r.color)} * rainMix ${guard} * ${f(r.alpha)} * u_intensity;
  }`);
  }

  // 丁达尔光束呼吸
  if (preset.sunRays) {
    const sr = preset.sunRays;
    mainLines.push(`  {
    vec2 rayDelta = imgUv - vec2(${f(sr.anchorX)}, ${f(sr.anchorY)});
    float rayDist = length(rayDelta);
    if (rayDist > 0.02 && rayDist < 0.78) {
      float ang = atan(rayDelta.y, rayDelta.x);
      float angDiff = mod(ang - ${f(sr.dirRad)} + 3.14159, 6.28318) - 3.14159;
      float cone = smoothstep(${f(sr.spreadRad)}, 0.0, abs(angDiff));
      float shafts = 0.5 + 0.5 * sin(ang * 24.0 + t * 0.45) * cos(ang * 13.0 - t * 0.30);
      float breath = 0.72 + 0.28 * sin(t * 0.65);
      float radial = smoothstep(0.02, 0.14, rayDist) * smoothstep(0.78, 0.22, rayDist);
      col += ${v3(sr.color)} * cone * shafts * breath * radial * ${f(sr.alpha)} * u_intensity;
    }
  }`);
  }

  // 室内热气：暗背景维持极柔滤色，亮色背景叠加轻微体积散射衬托
  if (preset.steam?.length) {
    mainLines.push(`  if (totalSteam > 0.001) {
    vec3 normTint = steamTintAcc / max(0.0001, totalSteam);
    float bgLuma = dot(col, vec3(0.299, 0.587, 0.114));
    float brightBg = smoothstep(0.52, 0.84, bgLuma);
    float sAmt = clamp(totalSteam, 0.0, 0.62);
    col = mix(col, col * vec3(0.80, 0.83, 0.86), brightBg * smoothstep(0.02, 0.28, sAmt) * 0.36);
    float screenCap = mix(0.28, 0.62, brightBg);
    col = 1.0 - (1.0 - col) * (1.0 - normTint * clamp(sAmt, 0.0, screenCap));
  }`);
  }

  // 烛火 / 台灯 / 路灯 / 余晖呼吸
  if (preset.glows?.length) {
    preset.glows.forEach((g, idx) => {
      mainLines.push(`  {
    float gPulse = 0.55 * sin(t * ${f(g.freq)} + ${f(g.phase)}) + 0.30 * sin(t * ${f(g.freq * 1.63)} + ${f(g.phase + 1.1)}) + 0.15 * sin(t * ${f(g.freq * 2.7)} + ${f(idx * 0.9)});
    float dG = length((imgUv - vec2(${f(g.x)}, ${f(g.y)})) * vec2(1.0, ${f(g.aspectY)}));
    col += ${v3(g.color)} * exp(-dG * dG * ${f(g.falloff)}) * (${f(g.amplitude)} * gPulse) * u_intensity;
  }`);
    });
  }

  // 窗前晨光微尘
  if (preset.dust) {
    const d = preset.dust;
    mainLines.push(`  if (imgUv.x > ${f(d.xMin)} && imgUv.y < ${f(d.yMax)}) {
    float lumaD = dot(col, vec3(0.299, 0.587, 0.114));
    if (lumaD > 0.45) {
      vec2 dustUv = imgUv * vec2(26.0, 15.0) + vec2(-t * 0.055, -t * 0.035);
      vec2 cell = floor(dustUv);
      vec2 fv = fract(dustUv) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.89) {
        vec2 center = (vec2(hash21(cell + 3.1), hash21(cell + 8.4)) - 0.5) * 0.45;
        float speck = smoothstep(0.085, 0.015, length(fv - center));
        float twinkle = 0.45 + 0.55 * sin(t * 0.85 + rnd * 40.0);
        float areaFade = smoothstep(${f(d.xMin)}, ${f(d.xMin + 0.13)}, imgUv.x) * smoothstep(${f(d.yMax)}, ${f(d.yMax - 0.18)}, imgUv.y);
        col += ${v3(d.color)} * speck * twinkle * areaFade * ${f(d.alpha)} * u_intensity;
      }
    }
  }`);
  }

  mainLines.push(`  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`);
  parts.push(mainLines.join("\n"));
  return parts.join("\n");
}
