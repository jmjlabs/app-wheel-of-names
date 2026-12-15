import type { ConfettiParticle, WheelSector } from "./types";
import { WheelEngine, serializeEntriesText } from "./wheel-engine";

const STARTER_ENTRIES = `Ada Lovelace:2
Alan Turing
Grace Hopper:2
Ken Thompson
Barbara Liskov
Leslie Lamport
Margaret Hamilton
Donald Knuth`;

class WheelSoundSynth {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensure(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) this.ctx = new Ctx();
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  public playPegClick(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playWinChord(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }
}

function drawWheelFrame(
  canvas: HTMLCanvasElement,
  sectors: ReadonlyArray<WheelSector>,
  rotationRad: number,
  confetti: ReadonlyArray<ConfettiParticle>
): void {
  const ctx = canvas.getContext("2d")!;
  const size = 580;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 248;

  ctx.clearRect(0, 0, size, size);

  if (sectors.length === 0) {
    ctx.strokeStyle = "#111312";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#4A4F4D";
    ctx.font = '600 15px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = "center";
    ctx.fillText("Add at least 1 participant to spin", cx, cy);
    return;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);

  for (const s of sectors) {
    // Sector wedge
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, s.startAngleRad, s.endAngleRad);
    ctx.closePath();
    ctx.fillStyle = s.colorHex;
    ctx.fill();
    ctx.strokeStyle = "#FAF9F6";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Radial label along bisector
    const midAngle = s.startAngleRad + s.sweepRad / 2;
    ctx.save();
    ctx.rotate(midAngle);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FAF9F6";
    ctx.font = '700 15px "Inter", -apple-system, sans-serif';
    const rawLabel =
      s.entry.weight !== 1 ? `${s.entry.label} (${s.entry.weight}x)` : s.entry.label;
    const clipped = rawLabel.length > 20 ? `${rawLabel.slice(0, 19)}…` : rawLabel;
    ctx.fillText(clipped, radius - 22, 0);

    // Outer brass/ivory peg pin at sector start
    const pegX = Math.cos(0) * (radius - 6);
    ctx.restore();
    ctx.save();
    ctx.rotate(s.startAngleRad);
    ctx.fillStyle = "#FAF9F6";
    ctx.beginPath();
    ctx.arc(pegX, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Outer charcoal rim & center hub cap
  ctx.strokeStyle = "#111312";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#111312";
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FAF9F6";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();

  // Stationary right-hand (3 o'clock, angle = 0) indicator needle
  ctx.fillStyle = "#111312";
  ctx.strokeStyle = "#FAF9F6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + radius - 14, cy);
  ctx.lineTo(cx + radius + 24, cy - 14);
  ctx.lineTo(cx + radius + 24, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Confetti overlay
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.colorHex;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

function bootstrap(): void {
  const canvas = document.getElementById("wheel-canvas") as HTMLCanvasElement | null;
  const entriesInput = document.getElementById("entries-input") as HTMLTextAreaElement | null;
  const poolCount = document.getElementById("pool-count");
  const spinBtn = document.getElementById("spin-btn");
  const soundBtn = document.getElementById("sound-btn");
  const shareBtn = document.getElementById("share-btn");

  const shuffleBtn = document.getElementById("shuffle-btn");
  const sortBtn = document.getElementById("sort-btn");
  const dedupBtn = document.getElementById("dedup-btn");

  const winnerBanner = document.getElementById("winner-banner");
  const winnerName = document.getElementById("winner-name");
  const eliminateBtn = document.getElementById("eliminate-btn");
  const keepBtn = document.getElementById("keep-btn");
  const historyList = document.getElementById("history-list");

  if (!canvas || !entriesInput) throw new Error("Missing wheel DOM elements");

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 580 * dpr;
  canvas.height = 580 * dpr;
  canvas.style.width = "580px";
  canvas.getContext("2d")!.scale(dpr, dpr);

  // Check URL `#entries=` permalink first
  let initialText = STARTER_ENTRIES;
  if (window.location.hash.startsWith("#entries=")) {
    try {
      const decoded = decodeURIComponent(window.location.hash.slice(9));
      if (decoded.trim()) initialText = decoded;
    } catch {
      // Fallback to starter
    }
  }

  entriesInput.value = initialText;
  const engine = new WheelEngine(initialText);
  const sound = new WheelSoundSynth();
  let confetti: ConfettiParticle[] = [];

  const spawnConfetti = (): void => {
    const colors = ["#1B634B", "#56C29C", "#C49A45", "#111312"];
    confetti = Array.from({ length: 48 }, () => ({
      x: 290,
      y: 290,
      vx: (Math.random() - 0.5) * 420,
      vy: -140 - Math.random() * 280,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 10,
      size: 8 + Math.random() * 6,
      colorHex: colors[Math.floor(Math.random() * colors.length)]!,
      ttlSec: 2.2,
    }));
  };

  const syncSidebarUi = (): void => {
    const sectors = engine.getSectors();
    if (poolCount) poolCount.textContent = `${sectors.length} active`;

    if (winnerBanner && winnerName) {
      const w = engine.getActiveWinner();
      if (engine.getPhase() === "WINNER" && w) {
        winnerBanner.style.display = "flex";
        winnerName.textContent = w.label;
      } else {
        winnerBanner.style.display = "none";
      }
    }

    if (historyList) {
      const hist = engine.getHistory();
      historyList.innerHTML =
        hist.length === 0
          ? `<span style="color:var(--muted)">No spins recorded yet.</span>`
          : hist
              .map(
                (h) => `<div class="history-row">
                  <span>#${h.round} <strong>${h.winnerLabel.replace(/</g, "&lt;")}</strong></span>
                  <span>p=${h.probabilityPct}%</span>
                </div>`
              )
              .join("");
    }
  };

  const triggerSpin = (): void => {
    if (engine.getPhase() === "SPINNING") return;
    if (engine.getSectors().length === 0) return;
    if (winnerBanner) winnerBanner.style.display = "none";
    engine.startSpin(4.2, 6);
  };

  entriesInput.addEventListener("input", () => {
    engine.setEntriesFromText(entriesInput.value);
    syncSidebarUi();
  });

  spinBtn?.addEventListener("click", triggerSpin);
  canvas.addEventListener("click", triggerSpin);

  shuffleBtn?.addEventListener("click", () => {
    engine.shuffleEntries();
    entriesInput.value = serializeEntriesText(engine.getEntries());
    syncSidebarUi();
  });

  sortBtn?.addEventListener("click", () => {
    engine.sortEntriesAlphabetically();
    entriesInput.value = serializeEntriesText(engine.getEntries());
    syncSidebarUi();
  });

  dedupBtn?.addEventListener("click", () => {
    engine.deduplicateAndSumWeights();
    entriesInput.value = serializeEntriesText(engine.getEntries());
    syncSidebarUi();
  });

  eliminateBtn?.addEventListener("click", () => {
    const w = engine.getActiveWinner();
    if (w) {
      engine.removeEntryById(w.id);
      entriesInput.value = serializeEntriesText(engine.getEntries());
      syncSidebarUi();
      if (engine.getSectors().length > 0) triggerSpin();
    }
  });

  keepBtn?.addEventListener("click", () => {
    if (winnerBanner) winnerBanner.style.display = "none";
  });

  soundBtn?.addEventListener("click", () => {
    sound.enabled = !sound.enabled;
    soundBtn.textContent = `Audio: ${sound.enabled ? "On" : "Off"}`;
  });

  shareBtn?.addEventListener("click", async () => {
    const text = serializeEntriesText(engine.getEntries());
    window.location.hash = `#entries=${encodeURIComponent(text)}`;
    try {
      await navigator.clipboard.writeText(window.location.href);
      shareBtn.textContent = "Copied Link!";
      setTimeout(() => {
        shareBtn.textContent = "Copy Share Link";
      }, 1400);
    } catch {
      // Hash updated in URL bar
    }
  });

  window.addEventListener("keydown", (e) => {
    if (document.activeElement === entriesInput) return;
    if (e.code === "Space") {
      e.preventDefault();
      triggerSpin();
    }
  });

  syncSidebarUi();

  let prev = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;

    if (engine.getPhase() === "SPINNING") {
      const { crossedPeg, finishedNow } = engine.stepTick(dt);
      if (crossedPeg) sound.playPegClick();
      if (finishedNow) {
        sound.playWinChord();
        spawnConfetti();
        syncSidebarUi();
      }
    }

    if (confetti.length > 0) {
      for (const p of confetti) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
        p.rotation += p.vRot * dt;
        p.ttlSec -= dt;
      }
      confetti = confetti.filter((p) => p.ttlSec > 0);
    }

    drawWheelFrame(canvas, engine.getSectors(), engine.getRotationRad(), confetti);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  bootstrap();
}
