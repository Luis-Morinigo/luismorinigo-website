import logo from '@/assets/logo.svg?raw';

/** Outline of the four pieces of the logo, in the order they appear in logo.svg (512 × 512). */
export const logoPieces = [...logo.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1]);
if (logoPieces.length !== 4) {
  throw new Error(`logo.svg must have 4 paths, found ${logoPieces.length}`);
}
