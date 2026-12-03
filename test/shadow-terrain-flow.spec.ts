/**
 * The Mountains flow (useShadowTerrain), the engine's fallback and the loader's
 * pool — the six findings of the Phase 2 review. The network, the caches and
 * the worker are replaced by fakes; the sun model and the math are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { buildShadowDay } from '../app/utils/shadow/day'
import { DEM_SOURCES } from '../app/utils/shadow/demSources'
import { MASK_SIZE_REST } from '../app/utils/shadow/constants'
import { makeGrid } from './shadow-fixtures'

vi.mock('../app/utils/shadow/demLoader', async (original) => ({
  ...(await original<typeof import('../app/utils/shadow/demLoader')>()),
  missingTiles: vi.fn(),
  loadDem: vi.fn()
}))
vi.mock('../app/utils/shadow/engine', async (original) => ({
  ...(await original<typeof import('../app/utils/shadow/engine')>()),
  createShadowEngine: vi.fn()
}))
vi.mock('../app/utils/shadow/spotTimeline', async (original) => {
  const m = await original<typeof import('../app/utils/shadow/spotTimeline')>()
  return { ...m, buildSpotDay: vi.fn(m.buildSpotDay) }
})

const loader = await import('../app/utils/shadow/demLoader')
const engineModule = await import('../app/utils/shadow/engine')
const timeline = await import('../app/utils/shadow/spotTimeline')
const { useShadowTerrain } = await import('../app/composables/useShadowTerrain')

// Real macrotask turns (setImmediate is not faked): dynamic imports need them.
const settle = async () => { for (let i = 0; i < 20; i++) { await new Promise(r => setImmediate(r)); await nextTick() } }

const deferred = <T>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>(r => { resolve = r })
  return { promise, resolve }
}

const fakeEngine = () => {
  const masks: { resolve: (v: Uint8Array | null | undefined) => void }[] = []
  return {
    masks,
    setGrids: vi.fn(async () => {}),
    horizon: vi.fn(async () => new Float32Array(720).fill(0)),
    mask: vi.fn(() => { const d = deferred<Uint8Array | null | undefined>(); masks.push(d); return d.promise }),
    extent: vi.fn(() => [0, 0, 1, 1] as [number, number, number, number]),
    groundHeight: vi.fn(async () => 0),
    dispose: vi.fn()
  }
}

const date = new Date('2026-06-21T12:00:00')
const setup = () => {
  const lat = ref(47.27)
  const lng = ref(11.39)
  const height = ref(2)
  const day = ref(buildShadowDay(date, lat.value, lng.value))
  const instant = ref((day.value.spanStart + day.value.spanEnd) / 2)
  const dragging = ref(false)
  const wanted = ref(true)
  const stage = ref(false)
  const scope = effectScope()
  const terrain = scope.run(() => useShadowTerrain({ wanted, lat, lng, height, day, instant, dragging, stage }))!
  return { lat, lng, height, day, instant, dragging, wanted, stage, terrain, scope }
}

let engine: ReturnType<typeof fakeEngine>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  engine = fakeEngine()
  vi.mocked(engineModule.createShadowEngine).mockImplementation(() => engine as never)
  vi.mocked(loader.missingTiles).mockResolvedValue({ near: 0, far: 0 })
  vi.mocked(loader.loadDem).mockResolvedValue({ near: {} as never, far: {} as never, source: DEM_SOURCES[0]! })
  vi.mocked(timeline.buildSpotDay).mockClear()
})
afterEach(() => { vi.useRealTimers() })

describe('useShadowTerrain', () => {
  it('rebuilds the day at the spot only when the day changes, not on every moment', async () => {
    const t = setup()
    await settle()
    expect(t.terrain.status.value).toBe('ready')
    const before = vi.mocked(timeline.buildSpotDay).mock.calls.length
    for (let i = 1; i <= 5; i++) { t.instant.value += 60_000; await settle() }
    expect(vi.mocked(timeline.buildSpotDay).mock.calls.length).toBe(before)
    t.scope.stop()
  })

  it('keeps one mask in flight while dragging, and asks only for the newest wish', async () => {
    const t = setup()
    await settle()
    t.dragging.value = true
    await settle()
    const start = engine.mask.mock.calls.length
    for (let i = 1; i <= 10; i++) { t.instant.value += 60_000; await settle() }
    expect(engine.mask.mock.calls.length - start).toBeLessThanOrEqual(1)
    engine.masks.at(-1)!.resolve(new Uint8Array(4))
    await settle()
    expect(engine.mask.mock.calls.length - start).toBeLessThanOrEqual(2)
    t.scope.stop()
  })

  it('while live, asks for a new rest mask only when the sun has moved', async () => {
    const t = setup()
    await settle()
    await vi.advanceTimersByTimeAsync(200)
    engine.masks.forEach(m => m.resolve(new Uint8Array(4)))
    await settle()
    const start = engine.mask.mock.calls.length
    for (let i = 0; i < 5; i++) {
      t.instant.value += 1_000 // a live clock tick: the sun moves by far less than the step
      await settle()
      await vi.advanceTimersByTimeAsync(200)
    }
    expect(engine.mask.mock.calls.length).toBe(start)
    t.scope.stop()
  })

  it('leaves "ready" at once on a new spot, so nothing is asked of the old grids', async () => {
    const t = setup()
    await settle()
    vi.mocked(loader.missingTiles).mockReturnValue(new Promise(() => {})) // the check never ends
    const horizonCalls = engine.horizon.mock.calls.length
    t.lat.value = 47.3
    await nextTick()
    expect(t.terrain.status.value).toBe('checking')
    t.height.value = 15
    await settle()
    expect(engine.horizon.mock.calls.length).toBe(horizonCalls)
    t.scope.stop()
  })

  it('ends in "failed" when the check itself fails', async () => {
    vi.mocked(loader.missingTiles).mockRejectedValue(new Error('SecurityError'))
    const t = setup()
    await settle()
    expect(t.terrain.status.value).toBe('failed')
    t.scope.stop()
  })

  it('asks a far mask at half the rest size only while the 3D stage is open', async () => {
    const t = setup()
    await settle()
    await vi.advanceTimersByTimeAsync(200)
    engine.masks.forEach(m => m.resolve(new Uint8Array(4)))
    await settle()
    const farCalls = () => engine.mask.mock.calls.filter(c => (c[0] as { ring: string }).ring === 'far')
    expect(farCalls()).toHaveLength(0)
    t.stage.value = true
    await settle()
    await vi.advanceTimersByTimeAsync(200)
    expect(farCalls()).toHaveLength(1)
    expect((farCalls()[0]![0] as { size: number }).size).toBe(MASK_SIZE_REST / 2)
    engine.masks.forEach(m => m.resolve(new Uint8Array((MASK_SIZE_REST / 2) ** 2)))
    await settle()
    expect(t.terrain.farMask.value?.size).toBe(MASK_SIZE_REST / 2)
    t.stage.value = false
    await settle()
    expect(t.terrain.farMask.value).toBeNull()
    t.scope.stop()
  })

  it('takes the mask size from the answer, not from the request (review finding 3)', async () => {
    const t = setup()
    await settle()
    await vi.advanceTimersByTimeAsync(200)
    // Without a worker the engine cuts every mask to 128 cells.
    engine.masks.forEach(m => m.resolve(new Uint8Array(128 * 128)))
    await settle()
    expect(t.terrain.mask.value?.size).toBe(128)
    t.stage.value = true
    await settle()
    await vi.advanceTimersByTimeAsync(200)
    engine.masks.forEach(m => m.resolve(new Uint8Array(128 * 128)))
    await settle()
    expect(t.terrain.farMask.value?.size).toBe(128)
    t.scope.stop()
  })

  it('counts a place as loaded when the fallback source holds all of it', async () => {
    vi.mocked(loader.missingTiles).mockImplementation(async plan => plan.source.id === 'aws' ? { near: 0, far: 0 } : { near: 16, far: 16 })
    vi.mocked(loader.loadDem).mockReturnValue(new Promise(() => {}))
    const t = setup()
    await settle()
    expect(t.terrain.missingBytes.value).toBe(0)
    expect(t.terrain.status.value).toBe('loading')
    t.scope.stop()
  })
})

describe('the loader', () => {
  it('starts no new job after one has failed', async () => {
    const started: number[] = []
    const jobs = Array.from({ length: 20 }, (_, k) => async () => {
      started.push(k)
      await Promise.resolve()
      if (k === 0) throw new Error('tile failed')
      await new Promise(r => setTimeout(r, 10))
      return k
    })
    const run = loader.pool(jobs, 3, new AbortController().signal)
    await expect(run).rejects.toThrow('tile failed')
    await vi.advanceTimersByTimeAsync(100)
    expect(started.length).toBeLessThanOrEqual(3)
  })

  it('tries a fully saved source first', () => {
    expect(loader.orderSources(DEM_SOURCES, [false, true]).map(s => s.id)).toEqual(['aws', 'mapterhorn'])
    expect(loader.orderSources(DEM_SOURCES, [false, false]).map(s => s.id)).toEqual(['mapterhorn', 'aws'])
  })
})

describe('the engine', () => {
  it('moves to the main thread when the worker fails to load, and answers there', async () => {
    const real = await vi.importActual<typeof import('../app/utils/shadow/engine')>('../app/utils/shadow/engine')
    class BrokenWorker {
      onmessage: unknown = null
      onerror: ((e: { message: string }) => void) | null = null
      constructor () { setTimeout(() => this.onerror?.({ message: 'Failed to load worker script' }), 0) }
      postMessage () {}
      terminate () {}
    }
    vi.stubGlobal('Worker', BrokenWorker)
    try {
      const e = real.createShadowEngine()
      const grid = () => makeGrid(2_500, 50, x => (x >= 500 && x < 650 ? 1500 : 500))
      const first = e.setGrids(grid(), grid()).then(() => null, (error: Error) => error)
      await vi.advanceTimersByTimeAsync(10)
      expect(await first).toBeInstanceOf(Error)
      const second = e.setGrids(grid(), grid())
      await vi.advanceTimersByTimeAsync(10)
      await second
      const mask = e.mask({ ring: 'near', sunAzimuth: 90, sunAltitude: 10, size: 20, height: 0 })
      await vi.advanceTimersByTimeAsync(10)
      expect((await mask)!.length).toBe(400)
      e.dispose()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
