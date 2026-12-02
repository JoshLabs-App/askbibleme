import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildLoginHrefForCurrentPath,
  isNativeAppShellRuntime,
  openAskBibleSignIn,
} from "./native-shell-auth";

describe("native-shell-auth", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds login href preserving /explore and inner paths instead of dropping to /web", () => {
    expect(buildLoginHrefForCurrentPath("/explore")).toBe("/login?next=%2Fexplore");
    expect(buildLoginHrefForCurrentPath("/read/JHN/3")).toBe("/login?next=%2Fread%2FJHN%2F3");
    expect(buildLoginHrefForCurrentPath("/")).toBe("/login?next=%2Fexplore");
  });

  it("delegates sign-in to native AskBibleBridge when inside iOS/Android shell", async () => {
    const callSpy = vi.fn().mockResolvedValue({ ok: true, openedNativeAuth: true });
    vi.stubGlobal("document", {
      documentElement: { dataset: { nativeShell: "1" } },
    });
    vi.stubGlobal("window", {
      location: { pathname: "/explore", search: "" },
      AskBibleBridge: { platform: "android", call: callSpy },
    });

    const pushSpy = vi.fn();
    expect(isNativeAppShellRuntime()).toBe(true);
    openAskBibleSignIn(pushSpy, "/explore");
    await Promise.resolve();

    expect(callSpy).toHaveBeenCalledWith("auth.signIn", { provider: "email" });
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it("navigates to /login?next=/explore on web browser", () => {
    vi.stubGlobal("document", {
      documentElement: { dataset: {} },
    });
    vi.stubGlobal("window", {
      location: { pathname: "/explore", search: "" },
    });

    const pushSpy = vi.fn();
    expect(isNativeAppShellRuntime()).toBe(false);
    openAskBibleSignIn(pushSpy, "/explore");
    expect(pushSpy).toHaveBeenCalledWith("/login?next=%2Fexplore");
  });
});
