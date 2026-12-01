import { type ReactNode } from "react";
import { AppShellProviders } from "@/app/(app-shell)/app-shell-providers";
import type { AppLocale } from "@/lib/i18n/config";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import bootstrapShell from "../generated/bootstrap-shell.json";

export default function AppShellFrame({ children }: { children: ReactNode }) {
  const verseFallbackByLocale = bootstrapShell.verseFallbackByLocale as unknown as Record<
    AppLocale,
    HomeVerseEntry[]
  >;
  return <AppShellProviders verseFallbackByLocale={verseFallbackByLocale}>{children}</AppShellProviders>;
}
