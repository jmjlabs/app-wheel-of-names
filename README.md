# app-wheel-of-names

Cryptographically unbiased weighted prize and participant selection wheel built with strict TypeScript, Bun, and HTML5 Canvas, featuring 53-bit Web Crypto CSPRNG sampling, analytical quartic ease-out spin kinematics, peg-crossing procedural Web Audio clicks, without-replacement elimination raffles, and `#entries=` permalink sharing.

Live Demo: `https://jmjlabs.github.io/app-wheel-of-names/`

---

## System Intention & Functional Specification

The engineering goal of `app-wheel-of-names` is to combine provably fair cryptographic selection with physically convincing angular deceleration and zero-drift pointer alignment:

1. **53-Bit CSPRNG Weighted Selection (`src/rng.ts`):** Draws full IEEE-754 double-precision uniform floats from `crypto.getRandomValues` (avoiding `Math.random()` PRNG predictability and modulo bias) across weighted entries (`Name` or `Name:Weight`).
2. **Proportional Sector Geometry & Seam-Contrast Coloring (`src/wheel-engine.ts`):** Allocates angular sweeps $\Delta	heta_i = 2\pi \cdot rac{w_i}{\sum w_k}$ across active entries, prevents adjacent color collisions across the $0 / 2\pi$ wrap-around seam when $N \equiv 1 \pmod{|	ext{Palette}|}$, and supports 1-click Shuffle, A–Z Sort, and Duplicate Weight Merging (`Alice:1` + `Alice:2` $	o$ `Alice:3`).
3. **Closed-Form Target-Locked Spin Kinematics:** Solves the exact multi-revolution target angle $	heta_{	ext{target}} = 	heta_0 + 2\pi K + \Delta	heta_{	ext{forward}}$ landing inside the central `[15%, 85%]` interior of the CSPRNG-chosen winning sector, interpolating via quartic ease-out $1 - (1 - u)^4$ so the physical wheel *never* suffers floating-point integration drift or boundary ambiguity.
4. **Peg-Crossing Audio Synthesis & Elimination Raffle Mode:** Emits real-time procedural Web Audio wooden peg clicks whenever a sector divider crosses the 3 o'clock pointer needle, triggers victory chords + Canvas 2D confetti physics on stop, logs win probabilities, and supports 1-click **Remove & Respin** elimination rounds.

---

## Architecture & Data Flow

```text
+-------------------------------------------------------------------------+
|        Participant Input (`Name:Weight`), Shuffle/Dedup, #entries=      |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                   WheelEngine (src/wheel-engine.ts)                     |
|  1. buildWheelSectors() -> proportional [startRad, endRad) + seam color |
|  2. 53-bit Web Crypto CSPRNG draw -> selects winningSector              |
|  3. Solves closed-form targetRotationRad (6..8 revolutions + interior)  |
|  4. Quartic ease-out stepTick(dt) -> peg-crossing & stop detection      |
+-------------------+---------------------------------+-------------------+
                    |                                 |
                    v                                 v
     +------------------------------+   +------------------------------+
     |  HiDPI Canvas 2D Renderer    |   |  Web Audio Peg & Chord Synth |
     | - Radial wedges + pegs + hub |   | - Triangle peg click sweeps  |
     | - Gravity confetti particles |   | - Major triad winner fanfare |
     +------------------------------+   +------------------------------+
```

---

## Module Responsibilities

| Module | Path | Responsibility |
| :--- | :--- | :--- |
| **Types & Contracts** | `src/types.ts` | `WheelEntry`, `WheelSector`, `SpinPlan`, `SpinHistoryRecord`, and `ConfettiParticle`. |
| **CSPRNG Sampler** | `src/rng.ts` | 53-bit `crypto.getRandomValues` uniform float generator and rejection-sampled unbiased integer draw. |
| **Wheel & Kinematics** | `src/wheel-engine.ts` | `Name:Weight` parser, seam-safe sector builder, target-locked quartic spin solver, peg-crossing detector, and elimination manager. |
| **Canvas & Audio UI** | `src/main.ts`, `public/*` | HiDPI 2D wheel renderer, peg-click/chord Web Audio synthesizer, confetti emitter, and `#entries=` URL sharing. |

---

## Design Decisions & Trade-offs

1. **CSPRNG-First Target Solving vs. Forward Euler Friction Simulation**
   - *Decision:* Draw the winner *first* from the exact weighted probability distribution via Web Crypto CSPRNG, then solve backward for the exact target angle $	heta_{	ext{target}}$ animated over `easeOutQuartic(t / T)`.
   - *Trade-off:* Forward-integrating random initial angular velocity (`omega *= 0.985`) couples win probability to frame-rate rounding and subtle floating-point damping biases; drawing via CSPRNG first guarantees mathematically exact $w_i / \sum w$ fairness while keeping the visual spin smooth and suspenseful.
2. **Interior `[15%, 85%]` Sector Landing Margin**
   - *Decision:* Constrain the solved stopping angle strictly away from the outer `15%` edges of the winning slice.
   - *Trade-off:* Eliminates ambiguous "is the needle on the white divider line?" visual disputes on narrow low-weight slices.

---

## Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| :--- | :---: | :---: | :--- |
| Sector Geometry Build | $O(N)$ | $O(N)$ | Single pass over $N$ participant entries. |
| CSPRNG Spin Planning | $O(N)$ | $O(1)$ | Cumulative weight scan + $O(1)$ modular angle solve. |
| Per-Frame Animation Tick | $O(N + P)$ | $O(1)$ | $N$ wedges + $P \le 48$ active confetti particles. |

---

## Edge Cases Handled

- **Wrap-Around Seam Color Collision (`N % Palette.length === 1`):** Detects when the final slice `N - 1` wraps around to index `0`'s palette color and shifts it to an alternate contrasting swatch.
- **Single Remaining Participant in Elimination Mode:** Works cleanly when $N = 1$ ($\Delta	heta = 2\pi$, `probability = 100%`) without `0 / 0` or peg-crossing infinite triggers.
- **Negative Modulo Angles (`-wheelRotationRad`):** Normalizes all pointer projections via `((rad % TWO_PI) + TWO_PI) % TWO_PI` so multi-turn clockwise rotations map cleanly back into `[0, 2π)`.

---

## Usage & Verification Commands

```bash
# Install dependencies
bun install

# Typecheck & lint strict TypeScript
make lint

# Run weighted sector geometry, seam-color, and 15-round pointer-alignment tests
make test

# Build production static bundle into ./dist
make build

# Preview wheel locally
make serve
```

---

## Key Engineering Learnings

- **Decoupling Probability from Animation Physics Guarantees Auditability:** When a raffle tool is used for team giveaways or on-call rotations, proving that selection comes straight from 53-bit `crypto.getRandomValues` over exact weight ratios—with kinematics purely serving the visual reveal—eliminates fairness doubts completely.

---

## License

MIT License © 2026 Jinto Josan / jmjlabs
