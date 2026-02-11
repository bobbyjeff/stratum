import { useState, useCallback } from 'react'

export type AspectRatio = '16:9' | '1:1' | '9:16'

export type PatternStyle = 'dots' | 'characters' | 'bars' | 'hex'

export interface PatternState {
  style: PatternStyle   // which style: dots, characters, bars, hex
  state: number         // 0–1: per-style (dots = fill ratio; characters = square/circle mix; bars = rect→pill)
  structure: number     // 0 = full grid / mathematical, 1 = organic gaps / random (hex: organic)
  scale: number         // 0 = small, 1 = medium
  connections: number   // 0 = none, 1 = connected (dots/characters)
  rotation: number      // 0–1 = bar rotation in turns (bars only)
  recursion: number    // 0–1 = hex: more and more hexagons (hex only)
  hexRotation: number  // 0–1 = hex rotation in turns, clockwise (hex only); 0 = match graphite_hex.svg
  density: number       // 0 = tight, 1 = loose (hex: spacing between hexagons)
  perspective: number   // 0 = flat, 1 = pattern recedes into z (scale + fade)
  iridescence: number   // 0 = white on black, 1 = multi-color
  color: number        // 0 = no palette, 1 = subtle random palette tints (uneven)
  glow: number          // 0 = flat, 1 = glow
  blur: number          // 0 = none, 1 = motion blur
  aspectRatio: AspectRatio
}

const defaultState: PatternState = {
  style: 'dots',
  state: 0.5,
  structure: 0,
  scale: 0.5,
  connections: 0,
  rotation: 0,
  recursion: 0.3,
  hexRotation: 0,
  density: 0.5,
  perspective: 0,
  iridescence: 0,
  color: 0,
  glow: 0,
  blur: 0,
  aspectRatio: '16:9',
}

const STYLES: PatternStyle[] = ['dots', 'characters', 'bars', 'hex']
const ASPECT_RATIOS: AspectRatio[] = ['16:9', '1:1', '9:16']

function random(): number {
  return Math.random()
}

export function usePatternState() {
  const [state, setState] = useState<PatternState>(defaultState)

  const update = useCallback(<K extends keyof PatternState>(key: K, value: PatternState[K]) => {
    setState((s) => ({ ...s, [key]: value }))
  }, [])

  const randomizeAll = useCallback(() => {
    setState((s) => ({
      ...s,
      style: STYLES[Math.floor(Math.random() * STYLES.length)],
      aspectRatio: ASPECT_RATIOS[Math.floor(Math.random() * ASPECT_RATIOS.length)],
      state: random(),
      structure: random(),
      scale: random(),
      connections: random(),
      rotation: random(),
      recursion: random(),
      hexRotation: random(),
      density: random(),
      perspective: random(),
      iridescence: random(),
      color: random(),
      glow: random(),
      blur: random(),
    }))
  }, [])

  const randomizeWithinStyle = useCallback(() => {
    setState((s) => ({
      ...s,
      state: random(),
      structure: random(),
      scale: random(),
      connections: random(),
      rotation: random(),
      recursion: random(),
      hexRotation: random(),
      density: random(),
      perspective: random(),
      iridescence: random(),
      color: random(),
      glow: random(),
      blur: random(),
    }))
  }, [])

  return { state, update, randomizeAll, randomizeWithinStyle }
}
