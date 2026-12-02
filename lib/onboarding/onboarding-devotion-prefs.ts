const ONBOARDING_COMPLETED_KEY = "askbible-onboarding-completed";
const SELECTED_COMPANION_NEEDS_KEY = "askbible-selected-companion-needs";
const ONBOARDING_NICKNAME_KEY = "askbible-onboarding-nickname";

export type CompanionNeedId =
  | "quiet"
  | "encouragement"
  | "start_reading"
  | "understand_bible"
  | "daily_closeness";

function storageAvailable(): boolean {
  return typeof localStorage !== "undefined";
}


export function readOnboardingNicknameSync(): string {
  if (!storageAvailable()) return "";
  try {
    return localStorage.getItem(ONBOARDING_NICKNAME_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export async function completeOnboardingDevotionIntro(
  selectedCompanionNeeds: CompanionNeedId[],
  nickname?: string,
): Promise<void> {
  if (!storageAvailable()) return;
  try {
    const trimmed = (nickname ?? "").trim();
    localStorage.setItem(ONBOARDING_COMPLETED_KEY, "1");
    localStorage.setItem(SELECTED_COMPANION_NEEDS_KEY, JSON.stringify(selectedCompanionNeeds));
    localStorage.setItem(ONBOARDING_NICKNAME_KEY, trimmed);
  } catch {
    /* ignore */
  }
}
