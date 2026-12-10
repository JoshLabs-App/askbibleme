/**
 * 热更包清单签名（O-71 / D-364）。
 *
 * 新壳（iOS / 安卓「最后一版」）只认签过名的清单：`pack-manifest.signed.json`（预览档 `pack-manifest-preview.signed.json`），
 * 旧壳继续读不带签名的 `pack-manifest.json`，两者内容一致。
 *
 * 信封格式（三端一致，改了必须同时改 Swift / Kotlin 并发新版——实际上就是永远别改）：
 *   { "format": "askbible-pack-signed-v1", "keyId": "primary"|"backup",
 *     "payload": "<pack-manifest.json 原文>", "signature": "<base64url，ECDSA P-256 / SHA-256，r||s 共 64 字节>" }
 * 壳对 payload 的 UTF-8 字节验签，验过才解析 payload；文件 sha256 由 payload 里的清单兜住。
 *
 * 私钥只在本机：~/Desktop/APP/00/projects/01AskBible/pack-signing/{primary,backup}.pem（或环境变量 ASKBIBLE_PACK_SIGNING_KEY 指向的 pem）。
 * 钥匙代际 primary(1) < backup(2) < cold(3)：壳一旦见过更高代际签的 stable 清单，就永久拒收低代际。
 * 主钥泄露时：改用 backup 签名（`ASKBIBLE_PACK_SIGNING_KEY_ID=backup`）发一次 stable，primary 即在所有在线设备上作废，无需发版。
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const SIGNED_FORMAT = "askbible-pack-signed-v1";
export const SIGNED_MANIFEST_FILENAME = "pack-manifest.signed.json";
export const SIGNED_PREVIEW_MANIFEST_FILENAME = "pack-manifest-preview.signed.json";

/** 与 iOS `AppPackSignature.swift`、安卓 `AppPackSignature.kt` 内置公钥逐字一致（`tools/check-contracts.mjs` 核对）。 */
export const PACK_PUBLIC_KEYS = {
  primary:
    "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHb5cEqLxE0KFkwqVO2q5ZCIuaWoCEyL1tbFrunCcIm/ZgXz8anEyCzB2BhBI1RSog61bN2KCzXJc5rZdDuOB+w==",
  // 第三把冷备：backup 也用掉 / 泄露时再换它（私钥建议离线存放）
  cold: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE0Ke6qHk3fibQgIWMvZIQPlQewtWHCpKD2FCFQ9I9ohM3wBnyKX9ui+DMDGqI386Tt2l6YhuNWJro1RTtT4FAGA==",
  backup:
    "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7NWHA/E4qP4dFud2wTa0QYro2WoHaJlI3S37LQW9X/IxQTz0ooShJbVv2TS4D/SJsDzWIonWvVe/pmlIGfXv4w==",
};

const DEFAULT_KEY_DIR = path.join(os.homedir(), "Desktop", "APP", "00", "projects", "01AskBible", "pack-signing");

export function resolveSigningKey() {
  const keyId = (process.env.ASKBIBLE_PACK_SIGNING_KEY_ID || "primary").trim();
  if (!PACK_PUBLIC_KEYS[keyId]) throw new Error(`未知签名钥 keyId=${keyId}`);
  const keyPath = process.env.ASKBIBLE_PACK_SIGNING_KEY || path.join(DEFAULT_KEY_DIR, `${keyId}.pem`);
  if (!fs.existsSync(keyPath)) return null;
  return { keyId, pem: fs.readFileSync(keyPath, "utf8") };
}

const toB64Url = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64Url = (s) => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64");

export function signManifestText(manifestText, { keyId, pem }) {
  const signature = crypto.sign("sha256", Buffer.from(manifestText, "utf8"), { key: pem, dsaEncoding: "ieee-p1363" });
  const envelope = { format: SIGNED_FORMAT, keyId, payload: manifestText, signature: toB64Url(signature) };
  if (verifyEnvelope(envelope) !== manifestText) throw new Error("签名自检失败：私钥与内置公钥不匹配");
  return JSON.stringify(envelope) + "\n";
}

/** 验签通过返回 payload 原文，否则返回 null。和壳的规则一致：只认内置两把公钥。 */
export function verifyEnvelope(envelope) {
  if (!envelope || envelope.format !== SIGNED_FORMAT || typeof envelope.payload !== "string") return null;
  const pub = PACK_PUBLIC_KEYS[envelope.keyId];
  if (!pub) return null;
  const sig = fromB64Url(envelope.signature || "");
  if (sig.length !== 64) return null;
  const key = crypto.createPublicKey({ key: Buffer.from(pub, "base64"), format: "der", type: "spki" });
  const ok = crypto.verify("sha256", Buffer.from(envelope.payload, "utf8"), { key, dsaEncoding: "ieee-p1363" }, sig);
  return ok ? envelope.payload : null;
}
