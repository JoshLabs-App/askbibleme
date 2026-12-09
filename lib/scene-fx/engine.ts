import { createNoiseLut256 } from "./noise-lut";
import { getSceneFxPreset } from "./presets";
import { buildFragmentShader } from "./shader-builder";
import type { SceneFxController, SceneFxControllerOptions, SceneFxPresetId } from "./types";

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const MAX_DPR = 1.5;

type CompiledProgramEntry = {
  program: WebGLProgram;
  texLoc: WebGLUniformLocation | null;
  noiseLoc: WebGLUniformLocation | null;
  canvasResLoc: WebGLUniformLocation | null;
  imgResLoc: WebGLUniformLocation | null;
  timeLoc: WebGLUniformLocation | null;
  intensityLoc: WebGLUniformLocation | null;
  speedLoc: WebGLUniformLocation | null;
};

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("createShader_failed");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || "compile_error";
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

/**
 * 极轻独立微动效 WebGL 引擎：
 * - 单 WebGL 上下文 + 单主底图纹理槽复用 + 1 张共享 256×256 LUT 噪声贴图；
 * - 硬上限 24fps、dpr <= 1.5；
 * - 切后台、离屏或 setActive(false) 立即停跑（0% GPU）；
 * - 任何异常或 contextlost 触发静默 onFallback，绝不影响主程序。
 */
export function createSceneFxController(
  canvas: HTMLCanvasElement,
  options: SceneFxControllerOptions,
): SceneFxController {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });

  if (!gl) {
    options.onFallback?.("webgl_unavailable");
    return {
      setActive: () => {},
      updateScene: () => {},
      destroy: () => {},
    };
  }

  let disposed = false;
  let active = true;
  let rafId: number | null = null;
  let simTime = 0;
  let lastDrawMs = 0;
  let prevTickMs = performance.now();
  let imgWidth = 1920;
  let imgHeight = 1080;
  let textureReady = false;
  let readyNotified = false;
  let loadToken = 0;
  let targetFps = 24;
  let currentPresetId: SceneFxPresetId = options.presetId;
  let currentStillSrc = options.stillSrc;
  const intensity = options.intensity ?? 1.0;
  const speed = options.speed ?? 1.0;

  let vertShader: WebGLShader | null = null;
  const programCache = new Map<SceneFxPresetId, CompiledProgramEntry>();
  let activeProg: CompiledProgramEntry | null = null;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  // 共享噪声 LUT 纹理（Texture Unit 1）
  const noiseTex = gl.createTexture();
  const lut = createNoiseLut256();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, noiseTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lut.size, lut.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut.data);

  // 单底图复用纹理槽（Texture Unit 0）
  const mainTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, mainTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  function ensureProgram(presetId: SceneFxPresetId): CompiledProgramEntry | null {
    const cached = programCache.get(presetId);
    if (cached) return cached;

    const preset = getSceneFxPreset(presetId);
    if (!preset) return null;

    if (!vertShader) {
      vertShader = compileShader(gl!, gl!.VERTEX_SHADER, VERT_SRC);
    }
    const fs = compileShader(gl!, gl!.FRAGMENT_SHADER, buildFragmentShader(preset));
    const program = gl!.createProgram();
    if (!program) throw new Error("createProgram_failed");
    gl!.attachShader(program, vertShader);
    gl!.attachShader(program, fs);
    gl!.linkProgram(program);
    gl!.deleteShader(fs);
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      const info = gl!.getProgramInfoLog(program) || "link_error";
      gl!.deleteProgram(program);
      throw new Error(info);
    }

    const entry: CompiledProgramEntry = {
      program,
      texLoc: gl!.getUniformLocation(program, "u_tex"),
      noiseLoc: gl!.getUniformLocation(program, "u_noise"),
      canvasResLoc: gl!.getUniformLocation(program, "u_canvasRes"),
      imgResLoc: gl!.getUniformLocation(program, "u_imgRes"),
      timeLoc: gl!.getUniformLocation(program, "u_time"),
      intensityLoc: gl!.getUniformLocation(program, "u_intensity"),
      speedLoc: gl!.getUniformLocation(program, "u_speed"),
    };
    programCache.set(presetId, entry);
    return entry;
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(2, Math.round(rect.width * dpr));
    const h = Math.max(2, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  function drawFrame() {
    if (disposed || !textureReady || !activeProg) return;
    resizeCanvas();
    gl!.useProgram(activeProg.program);

    gl!.bindBuffer(gl!.ARRAY_BUFFER, quadBuf);
    const aPos = gl!.getAttribLocation(activeProg.program, "a_pos");
    gl!.enableVertexAttribArray(aPos);
    gl!.vertexAttribPointer(aPos, 2, gl!.FLOAT, false, 0, 0);

    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, mainTex);
    gl!.uniform1i(activeProg.texLoc, 0);

    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, noiseTex);
    gl!.uniform1i(activeProg.noiseLoc, 1);

    gl!.uniform2f(activeProg.canvasResLoc, canvas.width, canvas.height);
    gl!.uniform2f(activeProg.imgResLoc, imgWidth, imgHeight);
    gl!.uniform1f(activeProg.timeLoc, simTime);
    gl!.uniform1f(activeProg.intensityLoc, intensity);
    gl!.uniform1f(activeProg.speedLoc, speed);
    gl!.drawArrays(gl!.TRIANGLES, 0, 6);

    if (!readyNotified) {
      const drawErr = gl!.getError();
      if (drawErr !== gl!.NO_ERROR) {
        stopLoop();
        textureReady = false;
        options.onFallback?.(`webgl_draw_err:${drawErr}`);
        return;
      }
      readyNotified = true;
      options.onReady?.();
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tick(now: number) {
    if (disposed || !active || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(tick);

    const minInterval = 1000 / Math.max(12, targetFps);
    if (now - lastDrawMs < minInterval - 1.5) return;

    const dt = Math.min(0.1, (now - prevTickMs) / 1000);
    prevTickMs = now;
    lastDrawMs = now;
    simTime += dt;
    drawFrame();
  }

  function startLoop() {
    if (disposed || !active || document.hidden || rafId !== null) return;
    prevTickMs = performance.now();
    lastDrawMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function loadScene(stillSrc: string, presetId: SceneFxPresetId) {
    if (disposed) return;
    readyNotified = false;
    textureReady = false;
    const preset = getSceneFxPreset(presetId);
    if (!preset) {
      options.onFallback?.(`unknown_preset:${presetId}`);
      return;
    }
    targetFps = preset.targetFps ?? 24;
    try {
      activeProg = ensureProgram(presetId);
    } catch (err) {
      options.onFallback?.(err instanceof Error ? err.message : "shader_init_failed");
      return;
    }

    const token = ++loadToken;
    const img = new Image();
    if (/^https?:\/\//i.test(stillSrc)) {
      img.crossOrigin = "anonymous";
    }
    img.decoding = "async";
    img.onload = () => {
      if (disposed || token !== loadToken) return;
      try {
        while (gl!.getError() !== gl!.NO_ERROR) {
          // 清理旧纹理或前序调用残留错误，避免误判
        }
        imgWidth = img.naturalWidth || 1920;
        imgHeight = img.naturalHeight || 1080;
        gl!.activeTexture(gl!.TEXTURE0);
        gl!.bindTexture(gl!.TEXTURE_2D, mainTex);
        gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, 1);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, img);
        const texErr = gl!.getError();
        if (texErr !== gl!.NO_ERROR) {
          options.onFallback?.(`webgl_tex_err:${texErr}`);
          return;
        }
        textureReady = true;
        drawFrame();
        if (textureReady) startLoop();
      } catch (err) {
        options.onFallback?.(err instanceof Error ? err.message : "webgl_tex_upload_failed");
      }
    };
    img.onerror = () => {
      if (disposed || token !== loadToken) return;
      options.onFallback?.(`still_load_failed:${stillSrc}`);
    };
    img.src = stillSrc;
  }

  const ro = new ResizeObserver(() => {
    if (!disposed && textureReady) drawFrame();
  });
  ro.observe(canvas);

  const onVisibility = () => {
    if (document.hidden) stopLoop();
    else if (active && textureReady) startLoop();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    options.onFallback?.("webgl_context_lost");
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  loadScene(currentStillSrc, currentPresetId);

  return {
    setActive(nextActive: boolean) {
      if (disposed || active === nextActive) return;
      active = nextActive;
      if (active) {
        if (textureReady) drawFrame();
        startLoop();
      } else {
        stopLoop();
      }
    },
    updateScene(stillSrc: string, presetId: SceneFxPresetId) {
      if (disposed) return;
      if (stillSrc === currentStillSrc && presetId === currentPresetId) {
        if (textureReady) options.onReady?.();
        return;
      }
      currentStillSrc = stillSrc;
      currentPresetId = presetId;
      loadScene(stillSrc, presetId);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      for (const entry of programCache.values()) {
        gl.deleteProgram(entry.program);
      }
      programCache.clear();
      if (vertShader) gl.deleteShader(vertShader);
      if (mainTex) gl.deleteTexture(mainTex);
      if (noiseTex) gl.deleteTexture(noiseTex);
      if (quadBuf) gl.deleteBuffer(quadBuf);
    },
  };
}
