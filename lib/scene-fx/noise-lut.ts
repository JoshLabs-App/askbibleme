const LUT_SIZE = 256;

let cachedLut: Uint8Array | null = null;

function hashGrid(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  let h = (px * 374761393 + py * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function periodicSmoothNoise(u: number, v: number, period: number, seed: number): number {
  const gx = u * period;
  const gy = v * period;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hashGrid(x0, y0, period, seed);
  const n10 = hashGrid(x0 + 1, y0, period, seed);
  const n01 = hashGrid(x0, y0 + 1, period, seed);
  const n11 = hashGrid(x0 + 1, y0 + 1, period, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * 确定性生成 256×256 无缝平铺 RGBA 噪声 LUT，全生命周期仅构造 1 次：
 * - R: 低频主噪声（周期 8）
 * - G: 中频细节（周期 16）
 * - B: 高频纹理（周期 32）
 * - A: 独立错相哈希（周期 64）
 * 用于替代实时多层数学 FBM，大幅降低移动设备 GPU 功耗。
 */
export function createNoiseLut256(): { size: number; data: Uint8Array } {
  if (!cachedLut) {
    const data = new Uint8Array(LUT_SIZE * LUT_SIZE * 4);
    for (let y = 0; y < LUT_SIZE; y++) {
      const v = y / LUT_SIZE;
      for (let x = 0; x < LUT_SIZE; x++) {
        const u = x / LUT_SIZE;
        const r =
          periodicSmoothNoise(u, v, 8, 11) * 0.68 +
          periodicSmoothNoise(u, v, 16, 23) * 0.32;
        const g =
          periodicSmoothNoise(u, v, 16, 47) * 0.65 +
          periodicSmoothNoise(u, v, 32, 61) * 0.35;
        const b = periodicSmoothNoise(u, v, 32, 89);
        const a = hashGrid(x, y, LUT_SIZE, 131);

        const idx = (y * LUT_SIZE + x) * 4;
        data[idx] = Math.round(Math.min(1, Math.max(0, r)) * 255);
        data[idx + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
        data[idx + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
        data[idx + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
      }
    }
    cachedLut = data;
  }
  return { size: LUT_SIZE, data: cachedLut };
}
