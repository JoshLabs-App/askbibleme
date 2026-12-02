import type { GenerationRole } from "@/lib/admin/generation-roles-types";

export const INFO_EDITION_V3_CRITIQUE_ROLE_ID = "info_edition_v3_critique" as const;
export const INFO_EDITION_V3_REVISE_INFO_ROLE_ID = "info_edition_v3_revise_info" as const;
export const INFO_EDITION_V3_REVISE_GUIDE_ROLE_ID = "info_edition_v3_revise_guide" as const;

export type InfoEditionV3CorrectionPhase = "critique" | "revise_info" | "revise_guide";

export function correctionPhaseFromRoleId(roleId: string): InfoEditionV3CorrectionPhase | null {
  if (roleId === INFO_EDITION_V3_CRITIQUE_ROLE_ID) return "critique";
  if (roleId === INFO_EDITION_V3_REVISE_INFO_ROLE_ID) return "revise_info";
  if (roleId === INFO_EDITION_V3_REVISE_GUIDE_ROLE_ID) return "revise_guide";
  return null;
}



