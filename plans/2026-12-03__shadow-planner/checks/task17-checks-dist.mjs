// The same checks against the real build (serve-dist.mjs on port 4100).
// Task 17, Step 3 (second pass): 2D against 3D, idle frames, memory, no WebGL,
// offline, touch. Runs after task17-stage.mjs, so the place is saved.
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900)
const tag = `${W}x${H}`
const SPOT = { lat: 47.5622, lng: 13.6493 }
const stage = `document.querySelector('[role=dialog][aria-label="3D view"]')`
const isReady = `!!${stage}?.querySelector('.opacity-100 canvas')`
const openStage = async (page, ms = 60000) => {
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(`${isReady} || /not available/.test(${stage}?.textContent ?? '')`, ms)
}
const closeStage = async (page) => { await page.key('Escape'); await page.wait(500) }
const setDate = (page, d) => page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = ${JSON.stringify(d)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
const screenshot = async (page) => (await page.cdp('Page.captureScreenshot', { format: 'png' })).data
const canvasBox = (page) => page.eval(`(() => { const r = ${stage}.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)

export default async function (page) {
  await page.goto('http://localhost:4100/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:shadow-level','"terrain"'); localStorage.setItem('dpt:shadow-height','2'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 12.6})); true`)
  await page.goto('http://localhost:4100/shadow', { width: W, height: H })
  // A new origin has empty caches: say Load once.
  await page.waitFor(`!!document.querySelector('[data-spot-state]') || [...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?'))`, 60000)
  await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Load'); b?.click(); return true })()`)
  await page.waitFor(`!!document.querySelector('[data-spot-state]')`, 90000)
  // The first 3D opening loads the pictures: ask, Load, close.
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the 3D view?')) || ${isReady}`, 20000)
  await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Load'); b?.click(); return true })()`)
  await page.waitFor(isReady, 90000)
  await closeStage(page)
  await setDate(page, '2026-12-21')
  await page.wait(500)
  // 13:04 on the page's bar.
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('Home')
  for (let i = 0; i < 13; i++) await page.key('PageUp')
  await page.wait(2500)
  page.log('page at', await page.eval(`document.querySelector('[role=slider]').getAttribute('aria-valuetext')`))
  await page.shot(`task17-${tag}-map-1304`)

  // 1. The same moment in 3D, seen from above.
  await openStage(page)
  await page.wait(1500)
  let box = await canvasBox(page)
  await page.drag(box[0] + box[2] / 2, box[1] + box[3] * 0.3, box[0] + box[2] / 2, box[1] + box[3] * 0.95)
  await page.wait(1500)
  await page.shot(`task17-${tag}-3d-above-1304`)

  // 2. Low and close, to look for cracks between the rings and for the ground.
  // Not below 0.75: the day bar sits over the lower part of the canvas.
  await page.drag(box[0] + box[2] / 2, box[1] + box[3] * 0.7, box[0] + box[2] / 2, box[1] + box[3] * 0.05)
  await page.wait(300)
  await page.drag(box[0] + box[2] / 2, box[1] + box[3] * 0.7, box[0] + box[2] / 2, box[1] + box[3] * 0.05)
  await page.wait(800)
  await page.shot(`task17-${tag}-3d-low`)
  for (let i = 0; i < 25; i++) await page.cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box[0] + box[2] / 2, y: box[1] + box[3] / 2, deltaX: 0, deltaY: 400 })
  await page.wait(1000)
  await page.shot(`task17-${tag}-3d-far-out`)
  for (let i = 0; i < 40; i++) await page.cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box[0] + box[2] / 2, y: box[1] + box[3] / 2, deltaX: 0, deltaY: -400 })
  await page.wait(1000)
  await page.shot(`task17-${tag}-3d-close`)

  // 3. Nothing drawn while nothing moves.
  await page.eval(`(() => { window.__draws = 0; for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) { if (P.__counted) continue; const o = P.drawElements; P.drawElements = function (...a) { window.__draws++; return o.apply(this, a) }; P.__counted = true } return true })()`)
  await page.wait(300)
  await page.eval(`window.__draws = 0; true`)
  await page.wait(3000)
  page.log('draw calls in 3 s idle', await page.eval(`window.__draws`))
  box = await canvasBox(page)
  await page.drag(box[0] + box[2] * 0.4, box[1] + box[3] / 2, box[0] + box[2] * 0.6, box[1] + box[3] / 2)
  await page.wait(300)
  page.log('draw calls after one turn', await page.eval(`window.__draws`))

  // 4. Touch: one finger turns the view.
  await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  const before = await screenshot(page)
  const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2
  await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] })
  for (let k = 1; k <= 10; k++) await page.cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + k * 20, y: cy }] })
  await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.wait(500)
  page.log('touch turned the view', before !== (await screenshot(page)))
  await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: false })
  await closeStage(page)

  // 5. Open and close 10 times: the heap comes back.
  const heap = async () => { await page.cdp('HeapProfiler.collectGarbage'); await page.wait(300); await page.cdp('HeapProfiler.collectGarbage'); return (await page.cdp('Runtime.getHeapUsage')).usedSize }
  await openStage(page); await closeStage(page)
  const h0 = await heap()
  for (let i = 0; i < 10; i++) { await openStage(page); await page.wait(400); await closeStage(page) }
  await page.wait(1000)
  const h1 = await heap()
  page.log('heap MB before', (h0 / 1e6).toFixed(1), 'after 10', (h1 / 1e6).toFixed(1), 'change %', (((h1 - h0) / h0) * 100).toFixed(1))
  for (let i = 0; i < 10; i++) { await openStage(page); await page.wait(400); await closeStage(page) }
  await page.wait(1000)
  const h2 = await heap()
  page.log('heap MB after 20', (h2 / 1e6).toFixed(1), 'change % from 10 to 20', (((h2 - h1) / h0) * 100).toFixed(1))

  // 6. Offline with the place saved: the stage still opens.
  await page.cdp('Network.enable')
  await page.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await page.eval(`window.dispatchEvent(new Event('offline')); true`)
  await openStage(page, 30000)
  page.log('offline: ready', await page.eval(isReady))
  await page.shot(`task17-${tag}-offline`)
  await closeStage(page)
  await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })

  // 7. No WebGL: the note, and Close works.
  await page.eval(`(() => { const g = HTMLCanvasElement.prototype.getContext; window.__getContext = g; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a) }; return true })()`)
  await openStage(page, 30000)
  page.log('no WebGL:', await page.eval(`${stage}.querySelector('[aria-live=polite] p')?.textContent`))
  await page.shot(`task17-${tag}-no-webgl`)
  await page.eval(`${stage}.querySelector('[data-stage-close]').click(); true`)
  await page.wait(600)
  page.log('closed after the note', await page.eval(`${stage} === null`))
  await page.eval(`HTMLCanvasElement.prototype.getContext = window.__getContext; true`)

  page.log('errors', page.errors)
}
