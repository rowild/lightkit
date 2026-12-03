// Task 17, Step 3 (first pass): the 3D view at Hallstatt on 21 December.
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900)
const tag = `${W}x${H}`
const SPOT = { lat: 47.5622, lng: 13.6493 }

const clickText = (page, text) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
const dialogText = (page, title) => page.eval(`(() => { const d = [...document.querySelectorAll('[role=dialog]')].find(d => d.textContent.includes(${JSON.stringify(title)})); return d ? d.textContent.replace(/\\s+/g, ' ').trim() : null })()`)
const stage = `document.querySelector('[role=dialog][aria-label="3D view"]')`
const stageState = (page) => page.eval(`(() => { const s = ${stage}; if (!s) return null; const wait = s.querySelector('[aria-live=polite] p')?.textContent; const line = s.querySelector('[data-stage-line]')?.textContent.replace(/\\s+/g, ' ').trim(); const ready = !!s.querySelector('.opacity-100 canvas'); return { ready, wait: ready ? null : wait, line } })()`)
const setDate = (page, d) => page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = ${JSON.stringify(d)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
const stageSlider = (page) => page.eval(`(() => { const s = ${stage}.querySelector('[role=slider]'); return s.getAttribute('aria-valuetext') })()`)

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:shadow-level','"flat"'); localStorage.setItem('dpt:shadow-height','2'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 13})); true`)
  // Start with nothing saved, so the dialog comes with the full number.
  await page.eval(`caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shadow-')).map(k => caches.delete(k)))).then(() => true)`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[role=slider]') && !!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(800)
  await setDate(page, '2026-12-21')
  await page.wait(500)

  // 1. The door asks with the megabytes.
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the 3D view?'))`, 20000)
  page.log('dialog', await dialogText(page, 'Load the 3D view?'))
  await page.shot(`task17-${tag}-dialog`)

  // 2. Load: the stage opens and builds.
  const t0 = Date.now()
  await clickText(page, 'Load')
  await page.wait(300)
  page.log('while building', await stageState(page))
  await page.waitFor(`!!${stage}?.querySelector('.opacity-100 canvas')`, 90000)
  page.log('ready after (s)', ((Date.now() - t0) / 1000).toFixed(1), await stageState(page))
  await page.wait(2500)
  await page.shot(`task17-${tag}-ready`)

  // 3. Noon and late afternoon from the stage's own bar.
  await page.eval(`${stage}.querySelector('[role=slider]').focus(); true`)
  await page.key('Home')
  for (let i = 0; i < 12; i++) await page.key('PageUp')
  await page.wait(1500)
  page.log('at', await stageSlider(page), (await stageState(page)).line)
  await page.shot(`task17-${tag}-midday`)
  for (let i = 0; i < 3; i++) await page.key('PageUp')
  await page.wait(1500)
  page.log('at', await stageSlider(page), (await stageState(page)).line)
  await page.shot(`task17-${tag}-afternoon`)
  // Night.
  await page.key('End')
  await page.wait(1200)
  page.log('at', await stageSlider(page), (await stageState(page)).line)
  await page.shot(`task17-${tag}-night`)

  // 4. Close: the page keeps the time.
  await page.key('Home')
  for (let i = 0; i < 13; i++) await page.key('PageUp')
  await page.wait(800)
  const inStage = await stageSlider(page)
  await page.key('Escape')
  await page.wait(600)
  page.log('closed', (await stageState(page)) === null, 'page time', await page.eval(`document.querySelector('[role=slider]').getAttribute('aria-valuetext')`), 'stage time was', inStage)

  // 5. Again: no dialog now, opens from the cache.
  const t1 = Date.now()
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(`!!${stage}?.querySelector('.opacity-100 canvas')`, 60000)
  page.log('second open: ready after (s)', ((Date.now() - t1) / 1000).toFixed(1), 'asked', (await dialogText(page, 'Load the 3D view?')) !== null)
  await page.key('Escape')
  await page.wait(500)

  page.log('errors', page.errors)
}
