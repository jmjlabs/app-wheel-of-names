export type WheelPhase = "IDLE" | "SPINNING" | "WINNER";

export interface WheelEntry {
  id: string;
  label: string;
  weight: number;
  enabled: boolean;
}

export interface WheelSector {
  entry: WheelEntry;
  startAngleRad: number; // [0, 2*PI)
  endAngleRad: number;   // (startAngleRad, 2*PI]
  sweepRad: number;
  probability: number;
  colorHex: string;
}

export interface SpinPlan {
  winnerEntry: WheelEntry;
  sectorIndex: number;
  initialRotationRad: number;
  targetRotationRad: number;
  durationSec: number;
}

export interface SpinHistoryRecord {
  round: number;
  winnerId: string;
  winnerLabel: string;
  probabilityPct: number;
  timestampMs: number;
}

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  size: number;
  colorHex: string;
  ttlSec: number;
}
