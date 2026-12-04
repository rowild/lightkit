// Task 25: the Sky line. Requests, states, reload, offline, fast picks, phone fit.
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900), DARK = !!process.env.DARK
const tag = `${W}x${H}-${DARK ? 'dark' : 'light'}`
const SPOT = { lat: 47.5622, lng: 13.6493 }
const row = `document.querySelector('[data-sky]')`
const rowText = (page) => page.eval(`${row} ? ${row}.textContent.replace(/\\s+/g, ' ').trim() : null`)
// The resource-timing list fills up with map tiles, so count the fetch calls.
const spy = `(() => { if (window.__meteo === undefined) { window.__meteo = 0; const f = window.fetch; window.fetch = (u, o) => { if (String(u).includes('api.open-meteo.com')) window.__meteo++; return f(u, o) } } return true })()`
const meteo = (page) => page.eval(`window.__meteo`)
const map = `document.querySelector('.ol-viewport')`
const clickMap = async (page, fx, fy) => {
  const r = await page.eval(`(() => { const b = ${map}.getBoundingClientRect(); return [b.left, b.top, b.width, b.height] })()`)
  await page.click(Math.round(r[0] + r[2] * fx), Math.round(r[1] + r[3] * fy))
}
const setDate = (page, d) => page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = ${JSON.stringify(d)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
const ymd = (days) => { const t = new Date(Date.now() + days * 864e5); return t.toISOString().slice(0, 10) }

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.eval(`localStorage.clear(); localStorage.setItem('dpt:theme', ${JSON.stringify(DARK ? '"dark"' : '"light"')}); localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 12})); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${row} && !!${map}`, 30000)
  await page.eval(spy)
  await page.wait(2500)
  // Noon today, so the sun is up.
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp')
  await page.wait(800)
  page.log('fresh: row', await rowText(page), '| open-meteo requests', await meteo(page))
  await page.shot(`phase-5-sky-${tag}-off`)

  await page.eval(`[...${row}.querySelectorAll('button')].find(b => b.textContent.includes('Show the cloud forecast')).click(); true`)
  page.log('just after tap:', await rowText(page))
  await page.waitFor(`!!document.querySelector('[data-sky-text]')`, 15000)
  page.log('on: row', await rowText(page), '| requests', await meteo(page))
  await page.shot(`phase-5-sky-${tag}-on`)
  const fit = await page.eval(`({ scroll: document.documentElement.scrollHeight, inner: innerHeight, rowBottom: Math.round(${row}.getBoundingClientRect().bottom) })`)
  page.log('fit', fit)

  // The ✕: centred, measured.
  page.log('hide icon offset', await page.eval(`(() => { const b = ${row}.querySelector('.sky-hide'); const i = b.querySelector('svg'); const r = b.getBoundingClientRect(), s = i.getBoundingClientRect(); return [ +(s.left + s.width/2 - r.left - r.width/2).toFixed(2), +(s.top + s.height/2 - r.top - r.height/2).toFixed(2), r.width, r.height ] })()`))

  // Attribution while on.
  await page.eval(`document.querySelector('button[aria-label=Attribution]').click(); true`)
  await page.wait(500)
  page.log('attribution has open-meteo', await page.eval(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Cloud forecast: Open-Meteo (CC BY 4.0)'))`))
  await page.key('Escape'); await page.wait(400)

  // Needle: new text, no new request.
  const before = await meteo(page)
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  for (let i = 0; i < 4; i++) await page.key('PageUp')
  await page.wait(800)
  page.log('needle +4h: row', await rowText(page), '| new requests', (await meteo(page)) - before)

  // New spot: one request.
  const b2 = await meteo(page)
  await clickMap(page, 0.3, 0.4)
  await page.wait(2500)
  page.log('new spot: row', await rowText(page), '| new requests', (await meteo(page)) - b2)

  // Ten fast picks: one request.
  const b3 = await meteo(page)
  for (let i = 0; i < 10; i++) { await clickMap(page, 0.2 + i * 0.05, 0.6); await page.wait(60) }
  await page.wait(2500)
  page.log('ten fast picks: new requests', (await meteo(page)) - b3, '| row', await rowText(page))

  // 17 days ahead, yesterday.
  await setDate(page, ymd(17)); await page.wait(800)
  await page.eval(`document.querySelector('[role=slider]').focus(); true`); await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp'); await page.wait(500)
  page.log('17 days ahead:', await rowText(page))
  await setDate(page, ymd(-1)); await page.wait(800)
  await page.eval(`document.querySelector('[role=slider]').focus(); true`); await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp'); await page.wait(500)
  page.log('yesterday:', await rowText(page))
  await setDate(page, ymd(0)); await page.wait(800)
  await page.eval(`document.querySelector('[role=slider]').focus(); true`); await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp'); await page.wait(500)

  // Offline, new spot.
  await page.cdp('Network.enable', {})
  const readingBefore = await page.eval(`document.querySelector('[data-sky]').previousElementSibling?.textContent.replace(/\\s+/g,' ').trim()`)
  await page.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await clickMap(page, 0.7, 0.3)
  await page.wait(2500)
  page.log('offline new spot:', await rowText(page), '| reading above still there', !!(await page.eval(`document.querySelector('[data-sky]').previousElementSibling?.textContent.trim()`)))
  await page.shot(`phase-5-sky-${tag}-offline`)
  await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await page.eval(`[...${row}.querySelectorAll('button')].find(b => b.textContent.trim() === 'Retry').click(); true`)
  await page.wait(3000)
  page.log('after Retry:', await rowText(page))

  // Reload keeps it on.
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${row}`, 30000)
  await page.wait(2500)
  page.log('after reload:', await rowText(page))

  // Hide: off again, attribution without it.
  await page.eval(`${row}.querySelector('.sky-hide').click(); true`)
  await page.wait(400)
  page.log('after hide:', await rowText(page), '| stored', await page.eval(`localStorage.getItem('dpt:shadow-sky')`))
  await page.eval(`document.querySelector('button[aria-label=Attribution]').click(); true`)
  await page.wait(500)
  page.log('attribution has open-meteo when off', await page.eval(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Cloud forecast: Open-Meteo'))`))
  page.log('errors', page.errors)
}
