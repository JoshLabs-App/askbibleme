import fs from "node:fs";
import path from "node:path";
import type { InvalidPublishedChapterTask } from "@/lib/bible/info-edition-scan-invalid-published";
import type { InfoEditionReaderVariant } from "@/lib/bible/info-edition-v1-publish";

type InvalidPublishedScanSummary = {
  at: string;
  count: number;
  sample: {
    bookId: string;
    bookName: string;
    chapter: number;
    edition: InfoEditionReaderVariant;
    issues: string[];
  }[];
};


function infoEditionInvalidScanCachePath(cwd: string): string {
  return path.join(cwd, "data", "bible", "info-edition-v1-batch-invalid-scan.json");
}

function invalidTasksToSummary(
  tasks: InvalidPublishedChapterTask[],
): InvalidPublishedScanSummary {
  return {
    at: new Date().toISOString(),
    count: tasks.length,
    sample: tasks.slice(0, 8).map((t) => ({
      bookId: t.bookId,
      bookName: t.bookName,
      chapter: t.chapter,
      edition: t.edition,
      issues: t.issues.slice(0, 2),
    })),
  };
}

export function writeInvalidPublishedScanCache(
  cwd: string,
  tasks: InvalidPublishedChapterTask[],
): void {
  const p = infoEditionInvalidScanCachePath(cwd);
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(p, `${JSON.stringify(invalidTasksToSummary(tasks), null, 2)}\n`, "utf8");
}

