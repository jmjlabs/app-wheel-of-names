import { describe, expect, test } from "bun:test";
import {
  WheelEngine,
  buildWheelSectors,
  parseEntriesText,
  resolveSectorAtPointer,
} from "../src/wheel-engine";

describe("Weighted Angular Geometry & Pointer Resolution", () => {
  test("parses Name:Weight entries, allocates exact 2*PI angular sweep, and avoids seam color collisions", () => {
    const entries = parseEntriesText("Alice:3\nBob:1\nCharlie:1\nDiana:1\nEve:1\nFrank:1\nGrace:1\nHeidi:1\nIvan:1");
    expect(entries).toHaveLength(9);
    expect(entries[0]?.weight).toBe(3);

    const sectors = buildWheelSectors(entries);
    // Total weight = 3 + 8 = 11 -> Alice gets 3/11 of 2*PI
    expect(sectors[0]?.probability).toBeCloseTo(3 / 11, 8);
    expect(sectors[sectors.length - 1]?.endAngleRad).toBeCloseTo(Math.PI * 2, 8);

    // 9 entries (9 % 8 == 0) would naively assign swatch 0 to index 8, colliding with index 0!
    // Seam guard must assign a distinct swatch to the final slice:
    expect(sectors[8]?.colorHex).not.toBe(sectors[0]?.colorHex);
  });

  test("lands deterministically inside the pre-selected winning sector upon spin completion", () => {
    let seed = 101;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const engine = new WheelEngine("Rust:4\nGo:2\nTypeScript:2\nJava:1", rng);

    for (let round = 0; round < 15; round++) {
      const plan = engine.startSpin(2.0, 5);
      let pegTicks = 0;

      for (let step = 0; step < 120; step++) {
        const out = engine.stepTick(0.02);
        if (out.crossedPeg) pegTicks += 1;
      }

      expect(engine.getPhase()).toBe("WINNER");
      expect(pegTicks).toBeGreaterThan(10);

      // Verify final physical wheel angle places `plan.sectorIndex` directly under the 3 o'clock pointer!
      const landedIdx = resolveSectorAtPointer(
        engine.getSectors(),
        engine.getRotationRad()
      );
      expect(landedIdx).toBe(plan.sectorIndex);
    }

    expect(engine.getHistory()).toHaveLength(15);

    // Elimination raffle removes winner cleanly and shrinks active pool
    const lastWin = engine.getActiveWinner()!;
    expect(engine.removeEntryById(lastWin.id)).toBe(true);
    expect(engine.getSectors()).toHaveLength(3);
  });
});
