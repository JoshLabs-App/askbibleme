import type { GenerationRole } from "@/lib/admin/generation-roles-types";

export const INFO_EDITION_V4_COMPILE_ROLE_ID = "info_edition_v4_compile" as const;
export const INFO_EDITION_V4_REVIEW_ROLE_ID = "info_edition_v4_review" as const;
export const INFO_EDITION_V4_REVISE_ROLE_ID = "info_edition_v4_revise" as const;

type InfoEditionV4RolePhase = "compile" | "review" | "revise";

function v4PhaseFromRoleId(roleId: string): InfoEditionV4RolePhase | null {
  if (roleId === INFO_EDITION_V4_COMPILE_ROLE_ID) return "compile";
  if (roleId === INFO_EDITION_V4_REVIEW_ROLE_ID) return "review";
  if (roleId === INFO_EDITION_V4_REVISE_ROLE_ID) return "revise";
  return null;
}



