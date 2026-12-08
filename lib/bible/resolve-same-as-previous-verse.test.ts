import { describe, expect, it } from "vitest";
import {
  buildVerseToPrimaryMap,
  collapseMergedChapterVerses,
  expandMergedVerseEnd,
  extractResolvedVerseRangeTexts,
  formatVerseNumberLabel,
  isSameAsPreviousVerseMarker,
  resolveSameAsPreviousVerseText,
} from "./resolve-same-as-previous-verse";
import { joinVerseRangeText } from "./join-verse-range-text";
import { formatScriptureVerseClipboard } from "./format-scripture-verse-clipboard";
import { hitsFromRows } from "./scripture-search";
import type { LoadedChapterVerse } from "./loaded-chapter-verse";
import { buildContrastByVerse, buildXrefsByVerse } from "@/components/bible/ReadChapterVerses-paragraph";

const mkVerse = (verse: number, text: string): LoadedChapterVerse => ({
  verse,
  text,
  speechParts: null,
  themeRepeatCount: 0,
  isGolden: false,
});

describe("isSameAsPreviousVerseMarker", () => {
  it("recognizes simplified, traditional, and OTB markers with optional punctuation", () => {
    expect(isSameAsPreviousVerseMarker("并于上节")).toBe(true);
    expect(isSameAsPreviousVerseMarker(" 并于上节。 ")).toBe(true);
    expect(isSameAsPreviousVerseMarker("併於上節")).toBe(true);
    expect(isSameAsPreviousVerseMarker("並於上節")).toBe(true);
    expect(isSameAsPreviousVerseMarker("（见上节）")).toBe(true);
    expect(isSameAsPreviousVerseMarker("（見上節）")).toBe(true);
  });

  it("does not misclassify normal verses containing 上节/节制", () => {
    expect(isSameAsPreviousVerseMarker("有了知识，又要加上节制；")).toBe(false);
    expect(isSameAsPreviousVerseMarker("「要孝敬父母，使你得福，在世长寿。」")).toBe(false);
    expect(isSameAsPreviousVerseMarker("凡遵守命令的，〔原文作审判；下节同〕。")).toBe(false);
  });
});

describe("collapseMergedChapterVerses", () => {
  it("merges EPH 6:2-3 into verse 2-3 and drops placeholder row", () => {
    const raw = [
      { verse: 1, text: "你们作儿女的，要在主里听从父母，这是理所当然的。" },
      { verse: 2, text: "「要孝敬父母，使你得福，在世长寿。」这是第一条带应许的诫命。" },
      { verse: 3, text: "并于上节" },
      { verse: 4, text: "你们作父亲的，不要惹儿女的气，只要照着主的教训和警戒养育他们。" },
    ];
    const collapsed = collapseMergedChapterVerses(raw);
    expect(collapsed.map((v) => ({ verse: v.verse, verseEnd: v.verseEnd, label: v.verseLabel }))).toEqual([
      { verse: 1, verseEnd: 1, label: "1" },
      { verse: 2, verseEnd: 3, label: "2-3" },
      { verse: 4, verseEnd: 4, label: "4" },
    ]);
    expect(collapsed[1]!.coveredVerses).toEqual([2, 3]);
    expect(buildVerseToPrimaryMap(collapsed).get(3)).toBe(2);
    expect(buildVerseToPrimaryMap(collapsed).get(2)).toBe(2);
  });

  it("merges PSA 8:6-8 three-verse chain into 6-8", () => {
    const raw = [
      { verse: 5, text: "你叫他比天使微小一点，并赐他荣耀尊贵为冠冕。" },
      { verse: 6, text: "你派他管理你手所造的，使万物……都服在他的脚下。" },
      { verse: 7, text: "并于上节" },
      { verse: 8, text: "并于上节" },
      { verse: 9, text: "耶和华—我们的主啊，你的名在全地何其美！" },
    ];
    const collapsed = collapseMergedChapterVerses(raw);
    expect(collapsed.map((v) => v.verseLabel)).toEqual(["5", "6-8", "9"]);
    expect(collapsed[1]!.coveredVerses).toEqual([6, 7, 8]);
  });

  it("leaves normal 1:1 translations unchanged", () => {
    const raw = [
      { verse: 1, text: "Children, obey your parents in the Lord: for this is right." },
      { verse: 2, text: "Honour thy father and mother; (which is the first commandment with promise;)" },
      { verse: 3, text: "That it may be well with thee, and thou mayest live long on the earth." },
    ];
    const collapsed = collapseMergedChapterVerses(raw);
    expect(collapsed.map((v) => v.verseLabel)).toEqual(["1", "2", "3"]);
  });
});

describe("extractResolvedVerseRangeTexts & joinVerseRangeText", () => {
  const eph6 = [
    { verse: 1, text: "你们作儿女的，要在主里听从父母，这是理所当然的。" },
    { verse: 2, text: "「要孝敬父母，使你得福，在世长寿。」这是第一条带应许的诫命。" },
    { verse: 3, text: "并于上节" },
    { verse: 4, text: "你们作父亲的，不要惹儿女的气。" },
  ];
  const psa8 = [
    { verse: 6, text: "使万物都服在他的脚下。" },
    { verse: 7, text: "并于上节" },
    { verse: 8, text: "并于上节" },
  ];

  it("deduplicates 6:1-3 without repeating verse 2 or emitting marker", () => {
    expect(extractResolvedVerseRangeTexts(eph6, [1, 2, 3])).toEqual([
      "你们作儿女的，要在主里听从父母，这是理所当然的。",
      "「要孝敬父母，使你得福，在世长寿。」这是第一条带应许的诫命。",
    ]);
    expect(joinVerseRangeText(eph6, 1, 3)).toBe(
      "你们作儿女的，要在主里听从父母，这是理所当然的。 「要孝敬父母，使你得福，在世长寿。」这是第一条带应许的诫命。",
    );
  });

  it("resolves single merged verse 6:3 back to verse 2 text", () => {
    expect(extractResolvedVerseRangeTexts(eph6, [3])).toEqual([
      "「要孝敬父母，使你得福，在世长寿。」这是第一条带应许的诫命。",
    ]);
    const map = new Map(eph6.map((v) => [v.verse, v.text]));
    expect(resolveSameAsPreviousVerseText(3, "并于上节", map)).toBe(eph6[1]!.text);
  });

  it("deduplicates three-verse chain 8:6-8", () => {
    expect(extractResolvedVerseRangeTexts(psa8, [6, 7, 8])).toEqual(["使万物都服在他的脚下。"]);
  });

  it("expands merged verse end across EPH 6:2-3 and PSA 8:6-8", () => {
    expect(expandMergedVerseEnd(eph6, 2, 2)).toBe(3);
    expect(expandMergedVerseEnd(eph6, 1, 1)).toBe(1);
    expect(expandMergedVerseEnd(psa8, 6, 6)).toBe(8);
  });
});

describe("contrast, xref, clipboard, and search helpers", () => {
  it("merges English contrast verses 2+3 under merged CUV 2-3 and skips CUV-trad placeholder", () => {
    const cuvCollapsed = collapseMergedChapterVerses([
      mkVerse(1, "你们作儿女的"),
      mkVerse(2, "「要孝敬父母……"),
      mkVerse(3, "并于上节"),
    ]);
    const contrastMap = buildContrastByVerse(
      [
        {
          translationId: "kjv",
          verses: [
            mkVerse(1, "Children, obey"),
            mkVerse(2, "Honour thy father and mother;"),
            mkVerse(3, "That it may be well with thee."),
          ],
        },
        {
          translationId: "cuv-trad",
          verses: [
            mkVerse(1, "你們作兒女的"),
            mkVerse(2, "「要孝敬父母……"),
            mkVerse(3, "併於上節"),
          ],
        },
      ],
      null,
      cuvCollapsed,
    );
    expect(contrastMap?.get(2)).toEqual([
      { translationId: "kjv", text: "Honour thy father and mother; That it may be well with thee." },
      { translationId: "cuv-trad", text: "「要孝敬父母……" },
    ]);
    expect(contrastMap?.get(3)).toBeUndefined();
  });

  it("merges xrefs from covered verses onto primary verse", () => {
    const cuvCollapsed = collapseMergedChapterVerses([
      { verse: 2, text: "「要孝敬父母……" },
      { verse: 3, text: "并于上节" },
    ]);
    const xrefs = buildXrefsByVerse(
      [
        {
          verse: 3,
          incoming: [],
          outgoing: [{ bookId: "EXO", chapter: 20, verseStart: 12, verseEnd: 12, priority: 1 }],
        },
      ],
      cuvCollapsed,
    );
    expect(xrefs?.get(2)?.outgoing).toHaveLength(1);
    expect(xrefs?.get(3)).toBeUndefined();
  });

  it("formats clipboard label with verseEnd range and filters placeholder rows from search hits", () => {
    expect(formatVerseNumberLabel(2, 3)).toBe("2-3");
    expect(
      formatScriptureVerseClipboard({
        bookName: "以弗所书",
        chapter: 6,
        verse: 2,
        verseEnd: 3,
        text: "「要孝敬父母，使你得福，在世长寿。」",
      }),
    ).toBe("以弗所书 6:2-3 「要孝敬父母，使你得福，在世长寿。」");

    const hits = hitsFromRows([
      { book_id: "EPH", chapter: 6, verse: 2, text: "「要孝敬父母……" },
      { book_id: "EPH", chapter: 6, verse: 3, text: "并于上节" },
      { book_id: "DEU", chapter: 28, verse: 14, text: "（见上节）" },
    ]);
    expect(hits.map((h) => h.verse)).toEqual([2]);
  });
});
