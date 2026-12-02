import "server-only";
import {
  infoEditionExternalDataRoot,
  isInfoEditionDiskSaveEnabled,
  isInfoEditionWritableDiskAvailable,
} from "@/lib/bible/info-edition-published-path";

/** 是否允许在服务器上启停全本批量（临时运维；仅 CLI 触发，无后台入口） */
export function isInfoEditionOnlineBatchEnabled(): boolean {
  return process.env.INFO_EDITION_BATCH_ONLINE === "1";
}

/** 批量结果直接写入挂载盘（如 Render `/var/data`），无需 scp */
export function isInfoEditionBatchOnProductionDisk(cwd: string): boolean {
  const root = infoEditionExternalDataRoot();
  if (!root || !isInfoEditionDiskSaveEnabled()) return false;
  return isInfoEditionWritableDiskAvailable(cwd);
}
