import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import type {
  ExploreHomeLocalizedText,
  ExploreModulesBundle,
  ExploreModulesExploreHome,
  ExploreModulesRemoteStagedModule,
} from "@/lib/explore/explore-modules-bundle-types";
import {
  type ExploreStagedEntry,
} from "@/lib/explore/explore-staged-entries";

function resolveUiText(locale: AppLocale, zh: string, en: string): string {
  if (locale === "en") return en;
  if (locale === "zh-TW") return toZhTwText(zh);
  return zh;
}

function getExploreHomeConfig(bundle: ExploreModulesBundle): ExploreModulesExploreHome {
  return bundle.exploreHome ?? { visibleStagedEntryIds: [] };
}

function resolveExploreHomeLocalizedText(
  locale: AppLocale,
  text: ExploreHomeLocalizedText | undefined,
  fallbackZh: string,
  fallbackEn: string,
): string {
  if (!text) return resolveUiText(locale, fallbackZh, fallbackEn);
  if (locale === "en") {
    return (text.en || text.zh || fallbackEn).trim() || fallbackEn;
  }
  if (locale === "zh-TW") {
    const raw = (text.zhTw || text.zh || fallbackZh).trim() || fallbackZh;
    return toZhTwText(raw);
  }
  return (text.zh || fallbackZh).trim() || fallbackZh;
}

export function resolveExploreStagedEntryLabel(
  entry: ExploreStagedEntry,
  locale: AppLocale,
  bundle: ExploreModulesBundle,
): string {
  const remote = getExploreHomeConfig(bundle).entryLabels?.[entry.id];
  if (remote) {
    return resolveExploreHomeLocalizedText(locale, remote, entry.labelZh, entry.labelEn);
  }
  return resolveUiText(locale, entry.labelZh, entry.labelEn);
}

export function getExploreStagedRemoteModule(
  bundle: ExploreModulesBundle,
  entryId: string,
): ExploreModulesRemoteStagedModule | null {
  const remoteModule = getExploreHomeConfig(bundle).remoteModules?.[entryId];
  if (!remoteModule || typeof remoteModule !== "object") return null;
  return remoteModule;
}

export function hasExploreStagedRemotePoolContent(module: ExploreModulesRemoteStagedModule): boolean {
  return Boolean(module.categories?.length && module.bookAbbrToId && Object.keys(module.bookAbbrToId).length > 0);
}
