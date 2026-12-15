import { cryptoUniformFloat } from "./rng";
import type {
  SpinHistoryRecord,
  SpinPlan,
  WheelEntry,
  WheelPhase,
  WheelSector,
} from "./types";

const TWO_PI = Math.PI * 2;

const EDITORIAL_WHEEL_SWATCHES: ReadonlyArray<string> = [
  "#1B634B", // Forest Emerald
  "#243B53", // Deep Slate
  "#56C29C", // Bright Mint
  "#8D5B4C", // Warm Terracotta
  "#2F4858", // Charcoal Teal
  "#C49A45", // Editorial Ochre
  "#3E6B5C", // Sage Pine
  "#5C5470", // Muted Plum
];

export function normalizeAngle(rad: number): number {
  return ((rad % TWO_PI) + TWO_PI) % TWO_PI;
}

/**
 * Parses newline-delimited participant lines supporting optional `:weight` suffixes
 * (e.g., `Ada Lovelace:3`, `Alan Turing`, `Grace Hopper:2`).
 */
export function parseEntriesText(rawText: string): WheelEntry[] {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const entries: WheelEntry[] = [];
  let seq = 1;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    let label = trimmed;
    let weight = 1;

    const match = /^(.+?):(\d+(?:\.\d+)?)$/.exec(trimmed);
    if (match) {
      const candidateLabel = match[1]!.trim();
      const candidateWeight = Number.parseFloat(match[2]!);
      if (candidateLabel && Number.isFinite(candidateWeight) && candidateWeight > 0) {
        label = candidateLabel;
        weight = Math.min(1000, candidateWeight);
      }
    }

    entries.push({
      id: `ent_${seq++}`,
      label,
      weight,
      enabled: true,
    });
  }

  return entries;
}

export function serializeEntriesText(entries: ReadonlyArray<WheelEntry>): string {
  return entries
    .filter((e) => e.enabled)
    .map((e) => (e.weight !== 1 ? `${e.label}:${e.weight}` : e.label))
    .join("\n");
}

/**
 * Computes contiguous angular sectors `[startAngleRad, endAngleRad)` proportional
 * to each active entry's positive weight, assigning adjacent-contrast colors so
 * neighboring slices never share the exact same swatch (including wrap-around index 0 vs N-1).
 */
export function buildWheelSectors(entries: ReadonlyArray<WheelEntry>): WheelSector[] {
  const active = entries.filter((e) => e.enabled && e.weight > 0);
  if (active.length === 0) return [];

  const totalWeight = active.reduce((sum, e) => sum + e.weight, 0);
  const sectors: WheelSector[] = [];
  let cursorRad = 0;

  for (let i = 0; i < active.length; i++) {
    const entry = active[i]!;
    const prob = entry.weight / totalWeight;
    const isLast = i === active.length - 1;
    const sweep = isLast ? Math.max(0, TWO_PI - cursorRad) : prob * TWO_PI;

    let colorIdx = i % EDITORIAL_WHEEL_SWATCHES.length;
    if (isLast && active.length > 1 && colorIdx === 0) {
      colorIdx = 2; // Prevent final slice matching slice 0 color across seam
    }

    sectors.push({
      entry: { ...entry },
      startAngleRad: cursorRad,
      endAngleRad: cursorRad + sweep,
      sweepRad: sweep,
      probability: prob,
      colorHex: EDITORIAL_WHEEL_SWATCHES[colorIdx]!,
    });
    cursorRad += sweep;
  }

  return sectors;
}

/**
 * Given wheel clockwise rotation `wheelRotationRad` and stationary pointer needle
 * at angle `0` (3 o'clock right-hand side), resolves which sector lies directly
 * beneath the needle: `localWheelAngle = normalizeAngle(-wheelRotationRad)`.
 */
export function resolveSectorAtPointer(
  sectors: ReadonlyArray<WheelSector>,
  wheelRotationRad: number
): number {
  if (sectors.length === 0) return -1;
  const pointerLocalRad = normalizeAngle(-wheelRotationRad);

  for (let i = 0; i < sectors.length; i++) {
    const s = sectors[i]!;
    if (pointerLocalRad >= s.startAngleRad && pointerLocalRad < s.endAngleRad) {
      return i;
    }
  }
  return sectors.length - 1;
}

/** Smooth quintic ease-out deceleration curve `1 - (1 - u)^4` for realistic friction stop */
export function easeOutQuartic(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  return 1 - (1 - clamped) ** 4;
}

export class WheelEngine {
  private entries: WheelEntry[] = [];
  private phase: WheelPhase = "IDLE";
  private rotationRad = 0;

  private activePlan: SpinPlan | null = null;
  private spinElapsedSec = 0;
  private lastPointerSectorIdx = -1;

  private history: SpinHistoryRecord[] = [];
  private readonly rng: () => number;

  constructor(initialText = "", rng: () => number = cryptoUniformFloat) {
    this.rng = rng;
    if (initialText.trim()) {
      this.setEntriesFromText(initialText);
    }
  }

  public setEntriesFromText(rawText: string): WheelSector[] {
    this.entries = parseEntriesText(rawText);
    if (this.phase === "WINNER") {
      this.phase = "IDLE";
    }
    return this.getSectors();
  }

  public getEntries(): ReadonlyArray<WheelEntry> {
    return this.entries;
  }

  public getSectors(): WheelSector[] {
    return buildWheelSectors(this.entries);
  }

  public getPhase(): WheelPhase {
    return this.phase;
  }

  public getRotationRad(): number {
    return this.rotationRad;
  }

  public getHistory(): ReadonlyArray<SpinHistoryRecord> {
    return this.history;
  }

  public getActiveWinner(): WheelEntry | null {
    return this.activePlan ? { ...this.activePlan.winnerEntry } : null;
  }

  public shuffleEntries(): void {
    if (this.phase === "SPINNING") return;
    for (let i = this.entries.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = this.entries[i]!;
      this.entries[i] = this.entries[j]!;
      this.entries[j] = tmp;
    }
  }

  public sortEntriesAlphabetically(): void {
    if (this.phase === "SPINNING") return;
    this.entries.sort((a, b) => a.label.localeCompare(b.label));
  }

  public deduplicateAndSumWeights(): void {
    if (this.phase === "SPINNING") return;
    const merged = new Map<string, WheelEntry>();
    for (const e of this.entries) {
      const key = e.label.toLowerCase();
      const prev = merged.get(key);
      if (prev) {
        prev.weight += e.weight;
      } else {
        merged.set(key, { ...e });
      }
    }
    this.entries = Array.from(merged.values());
  }

  public removeEntryById(id: string): boolean {
    if (this.phase === "SPINNING") return false;
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== id);
    if (this.phase === "WINNER") this.phase = "IDLE";
    return this.entries.length < before;
  }

  /**
   * Selects a winner using CSPRNG weighted cumulative probability, then solves for
   * the exact target wheel rotation angle (`fullTurns * 2*PI + landingAngle`) so the
   * pointer lands safely inside the central 70% interior of the winning sector.
   */
  public startSpin(durationSec = 4.5, minFullRevolutions = 6): SpinPlan {
    if (this.phase === "SPINNING") {
      throw new Error("Wheel is already spinning");
    }

    const sectors = this.getSectors();
    if (sectors.length === 0) {
      throw new Error("Add at least one active entry before spinning");
    }

    const r = this.rng();
    let cumulative = 0;
    let chosenIdx = sectors.length - 1;

    for (let i = 0; i < sectors.length; i++) {
      cumulative += sectors[i]!.probability;
      if (r < cumulative) {
        chosenIdx = i;
        break;
      }
    }

    const winningSector = sectors[chosenIdx]!;
    // Pick a natural landing offset inside [15%, 85%] of the winning sector's angular span
    const interiorJitter = 0.15 + this.rng() * 0.7;
    const desiredLocalAngle =
      winningSector.startAngleRad + winningSector.sweepRad * interiorJitter;

    // We need `normalizeAngle(-targetRotationRad) === desiredLocalAngle`
    // => `targetRotationRad ≡ -desiredLocalAngle (mod 2*PI)`
    const currentMod = normalizeAngle(this.rotationRad);
    const desiredMod = normalizeAngle(-desiredLocalAngle);
    let forwardDelta = desiredMod - currentMod;
    if (forwardDelta <= 0) {
      forwardDelta += TWO_PI;
    }

    const extraRevs = minFullRevolutions + Math.floor(this.rng() * 3);
    const targetRotationRad = this.rotationRad + extraRevs * TWO_PI + forwardDelta;

    this.activePlan = {
      winnerEntry: { ...winningSector.entry },
      sectorIndex: chosenIdx,
      initialRotationRad: this.rotationRad,
      targetRotationRad,
      durationSec: Math.max(0.5, durationSec),
    };

    this.spinElapsedSec = 0;
    this.phase = "SPINNING";
    this.lastPointerSectorIdx = resolveSectorAtPointer(sectors, this.rotationRad);

    return { ...this.activePlan };
  }

  /**
   * Advances spin animation by `dtSec`. Returns `{ crossedPeg: boolean, finishedNow: boolean }`.
   */
  public stepTick(
    dtSec: number,
    nowMs = Date.now()
  ): { crossedPeg: boolean; finishedNow: boolean } {
    if (this.phase !== "SPINNING" || !this.activePlan) {
      return { crossedPeg: false, finishedNow: false };
    }

    this.spinElapsedSec += Math.max(0, dtSec);
    const progress = Math.min(1, this.spinElapsedSec / this.activePlan.durationSec);
    const eased = easeOutQuartic(progress);

    this.rotationRad =
      this.activePlan.initialRotationRad +
      (this.activePlan.targetRotationRad - this.activePlan.initialRotationRad) * eased;

    const sectors = this.getSectors();
    const currentIdx = resolveSectorAtPointer(sectors, this.rotationRad);
    const crossedPeg =
      currentIdx !== -1 &&
      this.lastPointerSectorIdx !== -1 &&
      currentIdx !== this.lastPointerSectorIdx;
    this.lastPointerSectorIdx = currentIdx;

    if (progress >= 1) {
      this.rotationRad = normalizeAngle(this.activePlan.targetRotationRad);
      this.phase = "WINNER";
      const sector = sectors[this.activePlan.sectorIndex];
      this.history.unshift({
        round: this.history.length + 1,
        winnerId: this.activePlan.winnerEntry.id,
        winnerLabel: this.activePlan.winnerEntry.label,
        probabilityPct: Number(((sector?.probability ?? 1) * 100).toFixed(1)),
        timestampMs: nowMs,
      });
      return { crossedPeg, finishedNow: true };
    }

    return { crossedPeg, finishedNow: false };
  }
}
