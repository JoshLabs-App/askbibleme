import { spawn } from "node:child_process";

export type FfmpegResult = { ok: true } | { ok: false; message: string };

/**
 * 跑一次 ffmpeg（`-hide_banner -loglevel error -y` 已带上），收集 stderr 作为失败原因。
 * 自然视频转码 / 截帧、音乐上传转码同源（准则 A+）。只在服务端用。
 * @param missingHint 本机找不到 ffmpeg 时给用户看的提示。
 */
export function runFfmpeg(args: string[], missingHint: string): Promise<FfmpegResult> {
  return new Promise((resolve) => {
    const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
      stdio: ["ignore", "ignore", "pipe"],
    });
    let err = "";
    ff.stderr?.on("data", (d: Buffer) => {
      err += d.toString();
    });
    ff.on("error", (e: NodeJS.ErrnoException) => {
      resolve({ ok: false, message: e.code === "ENOENT" ? missingHint : e.message });
    });
    ff.on("close", (code) => {
      if (code === 0) resolve({ ok: true });
      else resolve({ ok: false, message: err.trim() || `ffmpeg 退出码 ${code}` });
    });
  });
}
