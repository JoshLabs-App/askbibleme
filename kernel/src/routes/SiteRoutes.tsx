import { useEffect } from "react";
import { HomePrayerVerseFeedProvider } from "@/components/home/HomePrayerVerseFeedContext";
import { AppDownloadClient } from "@/components/install/AppDownloadClient";
import { SiteHome } from "@/components/site/SiteHome";
import { TvScreen } from "@/components/tvscreen/TvScreen";
import LoginPage from "@/app/(narrow-auth)/login/page";
import type { AppLocale } from "@/lib/i18n/config";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";
import "@/app/(app-shell)/narrow-parchment.css";
import bootstrapShell from "../generated/bootstrap-shell.json";
import { navigateSpa } from "../shims/next-navigation";

export function SiteHomeRoute() {
  useEffect(() => {
    try {
      const m = window.matchMedia;
      const standalone =
        Boolean(m && (m("(display-mode: standalone)").matches || m("(display-mode: fullscreen)").matches)) ||
        Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
      if (standalone) {
        navigateSpa(WEB_APP_HOME_PATH, { replace: true });
      }
    } catch {
      // Ignore
    }
  }, []);

  return <SiteHome />;
}

export function AppDownloadRoute() {
  return <AppDownloadClient />;
}

export function TvRoute() {
  const settings = bootstrapShell.natureSettings as typeof bootstrapShell.natureSettings & { posterSrc?: string };
  const videos = settings.videos.map((v) => ({
    id: v.id,
    src: v.src,
    title: v.title ?? "",
    posterSrc: v.previewFrameSrc || v.thumbSrc || settings.posterSrc || "",
  }));
  const fallback = bootstrapShell.verseFallbackByLocale as unknown as Record<AppLocale, HomeVerseEntry[]>;
  return (
    <HomePrayerVerseFeedProvider randomOrder fallbackByLocale={fallback}>
      <TvScreen videos={videos} translations={bootstrapShell.tvTranslations} />
    </HomePrayerVerseFeedProvider>
  );
}

export function LoginRoute() {
  return <LoginPage />;
}
