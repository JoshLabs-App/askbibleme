let C=null;function S(o,s,e,t){const r=(o%e+e)%e,l=(s%e+e)%e;let n=r*374761393+l*668265263+t*1442695041|0;return n=Math.imul(n^n>>>13,1274126177),n=n^n>>>16,(n>>>0)/4294967295}function b(o,s,e,t){const r=o*e,l=s*e,n=Math.floor(r),m=Math.floor(l),p=r-n,h=l-m,y=p*p*(3-2*p),d=h*h*(3-2*h),w=S(n,m,e,t),U=S(n+1,m,e,t),E=S(n,m+1,e,t),$=S(n+1,m+1,e,t),_=w+(U-w)*y,Y=E+($-E)*y;return _+(Y-_)*d}function J(){if(!C){const o=new Uint8Array(262144);for(let s=0;s<256;s++){const e=s/256;for(let t=0;t<256;t++){const r=t/256,l=b(r,e,8,11)*.68+b(r,e,16,23)*.32,n=b(r,e,16,47)*.65+b(r,e,32,61)*.35,m=b(r,e,32,89),p=S(t,s,256,131),h=(s*256+t)*4;o[h]=Math.round(Math.min(1,Math.max(0,l))*255),o[h+1]=Math.round(Math.min(1,Math.max(0,n))*255),o[h+2]=Math.round(Math.min(1,Math.max(0,m))*255),o[h+3]=Math.round(Math.min(1,Math.max(0,p))*255)}}C=o}return{size:256,data:C}}const N={"snow-lake":{id:"snow-lake",targetFps:24,sky:{ridgeLine:[[0,.145],[.18,.325],[.34,.505],[.49,.61],[.64,.59],[.77,.525],[.88,.555],[1,.535]],flowSpeed:.082,flowDrift:.042,cloudAlpha:.42,cloudVelocity:[-.072,-.088],litColor:[1,.99,.975],shadowColor:[.66,.79,.92],maxY:.58,birds:!0},water:{kind:"lake",shoreLine:[[0,.752],[.28,.728],[.47,.706],[.84,.706],[.9,.71],[1,.712]],ampX:.004,ampY:.0012,glint:!0,occasionalRings:!0}},"morning-read":{id:"morning-read",targetFps:24,sky:{ridgeLine:[[0,.24],[.35,.26],[.55,.25],[.75,.22],[1,.28]],xMin:.28,xMax:1,flowSpeed:.068,flowDrift:.032,cloudAlpha:.3,cloudVelocity:[-.055,-.02],litColor:[1,.99,.97],shadowColor:[.78,.87,.96],maxY:.3,birds:!1},steam:[{x:.262,y:.595,halfWidth:.036,riseHeight:.26,phase:1.7,strength:.42,color:[1,.99,.96]},{x:.728,y:.616,halfWidth:.034,riseHeight:.24,phase:7.3,strength:.38,color:[1,.99,.96]}],glows:[{x:.838,y:.703,aspectY:1.65,falloff:1700,amplitude:.045,freq:1.9,phase:0,color:[1,.76,.42]},{x:.097,y:.312,aspectY:1.65,falloff:3200,amplitude:.032,freq:1.7,phase:2.5,color:[1,.78,.46]},{x:.5,y:.36,aspectY:.9,falloff:14,amplitude:.034,freq:.55,phase:.7,color:[1,.96,.86]}],dust:{xMin:.25,yMax:.66,alpha:.095,color:[1,.96,.86]}},"rain-night":{id:"rain-night",targetFps:24,glassMask:{leftEdgeByY:[[0,.155],[.48,.145],[.64,.175],[.8,.235],[1,.245]],bottomEdgeByX:[[0,.798],[.24,.798],[.5,.798],[.78,.862],[1,.892]]},water:{kind:"river",yBand:[.52,.86],ampX:.0056,ampY:.0016,glint:!1,occasionalRings:!1},rainStreaks:{alpha:.068,speed:5.5,slant:2.4,color:[.68,.78,.9]},glows:[{x:.846,y:.3,aspectY:1.45,falloff:280,amplitude:.048,freq:1.3,phase:.4,color:[1,.8,.46]},{x:.09,y:.57,aspectY:1.35,falloff:120,amplitude:.055,freq:1.15,phase:1.2,color:[1,.78,.48]}],steam:[{x:.168,y:.806,halfWidth:.015,riseHeight:.13,phase:4.1,strength:.14,color:[.94,.91,.86]}]},"rain-window":{id:"rain-window",targetFps:24,glassMask:{leftEdgeByY:[[0,.098],[1,.098]],bottomEdgeByX:[[0,.675],[.26,.675],[.455,.775],[1,.862]]},mist:[{xMin:.1,xMax:1,yMin:.14,yMax:.76,speedX:-.048,speedY:.01,scaleX:1.8,scaleY:2.8,alpha:.15,color:[.76,.82,.85]}],rainStreaks:{alpha:.062,speed:5.8,slant:2.6,color:[.8,.86,.9]},glows:[{x:.072,y:.752,aspectY:1.25,falloff:220,amplitude:.068,freq:1.8,phase:1.1,color:[1,.74,.4]}],steam:[{x:.145,y:.812,halfWidth:.016,riseHeight:.135,phase:2.3,strength:.15,color:[.94,.93,.89]}]},"cloud-sea":{id:"cloud-sea",targetFps:24,sky:{ridgeLine:[[0,.58],[.28,.58],[.41,.49],[.62,.4],[.77,.31],[.88,.41],[1,.44]],flowSpeed:.065,flowDrift:.03,cloudAlpha:.26,cloudVelocity:[-.052,-.028],litColor:[.99,.92,.94],shadowColor:[.76,.75,.88],maxY:.44,birds:!1},mist:[{xMin:0,xMax:1,yMin:.52,yMax:.96,speedX:-.052,speedY:-.008,scaleX:1.4,scaleY:2.2,alpha:.24,flowDrift:.028,color:[.96,.89,.92]},{xMin:.64,xMax:1,yMin:.46,yMax:.78,speedX:-.058,speedY:.02,scaleX:2.1,scaleY:2.6,alpha:.2,flowDrift:.022,color:[.88,.88,.96]}],glows:[{x:.05,y:.44,aspectY:.85,falloff:16,amplitude:.026,freq:.45,phase:0,color:[1,.78,.72]}]},"layered-peaks":{id:"layered-peaks",targetFps:24,sky:{ridgeLine:[[0,.65],[.14,.62],[.31,.59],[.42,.52],[.62,.58],[.86,.57],[1,.6]],flowSpeed:.068,flowDrift:.032,cloudAlpha:.28,cloudVelocity:[-.052,-.018],litColor:[1,.88,.74],shadowColor:[.68,.62,.78],maxY:.44,birds:!0},mist:[{xMin:0,xMax:.86,yMin:.58,yMax:.92,speedX:-.044,speedY:.004,scaleX:1.5,scaleY:3.2,alpha:.2,flowDrift:.014,color:[.88,.78,.76]}],glows:[{x:.02,y:.48,aspectY:.9,falloff:14,amplitude:.042,freq:.48,phase:.5,color:[1,.74,.44]}]},"morning-light":{id:"morning-light",targetFps:24,sky:{ridgeLine:[[0,.53],[.13,.51],[.36,.55],[.56,.53],[.76,.6],[.9,.53],[1,.6]],flowSpeed:.04,flowDrift:.02,cloudAlpha:.18,cloudVelocity:[-.028,-.012],litColor:[1,.97,.9],shadowColor:[.78,.84,.92],maxY:.46,birds:!1},mist:[{xMin:0,xMax:.58,yMin:.64,yMax:.95,speedX:-.022,speedY:-.003,scaleX:1.6,scaleY:2.6,alpha:.16,color:[.96,.94,.9]}],sunRays:{anchorX:.7,anchorY:.4,dirRad:2.38,spreadRad:.55,alpha:.085,color:[1,.91,.7]},glows:[{x:.7,y:.4,aspectY:1,falloff:32,amplitude:.042,freq:.55,phase:0,color:[1,.9,.68]}],foliage:[{xMin:.54,xMax:1,yMin:.8,yMax:.99,anchorX:.78,anchorY:.99,amp:.0022,freq:1.1,phase:.8}]},"misty-forest":{id:"misty-forest",targetFps:24,mist:[{xMin:0,xMax:1,yMin:.36,yMax:1,speedX:-.042,speedY:.008,scaleX:3.2,scaleY:1.7,alpha:.28,warp:.22,contrast:[.46,.84],blend:"screen",color:[.96,1,.98],shadowColor:[.48,.68,.62],shadowAlpha:.045},{xMin:0,xMax:1,yMin:0,yMax:.72,speedX:-.028,speedY:.005,scaleX:3.8,scaleY:2.1,alpha:.18,warp:.2,contrast:[.5,.86],blend:"screen",color:[.97,1,.99]}],glows:[{x:.25,y:.1,aspectY:.8,falloff:8,amplitude:.025,freq:.42,phase:1.3,color:[.92,.97,.95]}],foliage:[{xMin:0,xMax:.26,yMin:.12,yMax:.96,anchorX:.08,anchorY:.96,amp:.0024,freq:.95,phase:.2},{xMin:.6,xMax:1,yMin:.6,yMax:1,anchorX:.78,anchorY:.99,amp:.002,freq:1.05,phase:2.4}]},"dusk-lake":{id:"dusk-lake",targetFps:24,sky:{ridgeLine:[[0,.16],[.17,.31],[.32,.45],[.48,.6],[.55,.64],[.79,.52],[1,.54]],flowSpeed:.044,flowDrift:.022,cloudAlpha:.16,cloudVelocity:[-.03,-.022],litColor:[.99,.84,.88],shadowColor:[.56,.6,.78],maxY:.52,birds:!1},water:{kind:"lake",shoreLine:[[0,.72],[.16,.7],[.32,.69],[.46,.68],[.58,.675],[.85,.675],[1,.675]],ampX:.0034,ampY:.001,glint:!0,occasionalRings:!0},glows:[{x:.55,y:.61,aspectY:.95,falloff:22,amplitude:.032,freq:.45,phase:.6,color:[.98,.72,.78]}]}};function q(o){if(!o)return null;const s=o.trim();return Object.prototype.hasOwnProperty.call(N,s)?N[s]:null}function a(o){const s=Number(o.toFixed(5)).toString();return s.includes(".")?s:`${s}.0`}function g(o){return`vec3(${a(o[0])}, ${a(o[1])}, ${a(o[2])})`}function X(o,s){if(s.length===0)return`float ${o}(float x) { return 0.5; }`;if(s.length===1)return`float ${o}(float x) { return ${a(s[0][1])}; }`;const e=[`float ${o}(float x) {`];for(let t=0;t<s.length-1;t++){const[r,l]=s[t],[n,m]=s[t+1],p=Math.max(1e-4,n-r),h=t===0?`if (x < ${a(n)})`:t===s.length-2?"else":`else if (x < ${a(n)})`;e.push(`  ${h} return mix(${a(l)}, ${a(m)}, clamp((x - ${a(r)}) / ${a(p)}, 0.0, 1.0));`)}return e.push("}"),e.join(`
`)}function Q(o){return o.glassMask?[X("glassLeftBound",o.glassMask.leftEdgeByY),X("glassBottomBound",o.glassMask.bottomEdgeByX),`float evalGlassMask(vec2 imgUv) {
      float lb = glassLeftBound(imgUv.y);
      float bb = glassBottomBound(imgUv.x);
      return smoothstep(lb - 0.015, lb + 0.018, imgUv.x) * smoothstep(bb + 0.015, bb - 0.018, imgUv.y);
    }`].join(`
`):""}function ee(o){return o.steam?.length?`
vec2 evalCupSteam(vec2 imgUv, vec2 cupCenter, float halfWidth, float riseHeight, float phase, float t) {
  float dy = cupCenter.y - imgUv.y;
  if (dy <= 0.0 || dy >= riseHeight) return vec2(0.0);
  float h = dy / riseHeight;
  float rx = halfWidth * mix(0.65, 1.95, pow(h, 0.9));
  float sway1 = sin(t * 0.38 + h * 3.2 + phase) * 0.0055 * h + 0.006 * h * h;
  float sway2 = sin(t * 0.29 - h * 2.6 + phase + 2.1) * 0.0045 * h - 0.004 * h * h;
  float dx1 = (imgUv.x - (cupCenter.x + sway1)) / rx;
  float dx2 = (imgUv.x - (cupCenter.x + halfWidth * 0.22 + sway2)) / (rx * 1.15);
  if (min(abs(dx1), abs(dx2)) >= 1.8) return vec2(0.0);
  float env1 = exp(-dx1 * dx1 * 2.4);
  float env2 = exp(-dx2 * dx2 * 2.0);
  float vertEnv = smoothstep(0.0, 0.14, h) * pow(1.0 - h, 1.28);
  float n1 = texture2D(u_noise, vec2(dx1 * 0.12 + phase * 0.17, h * 0.26 - t * 0.042)).r;
  float n2 = texture2D(u_noise, vec2(dx2 * 0.10 + phase * 0.31 + 0.41, h * 0.22 - t * 0.032)).r;
  float plume1 = env1 * smoothstep(0.24, 0.82, n1);
  float plume2 = env2 * smoothstep(0.30, 0.85, n2) * 0.72;
  float density = clamp(plume1 + plume2, 0.0, 1.0) * vertEnv;
  return vec2(density, (n1 - 0.5) * env1 * vertEnv);
}`:""}function te(){return`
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
}`}function ae(o){if(!o.water)return"";const s=o.water;return`${s.shoreLine?X("shoreY",s.shoreLine):"float shoreY(float x) { return 0.52; }"}

float lakeHeight(vec2 xpy, float t) {
  float n1 = fastFbm(vec2(xpy.x * 1.1 - t * 0.018, xpy.y * 0.24 + xpy.x * 0.14 - t * 0.042));
  float n2 = fastFbm(vec2(xpy.x * 1.8 + t * 0.014, xpy.y * 0.38 - xpy.x * 0.18 + t * 0.032));
  float swell = sin(xpy.y * 2.2 + xpy.x * 2.9 - t * 0.78) * 0.18 + sin(xpy.y * 1.5 - xpy.x * 2.3 + t * 0.56) * 0.14;
  return (n1 - 0.5) * 0.65 + (n2 - 0.5) * 0.45 + swell * 0.35;
}`}function oe(o){const s=[`#ifdef GL_FRAGMENT_PRECISION_HIGH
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
}`];o.glassMask&&s.push(Q(o)),o.sky&&(s.push(X("ridgeY",o.sky.ridgeLine)),o.sky.birds&&s.push(te())),o.water&&s.push(ae(o)),o.steam?.length&&s.push(ee(o));const e=[`void main() {
  vec2 imgUv = coverUv(v_uv, u_canvasRes, u_imgRes);
  float t = u_time * u_speed;
  vec2 sampleUv = imgUv;`];if(o.glassMask&&e.push("  float glassMask = evalGlassMask(imgUv);"),o.foliage?.length&&o.foliage.forEach((t,r)=>{e.push(`  {
    float fxM = smoothstep(${a(t.xMin)}, ${a(t.xMin+.04)}, imgUv.x) * smoothstep(${a(t.xMax)}, ${a(t.xMax-.04)}, imgUv.x);
    float fyM = smoothstep(${a(t.yMin)}, ${a(t.yMin+.04)}, imgUv.y) * smoothstep(${a(t.yMax)}, ${a(t.yMax-.04)}, imgUv.y);
    float distAnchor = clamp(length(imgUv - vec2(${a(t.anchorX)}, ${a(t.anchorY)})) * 2.4, 0.0, 1.0);
    float sway = sin(t * ${a(t.freq)} + ${a(t.phase)} + imgUv.y * 7.0 + ${a(r*1.3)}) * ${a(t.amp)} * distAnchor;
    sampleUv.x += sway * fxM * fyM * u_intensity;
  }`)}),o.steam?.length&&(e.push("  float totalSteam = 0.0; vec3 steamTintAcc = vec3(0.0); float steamRefr = 0.0;"),o.steam.forEach(t=>{e.push(`  {
    vec2 stRes = evalCupSteam(imgUv, vec2(${a(t.x)}, ${a(t.y)}), ${a(t.halfWidth)}, ${a(t.riseHeight)}, ${a(t.phase)}, t);
    float amt = stRes.x * ${a(t.strength)} * u_intensity;
    totalSteam += amt;
    steamTintAcc += ${g(t.color)} * amt;
    steamRefr += stRes.y * 0.0005 * u_intensity;
  }`)}),e.push("  sampleUv += vec2(steamRefr, -abs(steamRefr) * 0.45);")),o.water){const t=o.water;if(t.kind==="lake")e.push(`  float sy = shoreY(imgUv.x);
  float waterMask = smoothstep(sy - 0.003, sy + 0.015, imgUv.y);
  float waterDepth = 0.0;
  float waterGradY = 0.0;
  float waterWind = 0.0;
  float ringSpark = 0.0;
  if (waterMask > 0.001) {
    waterDepth = clamp((imgUv.y - sy) / max(0.001, 1.0 - sy), 0.0, 1.0);
    float windAngle = sin(t * 0.035) * 0.85;
    float gust = fastFbm(vec2(imgUv.x * 0.28 - t * 0.006 * cos(windAngle), waterDepth * 0.40 - t * 0.006 * sin(windAngle * 0.5 + 0.5)));
    waterWind = mix(0.22, 1.0, smoothstep(0.32, 0.72, gust)) * (0.78 + 0.22 * sin(t * 0.16));
    float py = pow(waterDepth, 0.48) * 15.0;
    vec2 xpy = vec2(imgUv.x, py);
    float h0 = lakeHeight(xpy, t);
    float hx = lakeHeight(xpy + vec2(0.008, 0.0), t);
    float hy = lakeHeight(xpy + vec2(0.0, 0.12), t);
    float gradX = (hx - h0) * 14.0;
    waterGradY = (hy - h0) * 6.5;
    float ringGradX = 0.0; float ringGradY = 0.0;`),t.occasionalRings&&e.push(`    float cIdx = floor((t + 2.5) / 9.5);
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
    }`),e.push(`    float pAmp = pow(waterDepth, 1.08) * waterWind * waterMask * u_intensity;
    vec2 dUv = imgUv + vec2((gradX * ${a(t.ampX)} + ringGradX * 0.0018) * pAmp, (waterGradY * ${a(t.ampY)} + ringGradY * 0.0007) * pAmp);
    dUv.y = max(sy + 0.001, dUv.y);
    sampleUv = mix(sampleUv, dUv, waterMask);
  }`);else{const[r,l]=t.yBand??[.52,.86],n=o.glassMask?"* glassMask":"";e.push(`  if (imgUv.y > ${a(r)} && imgUv.y < ${a(l)}) {
    float rBand = smoothstep(${a(r)}, ${a(r+.08)}, imgUv.y) * smoothstep(${a(l)}, ${a(l-.1)}, imgUv.y) ${n};
    float rWave = fastFbm(vec2(imgUv.x * 2.6 + t * 0.028, imgUv.y * 4.2 - t * 0.058)) - 0.5;
    sampleUv += vec2(rWave * ${a(t.ampX)}, rWave * ${a(t.ampY)}) * rBand * u_intensity;
  }`)}}if(e.push("  vec3 col = sampleImg(sampleUv);"),o.sky){const t=o.sky,r=t.xMin!==void 0||t.xMax!==void 0?` * smoothstep(${a(t.xMin??0)}, ${a((t.xMin??0)+.025)}, imgUv.x) * smoothstep(${a(t.xMax??1)}, ${a((t.xMax??1)-.025)}, imgUv.x)`:"";e.push(`  float ry = ridgeY(imgUv.x);
  float skyMask = smoothstep(ry, ry - 0.032, imgUv.y)${r};
  if (skyMask > 0.002) {
    float lumaSky = dot(col, vec3(0.299, 0.587, 0.114));
    float cloudDetect = smoothstep(0.56, 0.84, lumaSky) * smoothstep(0.36, 0.06, col.b - col.r);
    if (cloudDetect > 0.01) {
      float ph0 = fract(t * ${a(t.flowSpeed)});
      float ph1 = fract(t * ${a(t.flowSpeed)} + 0.5);
      float flowMix = abs(2.0 * ph0 - 1.0);
      vec2 toValley = normalize(vec2(0.56 - imgUv.x, 0.60 - imgUv.y) + vec2(0.001));
      float turb = (fastFbm(vec2(imgUv.x * 0.55 - t * 0.008, imgUv.y * 0.55)) - 0.5) * 0.011;
      vec2 windDrift = normalize(toValley * 0.42 + vec2(0.58, -0.10)) * ${a(t.flowDrift)} + vec2(turb, turb * 0.4);
      vec2 uv0 = vec2(imgUv.x - windDrift.x * ph0, min(imgUv.y - windDrift.y * ph0, ry - 0.012));
      vec2 uv1 = vec2(imgUv.x - windDrift.x * ph1, min(imgUv.y - windDrift.y * ph1, ry - 0.012));
      col = mix(col, mix(sampleImg(uv0), sampleImg(uv1), flowMix), skyMask * cloudDetect * clamp(u_intensity * 1.15, 0.0, 1.0));
    }`),t.cloudAlpha>.001&&e.push(`    if (imgUv.y < ${a(t.maxY)}) {
      float hSky = max(0.08, 0.64 - imgUv.y);
      vec2 skyPlane = vec2((imgUv.x - 0.56) / hSky, 1.0 / hSky);
      vec2 cCoord = skyPlane * vec2(0.044, 0.030) + vec2(${a(t.cloudVelocity[0]*.12)}, ${a(t.cloudVelocity[1]*.12)}) * t;
      vec2 cWarp = vec2(fastFbm(cCoord * 0.85 + vec2(0.0, t * 0.007)), fastFbm(cCoord * 0.85 + vec2(0.43, -t * 0.006)));
      float cMain = fastFbm(cCoord + (cWarp - 0.5) * 0.18);
      float cLit = fastFbm(cCoord + (cWarp - 0.5) * 0.18 + vec2(0.014, -0.009));
      float cloudShape = smoothstep(0.39, 0.76, cMain);
      float altEnv = smoothstep(0.01, 0.10, imgUv.y) * smoothstep(${a(t.maxY)}, ${a(t.maxY*.38)}, imgUv.y);
      float sunSide = clamp((cMain - cLit) * 3.4 + 0.52, 0.0, 1.0);
      vec3 cloudTint = mix(${g(t.shadowColor)}, ${g(t.litColor)}, sunSide);
      col = mix(col, cloudTint, clamp(cloudShape * altEnv * skyMask * ${a(t.cloudAlpha)} * u_intensity, 0.0, 0.48));
    }`),t.birds&&e.push(`    if (skyMask > 0.05) {
      evalBirdFlock3D(imgUv, t, 22.0, 3.8, 1.0, 1.0, col, skyMask);
      evalBirdFlock3D(imgUv, t, 35.0, 18.0, 9.0, 0.0, col, skyMask);
    }`),e.push("  }")}if(o.water?.kind==="lake"&&o.water.glint&&e.push(`  if (waterMask > 0.001) {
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
  }`),o.mist?.length){const t=o.glassMask?"* glassMask":"";o.mist.forEach((r,l)=>{const n=r.xMin<=.001?"1.0":`smoothstep(${a(r.xMin)}, ${a(r.xMin+.08)}, imgUv.x)`,m=r.xMax>=.999?"1.0":`smoothstep(${a(r.xMax)}, ${a(r.xMax-.08)}, imgUv.x)`,p=r.yMin<=.001?"1.0":`smoothstep(${a(r.yMin)}, ${a(r.yMin+.08)}, imgUv.y)`,h=r.yMax>=.999?"1.0":`smoothstep(${a(r.yMax)}, ${a(r.yMax-.1)}, imgUv.y)`,[y,d]=r.contrast??[.38,.74],w=r.flowDrift&&r.flowDrift>5e-4?`
      float mPh0 = fract(t * 0.065 + ${a(l*.27)});
      float mPh1 = fract(t * 0.065 + ${a(l*.27)} + 0.5);
      float mFMix = abs(2.0 * mPh0 - 1.0);
      vec2 mDrift = vec2(${a(-(r.speedX>=0?1:-1)*r.flowDrift)}, ${a(-(r.speedY>=0?1:-1)*r.flowDrift*.14)});
      vec3 mFlowCol = mix(sampleImg(imgUv - mDrift * mPh0), sampleImg(imgUv - mDrift * mPh1), mFMix);
      col = mix(col, mFlowCol, mBand * 0.85 * clamp(u_intensity, 0.0, 1.0));`:"",U=r.warp&&r.warp>.001?`
      vec2 mWarp = vec2(
        fastFbm(mUv * 0.92 + vec2(t * 0.008 + ${a(l*.17)}, -t * 0.006)),
        fastFbm(mUv * 0.92 + vec2(0.47 - t * 0.007, 0.29 + t * 0.008 + ${a(l*.23)}))
      );
      float mVal1 = fastFbm(mUv + (mWarp - 0.5) * ${a(r.warp)});
      float mVal2 = fastFbm(mUv * 1.35 - (mWarp - 0.5) * ${a(r.warp*.6)} + vec2(${a(l*.19)}, -t * 0.006));
      float mVal = mVal1 * 0.82 + mVal2 * 0.18;`:`
      float mVal = fastFbm(mUv);`,E=r.shadowColor&&r.shadowAlpha&&r.shadowAlpha>.001?`
      float mShade = smoothstep(${a(d)}, ${a(y)}, mVal) * mBand * ${a(r.shadowAlpha)} * u_intensity;
      col = mix(col, ${g(r.shadowColor)}, clamp(mShade, 0.0, ${a(r.shadowAlpha*1.2)}));`:"",$=r.blend==="screen"?`
      float mDen = clamp(mShape * mBand * ${a(r.alpha)} * u_intensity, 0.0, ${a(Math.min(.85,r.alpha*1.25))});
      col = 1.0 - (1.0 - col) * (1.0 - ${g(r.color)} * mDen);`:`
      float mDen = mShape * mBand * ${a(r.alpha)} * u_intensity;
      col = mix(col, ${g(r.color)}, clamp(mDen, 0.0, ${a(r.alpha*1.25)}));`;e.push(`  {
    float mBand = ${n} * ${m} * ${p} * ${h} ${t};
    if (mBand > 0.005) {${w}
      vec2 mUv = vec2(imgUv.x * ${a(r.scaleX*.18)} + t * ${a(r.speedX*.45)}, imgUv.y * ${a(r.scaleY*.18)} + t * ${a(r.speedY*.45)}) + vec2(${a(l*.37)}, ${a(l*.21)});${U}
      float mShape = smoothstep(${a(y)}, ${a(d)}, mVal);${E}${$}
    }
  }`)})}if(o.rainStreaks){const t=o.rainStreaks,r=o.glassMask?"* glassMask":"";e.push(`  {
    vec2 rainSt1 = imgUv * vec2(185.0, 14.0) + vec2(-imgUv.y * ${a(t.slant*2.2)} - t * 2.2, -t * ${a(t.speed)});
    vec2 rId1 = floor(rainSt1);
    vec2 rGv1 = fract(rainSt1) - 0.5;
    float rRnd1 = hash21(rId1);
    float rOff1 = (hash21(rId1 + 4.7) - 0.5) * 0.58;
    float rLen1 = mix(0.22, 0.44, hash21(rId1 + 9.1));
    float rStreak1 = step(0.84, rRnd1) * smoothstep(0.085, 0.012, abs(rGv1.x - rOff1)) * smoothstep(rLen1, 0.02, abs(rGv1.y));

    vec2 rainSt2 = imgUv * vec2(275.0, 20.0) + vec2(-imgUv.y * ${a(t.slant*1.9)} - t * 1.4, -t * ${a(t.speed*.72)}) + vec2(3.7, 1.9);
    vec2 rId2 = floor(rainSt2);
    vec2 rGv2 = fract(rainSt2) - 0.5;
    float rRnd2 = hash21(rId2 + 11.3);
    float rOff2 = (hash21(rId2 + 17.9) - 0.5) * 0.58;
    float rLen2 = mix(0.18, 0.38, hash21(rId2 + 23.4));
    float rStreak2 = step(0.86, rRnd2) * smoothstep(0.09, 0.012, abs(rGv2.x - rOff2)) * smoothstep(rLen2, 0.02, abs(rGv2.y));

    float rainMix = rStreak1 * 0.85 + rStreak2 * 0.45;
    col += ${g(t.color)} * rainMix ${r} * ${a(t.alpha)} * u_intensity;
  }`)}if(o.sunRays){const t=o.sunRays;e.push(`  {
    vec2 rayDelta = imgUv - vec2(${a(t.anchorX)}, ${a(t.anchorY)});
    float rayDist = length(rayDelta);
    if (rayDist > 0.02 && rayDist < 0.78) {
      float ang = atan(rayDelta.y, rayDelta.x);
      float angDiff = mod(ang - ${a(t.dirRad)} + 3.14159, 6.28318) - 3.14159;
      float cone = smoothstep(${a(t.spreadRad)}, 0.0, abs(angDiff));
      float shafts = 0.5 + 0.5 * sin(ang * 24.0 + t * 0.45) * cos(ang * 13.0 - t * 0.30);
      float breath = 0.72 + 0.28 * sin(t * 0.65);
      float radial = smoothstep(0.02, 0.14, rayDist) * smoothstep(0.78, 0.22, rayDist);
      col += ${g(t.color)} * cone * shafts * breath * radial * ${a(t.alpha)} * u_intensity;
    }
  }`)}if(o.steam?.length&&e.push(`  if (totalSteam > 0.001) {
    vec3 normTint = steamTintAcc / max(0.0001, totalSteam);
    float bgLuma = dot(col, vec3(0.299, 0.587, 0.114));
    float brightBg = smoothstep(0.55, 0.86, bgLuma);
    float sAmt = clamp(totalSteam, 0.0, 0.42);
    col = mix(col, col * vec3(0.84, 0.86, 0.88), brightBg * smoothstep(0.02, 0.26, sAmt) * 0.28);
    float screenCap = mix(0.28, 0.42, brightBg);
    col = 1.0 - (1.0 - col) * (1.0 - normTint * clamp(sAmt, 0.0, screenCap));
  }`),o.glows?.length&&o.glows.forEach((t,r)=>{e.push(`  {
    float gPulse = 0.55 * sin(t * ${a(t.freq)} + ${a(t.phase)}) + 0.30 * sin(t * ${a(t.freq*1.63)} + ${a(t.phase+1.1)}) + 0.15 * sin(t * ${a(t.freq*2.7)} + ${a(r*.9)});
    float dG = length((imgUv - vec2(${a(t.x)}, ${a(t.y)})) * vec2(1.0, ${a(t.aspectY)}));
    col += ${g(t.color)} * exp(-dG * dG * ${a(t.falloff)}) * (${a(t.amplitude)} * gPulse) * u_intensity;
  }`)}),o.dust){const t=o.dust;e.push(`  if (imgUv.x > ${a(t.xMin)} && imgUv.y < ${a(t.yMax)}) {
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
        float areaFade = smoothstep(${a(t.xMin)}, ${a(t.xMin+.13)}, imgUv.x) * smoothstep(${a(t.yMax)}, ${a(t.yMax-.18)}, imgUv.y);
        col += ${g(t.color)} * speck * twinkle * areaFade * ${a(t.alpha)} * u_intensity;
      }
    }
  }`)}return e.push(`  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`),s.push(e.join(`
`)),s.join(`
`)}const re=`
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`,se=1.5;function O(o,s,e){const t=o.createShader(s);if(!t)throw new Error("createShader_failed");if(o.shaderSource(t,e),o.compileShader(t),!o.getShaderParameter(t,o.COMPILE_STATUS)){const r=o.getShaderInfoLog(t)||"compile_error";throw o.deleteShader(t),new Error(r)}return t}function ie(o,s){const e=o.getContext("webgl",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"low-power",preserveDrawingBuffer:!1});if(!e)return s.onFallback?.("webgl_unavailable"),{setActive:()=>{},updateScene:()=>{},destroy:()=>{}};let t=!1,r=!0,l=null,n=0,m=0,p=performance.now(),h=1920,y=1080,d=!1,w=!1,U=0,E=24,$=s.presetId,_=s.stillSrc;const Y=s.intensity??1,Z=s.speed??1;let k=null;const D=new Map;let u=null;const A=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,A),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),e.STATIC_DRAW);const F=e.createTexture(),P=J();e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,F),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,P.size,P.size,0,e.RGBA,e.UNSIGNED_BYTE,P.data);const R=e.createTexture();e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,R),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,1),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR);function z(i){const f=D.get(i);if(f)return f;const x=q(i);if(!x)return null;k||(k=O(e,e.VERTEX_SHADER,re));const M=O(e,e.FRAGMENT_SHADER,oe(x)),c=e.createProgram();if(!c)throw new Error("createProgram_failed");if(e.attachShader(c,k),e.attachShader(c,M),e.linkProgram(c),e.deleteShader(M),!e.getProgramParameter(c,e.LINK_STATUS)){const K=e.getProgramInfoLog(c)||"link_error";throw e.deleteProgram(c),new Error(K)}const v={program:c,texLoc:e.getUniformLocation(c,"u_tex"),noiseLoc:e.getUniformLocation(c,"u_noise"),canvasResLoc:e.getUniformLocation(c,"u_canvasRes"),imgResLoc:e.getUniformLocation(c,"u_imgRes"),timeLoc:e.getUniformLocation(c,"u_time"),intensityLoc:e.getUniformLocation(c,"u_intensity"),speedLoc:e.getUniformLocation(c,"u_speed")};return D.set(i,v),v}function j(){const i=o.getBoundingClientRect(),f=Math.min(window.devicePixelRatio||1,se),x=Math.max(2,Math.round(i.width*f)),M=Math.max(2,Math.round(i.height*f));(o.width!==x||o.height!==M)&&(o.width=x,o.height=M),e.viewport(0,0,o.width,o.height)}function L(){if(t||!d||!u)return;j(),e.useProgram(u.program),e.bindBuffer(e.ARRAY_BUFFER,A);const i=e.getAttribLocation(u.program,"a_pos");if(e.enableVertexAttribArray(i),e.vertexAttribPointer(i,2,e.FLOAT,!1,0,0),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,R),e.uniform1i(u.texLoc,0),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,F),e.uniform1i(u.noiseLoc,1),e.uniform2f(u.canvasResLoc,o.width,o.height),e.uniform2f(u.imgResLoc,h,y),e.uniform1f(u.timeLoc,n),e.uniform1f(u.intensityLoc,Y),e.uniform1f(u.speedLoc,Z),e.drawArrays(e.TRIANGLES,0,6),!w){const f=e.getError();if(f!==e.NO_ERROR){T(),d=!1,s.onFallback?.(`webgl_draw_err:${f}`);return}w=!0,s.onReady?.()}}function T(){l!==null&&(cancelAnimationFrame(l),l=null)}function I(i){if(t||!r||document.hidden){l=null;return}l=requestAnimationFrame(I);const f=1e3/Math.max(12,E);if(i-m<f-1.5)return;const x=Math.min(.1,(i-p)/1e3);p=i,m=i,n+=x,L()}function B(){t||!r||document.hidden||l!==null||(p=performance.now(),m=0,l=requestAnimationFrame(I))}function W(i,f){if(t)return;w=!1,d=!1;const x=q(f);if(!x){s.onFallback?.(`unknown_preset:${f}`);return}E=x.targetFps??24;try{u=z(f)}catch(v){s.onFallback?.(v instanceof Error?v.message:"shader_init_failed");return}const M=++U,c=new Image;/^https?:\/\//i.test(i)&&(c.crossOrigin="anonymous"),c.decoding="async",c.onload=()=>{if(!(t||M!==U))try{for(;e.getError()!==e.NO_ERROR;);h=c.naturalWidth||1920,y=c.naturalHeight||1080,e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,R),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,1),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,c);const v=e.getError();if(v!==e.NO_ERROR){s.onFallback?.(`webgl_tex_err:${v}`);return}d=!0,L(),d&&B()}catch(v){s.onFallback?.(v instanceof Error?v.message:"webgl_tex_upload_failed")}},c.onerror=()=>{t||M!==U||s.onFallback?.(`still_load_failed:${i}`)},c.src=i}const G=new ResizeObserver(()=>{!t&&d&&L()});G.observe(o);const V=()=>{document.hidden?T():r&&d&&B()};document.addEventListener("visibilitychange",V);const H=i=>{i.preventDefault(),T(),s.onFallback?.("webgl_context_lost")};return o.addEventListener("webglcontextlost",H),W(_,$),{setActive(i){t||r===i||(r=i,r?(d&&L(),B()):T())},updateScene(i,f){if(!t){if(i===_&&f===$){d&&s.onReady?.();return}_=i,$=f,W(i,f)}},destroy(){if(!t){t=!0,T(),G.disconnect(),document.removeEventListener("visibilitychange",V),o.removeEventListener("webglcontextlost",H);for(const i of D.values())e.deleteProgram(i.program);D.clear(),k&&e.deleteShader(k),R&&e.deleteTexture(R),F&&e.deleteTexture(F),A&&e.deleteBuffer(A)}}}}export{ie as createSceneFxController};
