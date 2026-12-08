import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCompanionModulesPrefsSnapshot,
  getCompanionSermonMeta,
  isCompanionSermonAudio,
  registerCompanionSermonAudio,
  toggleCompanionModule,
  writeCompanionModulesPrefs,
} from "./companion-modules-prefs";

function createMockWindow() {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<() => void>>();
  return {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
    addEventListener: (type: string, fn: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (ev: Event) => {
      for (const fn of listeners.get(ev.type) ?? []) fn();
      return true;
    },
  };
}

describe("companion-modules-prefs", () => {
  beforeEach(() => {
    vi.stubGlobal("window", createMockWindow());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults all 5 companion modules to false and toggles independently", () => {
    const initial = getCompanionModulesPrefsSnapshot();
    expect(initial).toEqual({
      guide: false,
      info: false,
      chadao: false,
      tingdao: false,
      kandao: false,
      discoverHintDismissed: false,
    });

    expect(toggleCompanionModule("guide")).toBe(true);
    expect(toggleCompanionModule("info")).toBe(true);
    writeCompanionModulesPrefs({ chadao: true });

    expect(getCompanionModulesPrefsSnapshot()).toEqual({
      guide: true,
      info: true,
      chadao: true,
      tingdao: false,
      kandao: false,
      discoverHintDismissed: false,
    });

    expect(toggleCompanionModule("guide")).toBe(false);
    expect(getCompanionModulesPrefsSnapshot().guide).toBe(false);
    expect(getCompanionModulesPrefsSnapshot().info).toBe(true);
  });

  it("registers and resolves companion sermon audio urls and metadata", () => {
    const url = "https://td-audio.askbible.me/audio/macarthur/john-024.m4a";
    expect(isCompanionSermonAudio(url)).toBe(true);
    expect(isCompanionSermonAudio("https://media.askbible.me/music/quiet-01.mp3")).toBe(false);

    registerCompanionSermonAudio(url, {
      title: "第1课 耶稣为何偏在安息日医治38年的瘫子？",
      speaker: "麦克阿瑟",
      bookId: "JHN",
      chapter: 5,
    });
    const meta = getCompanionSermonMeta(url);
    expect(meta).toEqual({
      title: "第1课 耶稣为何偏在安息日医治38年的瘫子？",
      speaker: "麦克阿瑟",
      bookId: "JHN",
      chapter: 5,
    });
  });
});
