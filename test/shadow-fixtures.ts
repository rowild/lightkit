import type { DemGrid } from '../app/utils/shadow/demGrid'

/** A square grid centred on Mercator (0, 0) at the equator, so ground metres = Mercator metres. */
export const makeGrid = (halfMetres: number, cell: number, heightOf: (x: number, y: number) => number): DemGrid => {
  const n = Math.round((2 * halfMetres) / cell)
  const data = new Float32Array(n * n)
  let maxHeight = -Infinity
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const h = heightOf(-halfMetres + (i + 0.5) * cell, halfMetres - (j + 0.5) * cell)
      data[j * n + i] = h
      if (h > maxHeight) maxHeight = h
    }
  }
  return { data, width: n, height: n, originX: -halfMetres, originY: halfMetres, cell, groundScale: 1, maxHeight }
}
