/**
 * Palette color slider: elements randomly take on these colors with subtle, uneven distribution.
 * Hex codes from user palette: aqua, periwinkle, lavender, coral, baby pink, tangerine.
 */

const PALETTE_HEX = ['#7AE6D6', '#83A8F9', '#DF64F8', '#EC8AA4', '#F3BBC7', '#EC8D45']

/** Uneven weights so color proportions feel random (not 1/6 each). */
const WEIGHTS = [0.08, 0.14, 0.24, 0.22, 0.16, 0.16]

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const n = parseInt(hex.slice(1), 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function rgbToRgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`
}

/** Pick palette index by weighted random (uneven distribution). */
function weightedPaletteIndex(seed: number): number {
  const u = pseudoRandom(seed)
  let acc = 0
  for (let i = 0; i < WEIGHTS.length; i++) {
    acc += WEIGHTS[i]
    if (u < acc) return i
  }
  return WEIGHTS.length - 1
}

/**
 * Optionally replace base color with an exact palette color. Uneven distribution:
 * - Only some elements get a palette color (probability increases with colorAmount).
 * - When applied, use the exact hex (no tint/blend); alpha 1 so overlaps are opaque.
 */
export function applyPalette(baseColor: string, elementSeed: number, colorAmount: number): string {
  if (colorAmount <= 0) return baseColor
  const applyProb = 0.1 + 0.28 * colorAmount
  if (pseudoRandom(elementSeed) >= applyProb) return baseColor
  const idx = weightedPaletteIndex(elementSeed + 999)
  const pal = hexToRgb(PALETTE_HEX[idx])
  return rgbToRgba(pal.r, pal.g, pal.b, 1)
}
