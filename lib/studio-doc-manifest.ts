import { STUDIO_DOC_ENTRIES } from "./studio-config";

/** 附加文档元数据（仅存浏览器 manifest；正文在 STUDIO_STORAGE_KEY） */
type StudioExtraDocMeta = {
  labelEn: string;
  labelZh: string;
  remark: string;
};

type StudioDocManifest = {
  version: 1;
  /** 附加文档 id 顺序（内置十条始终在前，由 buildDocOrder 合成） */
  extraOrder: string[];
  extras: Record<string, StudioExtraDocMeta>;
};

const STUDIO_EXTRA_ID_RE =
  /^ext-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUILTIN_IDS = STUDIO_DOC_ENTRIES.map((e) => e.id);

export function isExtraStudioDocId(id: string): boolean {
  return STUDIO_EXTRA_ID_RE.test(id);
}



