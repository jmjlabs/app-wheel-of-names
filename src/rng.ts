/**
 * Returns a cryptographically unbiased uniform float in [0, 1) using
 * 53 bits of entropy from `crypto.getRandomValues`.
 */
export function cryptoUniformFloat(): number {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  // Keep top 21 bits of buf[0] and all 32 bits of buf[1] -> 53-bit IEEE-754 mantissa
  const high21 = buf[0]! >>> 11;
  const low32 = buf[1]!;
  return (high21 * 4294967296 + low32) / 9007199254740992; // 2^53
}

/**
 * Unbiased integer in `[0, maxExclusive)` via rejection sampling to avoid modulo bias.
 */
export function cryptoUniformInt(maxExclusive: number): number {
  const n = Math.floor(maxExclusive);
  if (n <= 1) return 0;
  const maxUint32 = 0x1_0000_0000;
  const limit = maxUint32 - (maxUint32 % n);
  const slot = new Uint32Array(1);

  while (true) {
    crypto.getRandomValues(slot);
    const val = slot[0]!;
    if (val < limit) {
      return val % n;
    }
  }
}
