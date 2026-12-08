import { describe, expect, it } from "vitest";
import { shouldShowReadScriptureAudioDock } from "@/lib/read/read-scripture-dock-visibility";

describe("shouldShowReadScriptureAudioDock", () => {
  it("stays visible on chapter and map pages even when not playing", () => {
    expect(
      shouldShowReadScriptureAudioDock({
        readChapterAudioAvailable: true,
        onChapterPage: true,
        onMapPage: false,
        playing: false,
        scripturePreparing: false,
      }),
    ).toBe(true);

    expect(
      shouldShowReadScriptureAudioDock({
        readChapterAudioAvailable: true,
        onChapterPage: false,
        onMapPage: true,
        playing: false,
        scripturePreparing: false,
      }),
    ).toBe(true);
  });

  it("hides when chapter audio is unavailable", () => {
    expect(
      shouldShowReadScriptureAudioDock({
        readChapterAudioAvailable: false,
        onChapterPage: false,
        onMapPage: true,
        playing: true,
        scripturePreparing: false,
      }),
    ).toBe(false);
  });
});
