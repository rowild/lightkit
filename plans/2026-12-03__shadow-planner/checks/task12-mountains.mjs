// Task 12, Step 3: Mountains at Hallstatt on 21 December.
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900)
const tag = `${W}x${H}`
const SPOT = { lat: 47.5622, lng: 13.6493 }

const reading = (page) => page.eval(`[...document.querySelectorAll('[aria-live=polite] p')].map(p => p.textContent.replace(/\\s+/g, ' ').trim())`)
const slider = (page) => page.eval(`(() => { const s = document.querySelector('[role=slider]'); return { now: +s.getAttribute('aria-valuenow'), text: s.getAttribute('aria-valuetext'), min: +s.getAttribute('aria-valuemin'), max: +s.getAttribute('aria-valuemax') } })()`)
const dialog = (page) => page.eval(`(() => { const d = [...document.querySelectorAll('[role=dialog]')].find(d => d.textContent.includes('Load the mountains?')); return d ? d.textContent.replace(/\\s+/g, ' ').trim() : null })()`)
const clickText = (page, text, scope = 'document') => page.eval(`(() => { const b = [...${scope}.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
const checked = (page) => page.eval(`[...document.querySelectorAll('[role=radio][aria-checked=true]')].map(b => b.textContent.trim())`)
const hatches = (page) => page.eval(`document.querySelectorAll('.shade-hatch').length`)
const setDate = (page, d) => page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = ${JSON.stringify(d)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
const waitReady = (page, ms = 60000) => page.waitFor(`!!document.querySelector('[data-spot-state]')`, ms)
const open = async (page) => {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[role=slider]') && !!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(800)
}

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:shadow-level','"flat"'); localStorage.setItem('dpt:shadow-height','2'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 13})); true`)
  // Start with no saved mountains, so the dialog comes.
  await page.eval(`caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shadow-')).map(k => caches.delete(k)))).then(() => true)`)
  await open(page)
  await setDate(page, '2026-12-21')
  await page.wait(500)

  // 1. Mountains opens the dialog; Not now returns to Flat.
  await clickText(page, 'Mountains')
  await page.waitFor(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?'))`, 20000)
  page.log('dialog', await dialog(page))
  await page.shot(`task12-${tag}-dialog`)
  await clickText(page, 'Not now')
  await page.wait(400)
  page.log('after Not now', await checked(page), 'dialog gone', (await dialog(page)) === null)

  // 2. Load: progress, then a state, hatched bands, attribution.
  await clickText(page, 'Mountains')
  await page.waitFor(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?'))`, 20000)
  const t0 = Date.now()
  await clickText(page, 'Load')
  await page.wait(300)
  page.log('while loading', await reading(page))
  await waitReady(page)
  page.log('ready after (s)', ((Date.now() - t0) / 1000).toFixed(1))
  await page.wait(1500)
  page.log('reading', await reading(page), 'hatched bands', await hatches(page))
  await page.shot(`task12-${tag}-ready`)
  await clickText(page, 'Attribution') || await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => /attribution/i.test(b.getAttribute('aria-label') || b.textContent)); b?.click(); return !!b })()`)
  await page.wait(400)
  page.log('attribution names Mapterhorn', await page.eval(`document.body.textContent.includes('Mapterhorn')`))
  await page.key('Escape')
  await page.wait(300)

  // 3. Drag the needle: the state follows; the mask sharpens at rest.
  const box = await page.eval(`(() => { const r = document.querySelector('[role=slider]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  for (const share of [0.35, 0.45, 0.5, 0.55, 0.65]) {
    await page.drag(box[0] + box[2] * 0.5, box[1] + box[3] / 2, box[0] + box[2] * share, box[1] + box[3] / 2)
    await page.wait(600)
    page.log('at', (await slider(page)).text, (await reading(page)).join(' | '))
  }
  await page.shot(`task12-${tag}-noon`)

  // 4. Ground 0 versus Drone 120.
  const sunLine = async () => (await reading(page)).find(l => l.startsWith('Sun here') || l.startsWith('No direct sun')) ?? null
  await clickText(page, 'Ground0') || await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Ground')).click(); true`)
  await page.wait(1500)
  page.log('Ground 0', await sunLine())
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Drone')).click(); true`)
  await page.wait(1500)
  page.log('Drone 120', await sunLine())
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Person')).click(); true`)
  await page.wait(800)

  // 5. Reload: no dialog, ready fast.
  const t1 = Date.now()
  await open(page)
  await setDate(page, '2026-12-21')
  const sawDialog = await page.eval(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?'))`)
  await waitReady(page, 20000)
  page.log('reload: dialog', sawDialog, 'ready after (s)', ((Date.now() - t1) / 1000).toFixed(1), 'checked', await checked(page))

  // 6. Pole.
  await page.eval(`localStorage.setItem('dpt:lat','85'); true`)
  await open(page)
  await page.wait(800)
  page.log('lat 85', await reading(page))

  // 7. Settings: saved megabytes.
  await page.eval(`localStorage.setItem('dpt:lat','${SPOT.lat}'); true`)
  await open(page)
  await page.eval(`document.querySelector('header button').click(); true`)
  await page.wait(400)
  await clickText(page, 'Settings')
  await page.wait(500)
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Saved mountains')).click(); true`)
  await page.wait(1500)
  page.log('saved mountains', await page.eval(`document.querySelector('[data-saved-mountains]')?.textContent`))
  await page.shot(`task12-${tag}-settings`)

  page.log('scroll', await page.eval(`document.documentElement.scrollHeight > innerHeight + 1`))
  page.log('errors', page.errors)
}
