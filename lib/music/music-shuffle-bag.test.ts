import { describe, expect, it } from "vitest";
import {
  advanceShuffleBagEntry,
  peekNextShuffleBagEntry,
  reconcileShuffleBagEntry,
  retreatShuffleBagEntry,
  syncSelectedShuffleBagEntry,
  type MusicShuffleAlbumBag,
  type ShuffleRng,
} from "./music-shuffle-bag";

function makeSeqRng(values: number[]): ShuffleRng {
  let i = 0;
  return () => {
    const v = values[i % values.length]!;
    i += 1;
    return v;
  };
}

describe("music shuffle bag", () => {
  it("plays every track once per round without repeats before reshuffling", () => {
    const ids = ["a", "b", "c", "d", "e"];
    let bag: MusicShuffleAlbumBag | undefined;
    const rng = makeSeqRng([0.13, 0.71, 0.37, 0.91, 0.52, 0.05]);
    const round1: string[] = [];

    for (let i = 0; i < ids.length; i += 1) {
      const res = advanceShuffleBagEntry(ids, bag, { wrap: true }, rng);
      bag = res.entry;
      expect(res.trackId).not.toBeNull();
      round1.push(res.trackId!);
    }

    expect(new Set(round1).size).toBe(ids.length);
    expect(round1.sort()).toEqual([...ids].sort());
  });

  it("never repeats the last track immediately when wrapping to a new round", () => {
    const ids = ["a", "b", "c"];
    const rngZero: ShuffleRng = () => 0;
    const rngOne: ShuffleRng = () => 0.99;

    // Even with a deterministic rng that puts the last track first, boundary guard swaps it.
    let bag: MusicShuffleAlbumBag = {
      order: ["a", "b", "c"],
      cursor: 2,
      lastPlayedId: "c",
    };

    const nextZero = advanceShuffleBagEntry(ids, bag, { wrap: true }, rngZero);
    expect(nextZero.trackId).not.toBe("c");

    const nextOne = advanceShuffleBagEntry(ids, bag, { wrap: true }, rngOne);
    expect(nextOne.trackId).not.toBe("c");
  });

  it("returns null at bag end when wrap is false", () => {
    const ids = ["a", "b"];
    const bag: MusicShuffleAlbumBag = {
      order: ["a", "b"],
      cursor: 1,
      lastPlayedId: "b",
    };
    const res = advanceShuffleBagEntry(ids, bag, { wrap: false });
    expect(res.trackId).toBeNull();
    expect(res.entry.cursor).toBe(1);
  });

  it("retreats precisely to the previously played track and wraps cleanly at head", () => {
    const ids = ["a", "b", "c"];
    let bag: MusicShuffleAlbumBag = {
      order: ["b", "c", "a"],
      cursor: 2,
      lastPlayedId: "a",
    };

    const r1 = retreatShuffleBagEntry(ids, bag);
    expect(r1.trackId).toBe("c");
    expect(r1.entry.cursor).toBe(1);

    const r2 = retreatShuffleBagEntry(ids, r1.entry);
    expect(r2.trackId).toBe("b");
    expect(r2.entry.cursor).toBe(0);

    const r3 = retreatShuffleBagEntry(ids, r2.entry);
    expect(r3.trackId).toBe("a");
    expect(r3.entry.cursor).toBe(2);
  });

  it("syncs cursor when user explicitly selects a track", () => {
    const ids = ["a", "b", "c", "d"];
    const bag: MusicShuffleAlbumBag = {
      order: ["d", "a", "c", "b"],
      cursor: 0,
      lastPlayedId: "d",
    };

    const synced = syncSelectedShuffleBagEntry(ids, bag, "c");
    expect(synced.cursor).toBe(2);
    expect(synced.lastPlayedId).toBe("c");

    const next = advanceShuffleBagEntry(ids, synced, { wrap: true });
    expect(next.trackId).toBe("b");
  });

  it("peeks next track without mutating cursor or order", () => {
    const ids = ["a", "b", "c"];
    const bag: MusicShuffleAlbumBag = {
      order: ["c", "a", "b"],
      cursor: 0,
      lastPlayedId: "c",
    };
    expect(peekNextShuffleBagEntry(ids, bag)).toBe("a");
    expect(peekNextShuffleBagEntry(ids, { ...bag, cursor: 2 })).toBeNull();
  });

  it("reconciles added and removed catalog tracks without breaking position", () => {
    const bag: MusicShuffleAlbumBag = {
      order: ["a", "b", "c"],
      cursor: 1,
      lastPlayedId: "b",
    };
    // Remove 'a' (before cursor) and add 'd'
    const reconciled = reconcileShuffleBagEntry(["b", "c", "d"], bag, () => 0.5);
    expect(reconciled.cursor).toBe(0);
    expect(reconciled.order[0]).toBe("b");
    expect(new Set(reconciled.order)).toEqual(new Set(["b", "c", "d"]));
  });

  it("handles single-track albums without infinite loops", () => {
    const ids = ["only"];
    let bag: MusicShuffleAlbumBag | undefined;
    const r1 = advanceShuffleBagEntry(ids, bag, { wrap: true });
    expect(r1.trackId).toBe("only");
    const r2 = advanceShuffleBagEntry(ids, r1.entry, { wrap: true });
    expect(r2.trackId).toBe("only");
    const r3 = retreatShuffleBagEntry(ids, r2.entry);
    expect(r3.trackId).toBe("only");
  });
});
