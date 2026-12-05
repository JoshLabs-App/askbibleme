import { type ReactNode } from "react";
import { AppShellProviders } from "@/components/app-shell/AppShellProviders";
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
