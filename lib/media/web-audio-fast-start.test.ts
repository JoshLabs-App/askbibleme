import { describe, expect, it } from "vitest";
import {
  areMediaAudioUrlsEquivalent,
  extractMusicUploadsKey,
  resolveDirectMediaAudioUrl,
} from "./web-audio-fast-start";

describe("web-audio-fast-start", () => {
  it("extracts music/uploads key from relative and absolute URLs", () => {
    expect(extractMusicUploadsKey("/music/uploads/0e63e309.mp3")).toBe(
      "music/uploads/0e63e309.mp3",
    );
    expect(extractMusicUploadsKey("https://askbible.me/music/uploads/0e63e309.mp3?v=1")).toBe(
      "music/uploads/0e63e309.mp3",
    );
    expect(
      extractMusicUploadsKey(
        "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev/music/uploads/0e63e309.mp3",
      ),
    ).toBe("music/uploads/0e63e309.mp3");
    expect(extractMusicUploadsKey("https://media.fhl.net/unvdavid/43/43_001.mp3")).toBeNull();
    expect(extractMusicUploadsKey("blob:https://askbible.me/abc-123")).toBeNull();
  });

  it("resolves /music/uploads directly to the active R2 media endpoint without 307 hop", () => {
    expect(
      resolveDirectMediaAudioUrl("/music/uploads/0e63e309.mp3", "https://media.askbible.me"),
    ).toBe("https://media.askbible.me/music/uploads/0e63e309.mp3");

    expect(
      resolveDirectMediaAudioUrl(
        "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev/audio/golden-verses/JHN-3-16-32kbps.mp3",
        "https://media.askbible.me",
      ),
    ).toBe("https://media.askbible.me/audio/golden-verses/JHN-3-16-32kbps.mp3");

    expect(
      resolveDirectMediaAudioUrl(
        "https://media.fhl.net/unvdavid/43/43_001.mp3",
        "https://media.askbible.me",
      ),
    ).toBe("https://media.fhl.net/unvdavid/43/43_001.mp3");
  });

  it("treats relative /music/uploads and direct R2 URLs for the same file as equivalent", () => {
    expect(
      areMediaAudioUrlsEquivalent(
        "/music/uploads/0e63e309.mp3",
        "https://media.askbible.me/music/uploads/0e63e309.mp3",
      ),
    ).toBe(true);
    expect(
      areMediaAudioUrlsEquivalent(
        "https://askbible.me/music/uploads/0e63e309.mp3",
        "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev/music/uploads/0e63e309.mp3",
      ),
    ).toBe(true);
    expect(
      areMediaAudioUrlsEquivalent(
        "/music/uploads/0e63e309.mp3",
        "https://media.askbible.me/music/uploads/other.mp3",
      ),
    ).toBe(false);
  });
});
