import { describe, expect, it } from "vitest";
import kandaoIndexRaw from "@/data/kandao-chapter-index.json";
import { scriptureBooks } from "@/lib/bible/scripture-books";

type KandaoSceneMeta = {
  sceneId: string;
  title: string;
  titleEn: string;
};

type KandaoBookEntry = {
  kandaoId?: string;
  era: string;
  place: string;
  year: string;
  world: string;
  routes: number;
  scenes?: Record<string, string>;
};

const KANDAO_INDEX = kandaoIndexRaw as {
  domain: string;
  scenes: Record<string, KandaoSceneMeta>;
  books: Record<string, KandaoBookEntry>;
};

describe("kandao-chapter-index", () => {
  it("covers all 66 canonical AskBible bookIds including JHN, EXO, MAT, ACT", () => {
    expect(scriptureBooks).toHaveLength(66);
    const missing = scriptureBooks
      .map((b) => b.bookId)
      .filter((id) => !KANDAO_INDEX.books[id]);
    expect(missing).toEqual([]);

    for (const book of scriptureBooks) {
      const entry = KANDAO_INDEX.books[book.bookId];
      expect(entry.place.trim().length).toBeGreaterThan(0);
      expect(entry.year.trim().length).toBeGreaterThan(0);
      expect(entry.kandaoId?.trim().length).toBeGreaterThan(0);
    }

    expect(KANDAO_INDEX.books.JHN.kandaoId).toBe("JOHN");
    expect(KANDAO_INDEX.books.EXO.kandaoId).toBe("EXOD");
    expect(KANDAO_INDEX.books.MAT.kandaoId).toBe("MATT");
    expect(KANDAO_INDEX.books.ACT.kandaoId).toBe("ACTS");
  });

  it("maps all 10 3D historical scenes to valid scene metadata", () => {
    expect(KANDAO_INDEX.books.GEN.scenes?.["1"]).toBe("creation");
    expect(KANDAO_INDEX.books.GEN.scenes?.["22"]).toBe("moriah");
    expect(KANDAO_INDEX.books.GEN.scenes?.["33"]).toBe("ch33");
    expect(KANDAO_INDEX.books.EXO.scenes?.["14"]).toBe("exodus");
    expect(KANDAO_INDEX.books["1KI"].scenes?.["6"]).toBe("kingdom");
    expect(KANDAO_INDEX.books["1KI"].scenes?.["18"]).toBe("carmel");
    expect(KANDAO_INDEX.books.MAT.scenes?.["5"]).toBe("galilee");
    expect(KANDAO_INDEX.books.MRK.scenes?.["4"]).toBe("galilee");
    expect(KANDAO_INDEX.books.LUK.scenes?.["24"]).toBe("calvary");
    expect(KANDAO_INDEX.books.JHN.scenes?.["19"]).toBe("calvary");
    expect(KANDAO_INDEX.books.ACT.scenes?.["17"]).toBe("athens");
    expect(KANDAO_INDEX.books.REV.scenes?.["1"]).toBe("patmos");

    for (const entry of Object.values(KANDAO_INDEX.books)) {
      for (const sceneId of Object.values(entry.scenes ?? {})) {
        expect(KANDAO_INDEX.scenes[sceneId]).toBeDefined();
      }
    }
  });
});
