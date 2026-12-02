"use client";

import Link from "next/link";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { normalizeInfoEditionCompareMarkdown } from "@/lib/bible/info-edition-v1-format";
import { askbibleReadPath, parseAskbibleReadLink } from "@/lib/bible/parse-askbible-read-link";

function stripSectionByHeading(
  markdown: string,
  headingPatterns: RegExp[],
): string {
  if (!markdown.trim()) return markdown;
  const lines = markdown.split(/\r?\n/);
  const keep: string[] = [];
  let i = 0;

  const isHeading = (line: string): { level: number; text: string } | null => {
    const m = line.match(/^(#{1,6})\s+(.*\S)\s*$/);
    if (!m) return null;
    return { level: m[1]!.length, text: m[2]! };
  };

  while (i < lines.length) {
    const heading = isHeading(lines[i] ?? "");
    if (heading && heading.level <= 3 && headingPatterns.some((re) => re.test(heading.text))) {
      const startLevel = heading.level;
      i += 1;
      while (i < lines.length) {
        const nextHeading = isHeading(lines[i] ?? "");
        if (nextHeading && nextHeading.level <= startLevel) break;
        i += 1;
      }
      continue;
    }
    keep.push(lines[i] ?? "");
    i += 1;
  }

  return keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const components: Partial<Components> = {
  h1: ({ children }) => (
    <h2 className="read-info-edition-h1">{children}</h2>
  ),
  h2: ({ children }) => (
    <h3 className="read-info-edition-h2">{children}</h3>
  ),
  h3: ({ children }) => (
    <h4 className="read-info-edition-h3">{children}</h4>
  ),
  p: ({ children }) => (
    <p className="read-info-edition-p">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="mb-2.5 ml-4 list-disc space-y-1 text-[0.875rem] leading-[1.68] marker:text-amber-800/40 dark:marker:text-stone-500/55">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2.5 ml-4 list-decimal space-y-1 text-[0.875rem] leading-[1.68] marker:text-amber-800/40 dark:marker:text-stone-500/55">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="text-amber-950/80 dark:text-stone-300/85">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-amber-950/95 dark:text-stone-100">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 space-y-2 border-l-[3px] border-ab-amber-800 py-0.5 pl-3 text-[0.9rem] leading-relaxed text-[var(--ab-c-amber-800)] dark:border-ab-amber-800 dark:text-ab-amber-300 [&>p]:mb-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-t border-amber-900/10 dark:border-stone-600/25" />,
  a: ({ href, children }) => {
    const parsed = parseAskbibleReadLink(href ?? "");
    if (parsed) {
      return (
        <Link
          href={askbibleReadPath(parsed)}
          className="read-info-edition-link underline decoration-amber-800/35 underline-offset-2 dark:decoration-stone-500/45"
        >
          {children}
        </Link>
      );
    }
    if (href?.startsWith("/read/")) {
      return (
        <Link
          href={href}
          className="read-info-edition-link underline decoration-amber-800/35 underline-offset-2 dark:decoration-stone-500/45"
        >
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        className="read-info-edition-link underline decoration-amber-800/35 underline-offset-2 dark:decoration-stone-500/45"
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  },
};

export function ReadChapterInfoEditionMarkdown({
  content,
  hideKeyScenes = false,
}: {
  content: string;
  hideKeyScenes?: boolean;
}) {
  let trimmed = normalizeInfoEditionCompareMarkdown(content);
  if (hideKeyScenes) {
    trimmed = stripSectionByHeading(trimmed, [/^关键画面$/, /^Key\s+Scenes$/i, /^Key\s+Visuals$/i]);
  }
  if (!trimmed) return null;
  return (
    <div className="read-chapter-info-edition-md select-text">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {trimmed}
      </ReactMarkdown>
    </div>
  );
}
