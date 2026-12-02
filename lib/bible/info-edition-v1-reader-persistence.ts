import "server-only";
import {
  loadPublishedInfoEditionChapterAsync,
  publishInfoEditionFromGenerations,
} from "@/lib/bible/info-edition-v1-published-store";
import type { InfoEditionV1Generation } from "@/lib/bible/info-edition-v1-types";
import type {
  InfoEditionV1PublishedChapter,
} from "@/lib/bible/info-edition-v1-published-types";
import { readGenerationRolesSync } from "@/lib/admin/generation-roles-store";
import {
  parseInfoEditionReaderVariant,
  readerVariantFromRole,
  readerVariantToRoleId,
  type InfoEditionReaderVariant,
} from "@/lib/bible/info-edition-v1-publish";
import {
  getInfoEditionReaderCache as getCacheDisk,
} from "@/lib/bible/info-edition-v1-reader-cache";
import {
  isInfoEditionDiskSaveEnabled,
  isInfoEditionWritableDiskAvailable,
} from "@/lib/bible/info-edition-published-path";
import type { InfoEditionV1ReaderCacheResponse } from "@/lib/bible/info-edition-v1-reader-cache";

type InfoEditionReaderPersistence = "disk" | "none";

export type ResolvedInfoEditionReaderTarget = {
  variant: InfoEditionReaderVariant;
  roleId: string;
};

export function resolveInfoEditionReaderTarget(
  cwd: string,
  opts: { edition?: string | null; roleId?: string | null },
): ResolvedInfoEditionReaderTarget | { error: string } {
  const roles = readGenerationRolesSync(cwd).roles;
  const editionRaw = opts.edition?.trim() ?? "";
  const roleIdRaw = opts.roleId?.trim() ?? "";
  if (editionRaw && !parseInfoEditionReaderVariant(editionRaw)) {
    return { error: "无效的 edition（请使用 info 或 guide）。" };
  }
  const parsedVariant = parseInfoEditionReaderVariant(editionRaw);
  const variant = parsedVariant ?? "info";
  if (roleIdRaw) {
    const role = roles.find((it) => it.id === roleIdRaw);
    if (!role) {
      return { variant, roleId: readerVariantToRoleId(variant, roles) };
    }
    if (!parsedVariant) {
      return { variant: readerVariantFromRole(role), roleId: roleIdRaw };
    }
    const roleVariant = readerVariantFromRole(role);
    if (roleVariant !== variant) {
      return { variant, roleId: readerVariantToRoleId(variant, roles) };
    }
    return { variant, roleId: roleIdRaw };
  }
  return { variant, roleId: readerVariantToRoleId(variant, roles) };
}

export { isInfoEditionDiskSaveEnabled };

function getInfoEditionReaderPersistence(cwd = process.cwd()): InfoEditionReaderPersistence {
  if (isInfoEditionWritableDiskAvailable(cwd)) {
    return "disk";
  }
  return "none";
}

export async function getInfoEditionReaderCacheAsync(
  cwd: string,
  bookId: string,
  chapter: number,
  target: ResolvedInfoEditionReaderTarget,
): Promise<InfoEditionV1ReaderCacheResponse> {
  const bundled = await loadPublishedInfoEditionChapterAsync(cwd, bookId, chapter, {
    roleId: target.roleId,
    variant: target.variant,
  });
  if (bundled?.markdown.trim()) {
    return { status: "ready", published: bundled };
  }

  const mode = getInfoEditionReaderPersistence();
  if (mode === "disk") {
    return getCacheDisk(cwd, bookId, chapter, { roleId: target.roleId });
  }
  return { status: "missing" };
}

export async function publishInfoEditionFromGenerationsAsync(
  cwd: string,
  bookId: string,
  chapter: number,
  generations: InfoEditionV1Generation[],
  target: ResolvedInfoEditionReaderTarget,
): Promise<InfoEditionV1PublishedChapter | null> {
  const mode = getInfoEditionReaderPersistence();
  if (mode === "disk") {
    return publishInfoEditionFromGenerations(cwd, bookId, chapter, generations, {
      roleId: target.roleId,
    });
  }
  return null;
}
