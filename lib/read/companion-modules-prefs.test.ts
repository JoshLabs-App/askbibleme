import { describe, expect, it } from "vitest";
import {
  getCompanionSermonMeta,
  isCompanionSermonAudio,
  registerCompanionSermonAudio,
} from "./companion-modules-prefs";

describe("companion-modules-prefs", () => {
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
