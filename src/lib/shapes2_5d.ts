/**
 * 2.5D polygonal shapes (invisible) for mapping the pattern.
 * Inspired by faceted crystal/prism reference images: composition maps onto
 * multiple planar faces so dimension is visible through the mapping only.
 */

/** One face = a quad in 2D (screen space). (s,t) in [0,1]^2 maps to (x,y) via bilinear interpolation. */
export interface Face2_5D {
  /** Four corners in order (e.g. top-left, top-right, bottom-right, bottom-left) */
  corners: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }]
  faceId: number
}

/** Bilinear map: (s,t) in [0,1]^2 -> point inside quad. corners = [p00, p10, p11, p01] */
function mapQuad(
  s: number,
  t: number,
  corners: Face2_5D['corners']
): { x: number; y: number } {
  const [c0, c1, c2, c3] = corners
  const x =
    (1 - s) * (1 - t) * c0.x + s * (1 - t) * c1.x + s * t * c2.x + (1 - s) * t * c3.x
  const y =
    (1 - s) * (1 - t) * c0.y + s * (1 - t) * c1.y + s * t * c2.y + (1 - s) * t * c3.y
  return { x, y }
}

/** Elongated crystal: stretched isometric prism (taller, more facets feel) */
function crystalFaces(): Face2_5D[] {
  const cos30 = Math.sqrt(3) / 2
  const stretch = 1.2
  const top: Face2_5D = {
    corners: [
      { x: 0, y: stretch },
      { x: cos30 * 0.9, y: 0.5 * stretch },
      { x: 0, y: 0 },
      { x: -cos30 * 0.9, y: 0.5 * stretch },
    ],
    faceId: 0,
  }
  const left: Face2_5D = {
    corners: [
      { x: 0, y: 0 },
      { x: -cos30 * 0.9, y: -0.5 * stretch },
      { x: -cos30 * 0.9, y: 0.5 * stretch },
      { x: 0, y: stretch },
    ],
    faceId: 1,
  }
  const right: Face2_5D = {
    corners: [
      { x: 0, y: 0 },
      { x: cos30 * 0.9, y: -0.5 * stretch },
      { x: cos30 * 0.9, y: 0.5 * stretch },
      { x: 0, y: stretch },
    ],
    faceId: 2,
  }
  return [top, left, right]
}

/** Get all 2.5D faces for the current dimension. Dimension 0 = flat (no 2.5D); >0 = crystal scaled. */
export function get2_5DFaces(dimension: number): Face2_5D[] {
  if (dimension <= 0) return []
  const faces = crystalFaces()
  const scale = dimension
  return faces.map((f) => ({
    ...f,
    corners: f.corners.map((c) => ({ x: c.x * scale, y: c.y * scale })) as Face2_5D['corners'],
  }))
}

/** Generate points on 2.5D faces. stepPx = grid step in pixels; size = scale of shape in pixels. */
export function getPointsOnFaces(
  faces: Face2_5D[],
  stepPx: number,
  width: number,
  height: number
): { x: number; y: number; index: number; faceId: number }[] {
  const cx = width / 2
  const cy = height / 2
  const size = Math.min(width, height) * 0.4
  const points: { x: number; y: number; index: number; faceId: number }[] = []
  let index = 0
  for (const face of faces) {
    const n = Math.max(2, Math.ceil(size / stepPx))
    const ns = n
    const nt = n
    for (let si = 0; si < ns; si++) {
      for (let ti = 0; ti < nt; ti++) {
        const s = (si + 0.5) / ns
        const t = (ti + 0.5) / nt
        const p = mapQuad(s, t, face.corners)
        const x = cx + p.x * size
        const y = cy + p.y * size
        points.push({ x, y, index: index++, faceId: face.faceId })
      }
    }
  }
  return points
}
