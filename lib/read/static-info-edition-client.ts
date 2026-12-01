"use client";

import {
  INFO_EDITION_GUIDE_V2_EN_ROLE_ID,
  INFO_EDITION_GUIDE_V2_ROLE_ID,
  INFO_EDITION_GUIDE_V2_ROLE_LABEL,
  INFO_EDITION_GUIDE_V2_EN_ROLE_LABEL,
  INFO_EDITION_V1_PUBLISH_ROLE_ID,
  type InfoEditionReaderVariant,
} from "@/lib/bible/info-edition-v1-publish";
import type { InfoEditionV1PublishedChapter } from "@/lib/bible/info-edition-v1-published-types";

const PUBLISHED_URL = "/read/info-edition-v1-published.json";
const ROLES_URL = "/read/generation-roles.json";

type PublishedFile = {
  chapters?: Record<string, InfoEditionV1PublishedChapter>;
};

type RolesFile = {
  roles?: { id: string; label: string }[];
};

const GUIDE_V2_ROLE_LABEL_ALIASES = [
  INFO_EDITION_GUIDE_V2_ROLE_LABEL,
  INFO_EDITION_GUIDE_V2_EN_ROLE_LABEL,
  "引导版V2",
  "引导版",
  "Guide V2",
  "Guide V2 EN",
] as const;

let publishedPromise: Promise<PublishedFile | null> | null = null;
let rolesPromise: Promise<RolesFile | null> | null = null;

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function loadPublished(): Promise<PublishedFile | null> {
  if (!publishedPromise) {
    publishedPromise = fetchJson<PublishedFile>(PUBLISHED_URL).then((result) => {
      /** 失败别记死：下次调用应该有机会重新拉取，而不是永远拿到 null。 */
      if (result === null) publishedPromise = null;
      return result;
    });
  }
  return publishedPromise;
}

function loadRoles(): Promise<RolesFile | null> {
  if (!rolesPromise) {
    rolesPromise = fetchJson<RolesFile>(ROLES_URL).then((result) => {
      if (result === null) rolesPromise = null;
      return result;
    });
  }
  return rolesPromise;
}

function infoEditionChapterKey(bookId: string, chapter: number): string {
  return `${bookId.trim().toUpperCase()}:${chapter}`;
}

function infoEditionReaderChapterKey(bookId: string, chapter: number, roleId: string): string {
  return `${infoEditionChapterKey(bookId, chapter)}:${roleId}`;
}

function resolveReaderGuideRoleId(roles: { id: string; label: string }[]): string {
  const byLabel = roles.find((r) =>
    (GUIDE_V2_ROLE_LABEL_ALIASES as readonly string[]).includes(r.label.trim()),
  );
  if (byLabel) return byLabel.id;
  const byId = roles.find((r) => r.id === INFO_EDITION_GUIDE_V2_ROLE_ID);
  return byId?.id ?? INFO_EDITION_GUIDE_V2_ROLE_ID;
}

function readerVariantToRoleId(
  variant: InfoEditionReaderVariant,
  roles: { id: string; label: string }[],
): string {
  if (variant === "guide") return resolveReaderGuideRoleId(roles);
  return INFO_EDITION_V1_PUBLISH_ROLE_ID;
}

function isReaderInfoEditionRole(roleId: string, roleLabel: string): boolean {
  if (roleId === INFO_EDITION_V1_PUBLISH_ROLE_ID) return true;
  if (roleId === "info_edition_v1_en") return true;
  return /^基础版|^讲解版/.test(roleLabel.trim());
}

function isReaderGuideEditionRole(roleId: string, roleLabel: string): boolean {
  if (roleId === INFO_EDITION_GUIDE_V2_ROLE_ID) return true;
  if (roleId === INFO_EDITION_GUIDE_V2_EN_ROLE_ID) return true;
  return (GUIDE_V2_ROLE_LABEL_ALIASES as readonly string[]).includes(roleLabel.trim());
}

function publishedChapterMatchesReaderRole(
  ch: Pick<InfoEditionV1PublishedChapter, "roleId" | "roleLabel">,
  targetRoleId: string,
  variant: InfoEditionReaderVariant,
): boolean {
  if (ch.roleId === targetRoleId) return true;
  if (variant === "info") return isReaderInfoEditionRole(ch.roleId, ch.roleLabel);
  return isReaderGuideEditionRole(ch.roleId, ch.roleLabel);
}

type BookShardChapter = {
  exploreMarkdown?: string;
  exploreEnMarkdown?: string;
  infoMarkdown?: string;
  infoEnMarkdown?: string;
};

const bookShardCache = new Map<string, Promise<Record<string, BookShardChapter> | null>>();

function isNativePackRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return (
    Boolean((window as unknown as { __ASKBIBLE_NATIVE_SHELL__?: boolean }).__ASKBIBLE_NATIVE_SHELL__) ||
    proto === "askbible-pack:" ||
    host === "appassets.androidplatform.net"
  );
}

function loadBookShard(bookId: string): Promise<Record<string, BookShardChapter> | null> {
  const norm = bookId.trim().toUpperCase();
  const hit = bookShardCache.get(norm);
  if (hit) return hit;
  const p = fetchJson<Record<string, BookShardChapter>>(`/read/info-edition/${norm}.json`).then((res) => {
    if (res === null) bookShardCache.delete(norm);
    return res;
  });
  bookShardCache.set(norm, p);
  return p;
}

/** 网页 & 原生壳同源：优先走 /local-db/info-edition（原生 0ms SQLite）与按卷分片 /read/info-edition/{BOOK}.json（~150KB），兜底整包 JSON。 */
export async function fetchStaticInfoEditionChapter(
  bookId: string,
  chapter: number,
  variant: InfoEditionReaderVariant,
  opts?: { roleId?: string | null },
): Promise<InfoEditionV1PublishedChapter | null> {
  const normBook = bookId.trim().toUpperCase();
  const explicitRoleId = opts?.roleId?.trim() || "";
  const wantEn = explicitRoleId === "info_edition_v1_en" || explicitRoleId === INFO_EDITION_GUIDE_V2_EN_ROLE_ID;

  // 1. 原生壳 0ms SQLite 直查桥
  if (isNativePackRuntime()) {
    try {
      const qs = new URLSearchParams({ book: normBook, ch: String(chapter) });
      const res = await fetch(`/local-db/info-edition?${qs.toString()}`);
      if (res.ok) {
        const local = (await res.json()) as BookShardChapter;
        const md =
          variant === "guide"
            ? wantEn
              ? local.exploreEnMarkdown || local.exploreMarkdown
              : local.exploreMarkdown
            : wantEn
              ? local.infoEnMarkdown || local.infoMarkdown
              : local.infoMarkdown;
        if (md?.trim()) {
          const resolvedRole =
            explicitRoleId || (variant === "guide" ? INFO_EDITION_GUIDE_V2_ROLE_ID : INFO_EDITION_V1_PUBLISH_ROLE_ID);
          return {
            bookId: normBook,
            chapter,
            roleId: resolvedRole,
            roleLabel: variant === "guide" ? INFO_EDITION_GUIDE_V2_ROLE_LABEL : "基础版",
            profileId: "static",
            profileName: "static",
            charCount: md.length,
            markdown: md,
            publishedAt: "",
          };
        }
      }
    } catch {
      // Fall through to shard / published JSON
    }
  }

  // 2. 按卷静态轻量分片（避免一次性拉取 18.1 MB 全库 JSON）
  const shard = await loadBookShard(normBook);
  const shardChap = shard?.[String(chapter)];
  if (shardChap) {
    const md =
      variant === "guide"
        ? wantEn
          ? shardChap.exploreEnMarkdown || shardChap.exploreMarkdown
          : shardChap.exploreMarkdown
        : wantEn
          ? shardChap.infoEnMarkdown || shardChap.infoMarkdown
          : shardChap.infoMarkdown;
    if (md?.trim()) {
      const resolvedRole =
        explicitRoleId || (variant === "guide" ? INFO_EDITION_GUIDE_V2_ROLE_ID : INFO_EDITION_V1_PUBLISH_ROLE_ID);
      return {
        bookId: normBook,
        chapter,
        roleId: resolvedRole,
        roleLabel: variant === "guide" ? INFO_EDITION_GUIDE_V2_ROLE_LABEL : "基础版",
        profileId: "static",
        profileName: "static",
        charCount: md.length,
        markdown: md,
        publishedAt: "",
      };
    }
  }

  const [publishedFile, rolesFile] = await Promise.all([loadPublished(), loadRoles()]);
  const chapters = publishedFile?.chapters;
  if (!chapters) return null;

  const roles = Array.isArray(rolesFile?.roles) ? rolesFile.roles : [];
  const targetRoleId = explicitRoleId || readerVariantToRoleId(variant, roles);
  const readerKey = infoEditionReaderChapterKey(bookId, chapter, targetRoleId);
  const fromReaderKey = chapters[readerKey];
  if (fromReaderKey?.markdown?.trim()) return fromReaderKey;

  const legacyKey = infoEditionChapterKey(bookId, chapter);
  const legacy = chapters[legacyKey];
  if (explicitRoleId) {
    if (legacy?.markdown?.trim() && legacy.roleId === explicitRoleId) return legacy;
    return null;
  }
  if (legacy?.markdown?.trim() && publishedChapterMatchesReaderRole(legacy, targetRoleId, variant)) {
    return legacy;
  }
  return null;
}
