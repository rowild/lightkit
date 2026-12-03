// Task 13, Step 4: speed at CPU 4× slower. DevTools throttling does not reach
// a worker, so this runs the worker's own code (engineCore) on the main thread.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[role=slider]')`, 30000)
  const prep = `(async () => {
    const { loadDem } = await import('/_nuxt/utils/shadow/demLoader.ts')
    const { createEngineCore } = await import('/_nuxt/utils/shadow/engineCore.ts')
    const { lngLatToMercator } = await import('/_nuxt/utils/shadow/tiles.ts')
    const g = await loadDem(47.5622, 13.6493, { signal: new AbortController().signal, onProgress: () => {} })
    const core = createEngineCore(); core.handle({ type: 'setGrids', near: g.near, far: g.far })
    const [mx, my] = lngLatToMercator(13.6493, 47.5622)
    window.__speed = async () => {
      const time = (f) => { const t = performance.now(); f(); return Math.round(performance.now() - t) }
      const r = { horizon: [] }
      for (let i = 0; i < 3; i++) r.horizon.push(time(() => core.handle({ type: 'horizon', mx, my, height: 2 })))
      for (const size of [128, 192, 384, 512]) { r['mask' + size] = []; for (let i = 0; i < 3; i++) r['mask' + size].push(time(() => core.handle({ type: 'mask', ring: 'near', sunAzimuth: 180, sunAltitude: 19, size, height: 2 }))) }
      r.lowSun384 = time(() => core.handle({ type: 'mask', ring: 'near', sunAzimuth: 140, sunAltitude: 5, size: 384, height: 2 }))
      return JSON.stringify(r)
    }
    return true
  })()`
  await page.eval(prep)
  page.log('main thread, full speed', await page.eval('window.__speed()'))
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 4 })
  page.log('main thread, CPU 4×', await page.eval('window.__speed()'))
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 1 })
  page.log('errors', page.errors)
}
