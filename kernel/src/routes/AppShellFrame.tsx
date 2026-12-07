import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { AppShellProviders } from "@/components/app-shell/AppShellProviders";
import { CuvChapterAudioVoiceProvider } from "@/components/bible/CuvChapterAudioVoiceContext";
import { MediaPlaybackCoordinatorProvider } from "@/components/media/MediaPlaybackCoordinatorProvider";
import { MusicShellPlaybackProvider } from "@/components/music/MusicShellPlaybackContext";
import { ParchmentShellRouteEffect } from "@/components/shell/ParchmentShellRouteEffect";
import type { AppLocale } from "@/lib/i18n/config";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import bootstrapShell from "../generated/bootstrap-shell.json";
import { runWhenIdle } from "../utils/view-transition";

const LazyMemberReadingSyncBridge = lazy(() =>
  import("@/components/member/MemberReadingSyncBridge").then((m) => ({
    default: m.MemberReadingSyncBridge,
  })),
);
const LazyAchievementFeedbackLayer = lazy(() =>
  import("@/components/achievements/AchievementFeedbackLayer").then((m) => ({
    default: m.AchievementFeedbackLayer,
  })),
);
const LazyAskBibleAgentBridge = lazy(() =>
  import("@/components/app-shell/AskBibleAgentBridge").then((m) => ({
    default: m.AskBibleAgentBridge,
  })),
);

export default function AppShellFrame({ children }: { children: ReactNode }) {
  const [idleReady, setIdleReady] = useState(false);

  useEffect(() => runWhenIdle(() => setIdleReady(true), 500), []);

  const verseFallbackByLocale = bootstrapShell.verseFallbackByLocale as unknown as Record<
    AppLocale,
    HomeVerseEntry[]
  >;
  return (
    <CuvChapterAudioVoiceProvider>
      <MusicShellPlaybackProvider>
        <MediaPlaybackCoordinatorProvider>
          <ParchmentShellRouteEffect />
          <AppShellProviders verseFallbackByLocale={verseFallbackByLocale}>{children}</AppShellProviders>
          {idleReady ? (
            <Suspense fallback={null}>
              <LazyMemberReadingSyncBridge />
              <LazyAchievementFeedbackLayer />
              <LazyAskBibleAgentBridge />
            </Suspense>
          ) : null}
        </MediaPlaybackCoordinatorProvider>
      </MusicShellPlaybackProvider>
    </CuvChapterAudioVoiceProvider>
  );
}
