// Task 6, Step 4: the Shadow Planner page.
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844), DARK = process.env.DARK === '1'
const tag = `${W}x${H}-${DARK ? 'dark' : 'light'}`
const open = async (page) => {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!document.querySelector('[role=slider]') && !!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(1500)
}
const reading = (page) => page.eval(`[...document.querySelectorAll('[aria-live=polite] p')].map(p => p.textContent.replace(/\\s+/g, ' ').trim())`)
const slider = (page) => page.eval(`(() => { const s = document.querySelector('[role=slider]'); return { now: +s.getAttribute('aria-valuenow'), text: s.getAttribute('aria-valuetext'), min: +s.getAttribute('aria-valuemin'), max: +s.getAttribute('aria-valuemax') } })()`)
const features = (page) => page.eval(`(() => { const m = document.querySelector('.ol-viewport'); return !!m })()`)

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.eval(`localStorage.setItem('dpt:lat','47.27'); localStorage.setItem('dpt:lng','11.39'); localStorage.removeItem('dpt:shadow-height'); localStorage.removeItem('dpt:shadow-level'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: 11.39, lat: 47.27, zoom: 15})); true`)
  await open(page)

  // 1. Fits one screen, nothing scrolls.
  page.log('scroll', await page.eval(`({ doc: document.documentElement.scrollHeight, view: innerHeight, scrolls: document.documentElement.scrollHeight > innerHeight + 1 })`))
  page.log('title', await page.eval('document.title'))
  const s0 = await slider(page)
  page.log('slider at start', s0.text, 'live (Now hidden)', await page.eval(`![...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Now')`))
  page.log('reading now', await reading(page))
  await page.shot(`task6-${tag}-start`)

  // 2. Drag the needle to 40 % of the track: the reading changes, "Now" shows.
  const box = await page.eval(`(() => { const r = document.querySelector('[role=slider]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  await page.drag(box[0] + box[2] * 0.5, box[1] + box[3] / 2, box[0] + box[2] * 0.4, box[1] + box[3] / 2)
  await page.wait(500)
  const s1 = await slider(page)
  page.log('after drag to 40 %', s1.text, 'share', ((s1.now - s1.min) / (s1.max - s1.min)).toFixed(3), 'Now shown', await page.eval(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Now')`))
  page.log('reading', await reading(page))
  await page.shot(`task6-${tag}-dragged`)

  // 3. Arrow key moves 5 minutes.
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('ArrowRight')
  await page.wait(200)
  const s2 = await slider(page)
  page.log('ArrowRight moves (min)', (s2.now - s1.now) / 60000)
  await page.key('PageDown')
  await page.wait(200)
  page.log('PageDown moves (min)', ((await slider(page)).now - s2.now) / 60000)

  // 4. Night: Home goes to the span start (the nadir).
  await page.key('Home')
  await page.wait(300)
  page.log('at Home', (await slider(page)).text, await reading(page))
  await page.shot(`task6-${tag}-night`)

  // 5. Just after sunrise: step forward until the sun is up.
  let r = await reading(page)
  for (let i = 0; i < 400 && r[0] === 'The sun is down.'; i++) { await page.key('ArrowRight'); r = await reading(page) }
  page.log('first sun', (await slider(page)).text, r)

  // 6. Tree 15, survives a reload.
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Tree')).click(); true`)
  await page.wait(300)
  page.log('after Tree, stored', await page.eval(`localStorage.getItem('dpt:shadow-height')`))
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  for (let i = 0; i < 5; i++) await page.key('PageUp')
  page.log('reading at noon-ish with Tree', (await slider(page)).text, await reading(page))
  await page.shot(`task6-${tag}-tree`)
  await open(page)
  page.log('after reload: height pressed', await page.eval(`[...document.querySelectorAll('button[aria-pressed=true]')].map(b => b.textContent.replace(/\\s+/g, ' ').trim())`))

  // 7. Bad stored values.
  await page.eval(`localStorage.setItem('dpt:shadow-height', '"banana"'); localStorage.setItem('dpt:shadow-level', '"3d"'); true`)
  await open(page)
  page.log('bad values: height pressed', await page.eval(`[...document.querySelectorAll('button[aria-pressed=true]')].map(b => b.textContent.replace(/\\s+/g, ' ').trim())`),
    'level checked', await page.eval(`[...document.querySelectorAll('[role=radio][aria-checked=true]')].map(b => b.textContent.trim())`))

  // 8. Pick a spot here, then /solar has the same spot.
  const map = await page.eval(`(() => { const r = document.querySelector('.ol-viewport').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  await page.click(map[0] + map[2] * 0.3, map[1] + map[3] * 0.35)
  await page.wait(1000)
  const spot = await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`)
  page.log('spot picked here', spot)
  page.log('weather button on /shadow', await page.eval(`!!document.querySelector('[aria-label^="Weather overlay:"]')`))
  page.log('stored solar weather layer', await page.eval(`localStorage.getItem('dpt:weather-layer')`))

  // 9. Centring: needle knob on the track's centre line; the ⓘ icon in its box.
  page.log('knob centre offset px', await page.eval(`(() => { const t = document.querySelector('[role=slider]').getBoundingClientRect(); const k = document.querySelector('[data-needle-knob]').getBoundingClientRect(); return +((k.top + k.height / 2) - (t.top + t.height / 2)).toFixed(2) })()`))
  page.log('needle line x vs knob x px', await page.eval(`(() => { const k = document.querySelector('[data-needle-knob]').getBoundingClientRect(); const l = document.querySelector('[data-needle-line]').getBoundingClientRect(); return +((l.left + l.width / 2) - (k.left + k.width / 2)).toFixed(2) })()`))
  page.log('info icon offset in its box (x, y)', await page.eval(`(() => { const b = document.querySelector('[aria-label="About the Shadow Planner"]'); const r = b.getBoundingClientRect(); const i = b.querySelector('svg').getBoundingClientRect(); return [+((i.left + i.width / 2) - (r.left + r.width / 2)).toFixed(2), +((i.top + i.height / 2) - (r.top + r.height / 2)).toFixed(2)] })()`))

  await page.goto('http://localhost:4000/solar', { width: W, height: H, dark: DARK })
  await page.wait(1500)
  page.log('/solar spot', await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`), 'same', JSON.stringify(spot) === JSON.stringify(await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`)))
}
