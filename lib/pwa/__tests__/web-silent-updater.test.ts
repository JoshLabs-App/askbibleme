import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWebFallbackBridge, isDevBundleId } from "@/kernel/src/bridge/web-fallback";
import {
  clearSwapAttempt,
  hasAlreadyAttemptedSwap,
  recordSwapAttempt,
} from "@/kernel/src/updater/silent-updater";

function installMemorySessionStorage() {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "window", {
    value: { sessionStorage: storage },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
  return store;
}

describe("web-silent-updater", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installMemorySessionStorage();
  });

  it("identifies dev and placeholder bundleIds", () => {
    expect(isDevBundleId("")).toBe(true);
    expect(isDevBundleId(null)).toBe(true);
    expect(isDevBundleId("dev-local")).toBe(true);
    expect(isDevBundleId("development")).toBe(true);
    expect(isDevBundleId("unknown")).toBe(true);
    expect(isDevBundleId("20261208-dev")).toBe(true);
    expect(isDevBundleId("20261208-0dadc7b")).toBe(false);
  });

  it("never triggers pack.readyToSwap when running a dev bundleId", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bundleId: "20261208-0dadc7b" }),
    });
    vi.stubGlobal("fetch", fetchSpy);
    const emit = vi.fn();

    const bridge = createWebFallbackBridge(emit, "20261208-dev", "2026-12-08T04:13:03.010Z");
    const result = await bridge.call("pack.checkNow");

    expect(result).toEqual({
      hasUpdate: false,
      bundleId: "20261208-dev",
      pendingBundleId: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it("reports no update when remote bundleId matches current production bundleId", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bundleId: "20261208-0dadc7b" }),
    });
    vi.stubGlobal("fetch", fetchSpy);
    const emit = vi.fn();

    const bridge = createWebFallbackBridge(emit, "20261208-0dadc7b", "2026-12-08T04:13:06Z");
    const result = await bridge.call("pack.checkNow");

    expect(result).toEqual({
      hasUpdate: false,
      bundleId: "20261208-0dadc7b",
      pendingBundleId: null,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
  });

  it("emits pack.readyToSwap when a newer production bundleId is live", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bundleId: "20261208-0dadc7b" }),
    });
    vi.stubGlobal("fetch", fetchSpy);
    const emit = vi.fn();

    const bridge = createWebFallbackBridge(emit, "20261207-aaa1111", "2026-12-07T04:13:06Z");
    const result = await bridge.call("pack.checkNow");

    expect(result).toEqual({
      hasUpdate: true,
      bundleId: "20261207-aaa1111",
      pendingBundleId: "20261208-0dadc7b",
    });
    expect(emit).toHaveBeenCalledWith("pack.readyToSwap", { bundleId: "20261208-0dadc7b" });
  });

  it("blocks repeated automatic swap attempts to the same target bundleId", () => {
    const now = 1_700_000_000_000;
    expect(hasAlreadyAttemptedSwap("20261208-dev", "20261208-0dadc7b", now)).toBe(false);

    recordSwapAttempt("20261208-dev", "20261208-0dadc7b", now);
    expect(hasAlreadyAttemptedSwap("20261208-dev", "20261208-0dadc7b", now + 10_000)).toBe(true);
    expect(hasAlreadyAttemptedSwap("20261208-dev", "20261208-9999999", now + 10_000)).toBe(false);
    expect(
      hasAlreadyAttemptedSwap("20261208-dev", "20261208-0dadc7b", now + 31 * 60 * 1000),
    ).toBe(false);

    recordSwapAttempt("20261208-dev", "20261208-0dadc7b", now);
    clearSwapAttempt();
    expect(hasAlreadyAttemptedSwap("20261208-dev", "20261208-0dadc7b", now + 10_000)).toBe(false);
  });
});
