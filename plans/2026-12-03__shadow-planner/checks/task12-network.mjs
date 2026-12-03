// Task 12, Step 3: Mountains under bad networks, and a phone screen.
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844)
const HALL = { lat: 47.5622, lng: 13.6493 }
const reading = (page) => page.eval(`[...document.querySelectorAll('[aria-live=polite] p')].map(p => p.textContent.replace(/\\s+/g, ' ').trim())`)
const clickText = (page, text) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
const dialogOpen = (page) => page.eval(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?'))`)
const attribution = (page) => page.eval(`(async () => { const b = [...document.querySelectorAll('button')].find(b => /attribution/i.test(b.getAttribute('aria-label') || '')); b?.click(); await new Promise(r => setTimeout(r, 400)); const t = document.body.textContent; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return { mapterhorn: t.includes('Terrain © Mapterhorn'), aws: t.includes('Mapzen Terrain Tiles on AWS') } })()`)
const store = (page, spot, level = 'terrain') => page.eval(`localStorage.setItem('dpt:lat','${spot.lat}'); localStorage.setItem('dpt:lng','${spot.lng}'); localStorage.setItem('dpt:shadow-level','"${level}"'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${spot.lng}, lat: ${spot.lat}, zoom: 13})); true`)
const open = async (page) => {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[role=slider]')`, 30000)
  await page.wait(1500)
}
const clearShadowCaches = (page) => page.eval(`caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shadow-')).map(k => caches.delete(k)))).then(() => true)`)
const settle = async (page, ms = 60000) => page.waitFor(`(() => { const t = document.body.textContent; return !!document.querySelector('[data-spot-state]') || t.includes('did not load') || t.includes('needs internet') || [...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('Load the mountains?')) })()`, ms)

export default async function (page) {
  await page.cdp('Network.enable')
  // The browser's own HTTP cache would hide the network cases.
  await page.cdp('Network.setCacheDisabled', { cacheDisabled: true })
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })

  // A. Phone: Mountains ready (cached from the first check), the page fits one screen.
  await store(page, HALL)
  await open(page)
  await settle(page)
  if (await dialogOpen(page)) await clickText(page, 'Load')
  await page.waitFor(`!!document.querySelector('[data-spot-state]')`, 90000)
  page.log('phone: ready', await reading(page))
  page.log('phone: scroll', await page.eval(`({ doc: document.documentElement.scrollHeight, view: innerHeight })`))
  await page.shot('task12-390x844-ready')

  // B. Offline (inside the open page; the dev server cannot serve a reload offline).
  await page.cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await page.eval(`(() => { window.dispatchEvent(new Event('offline')); return navigator.onLine })()`).then(v => page.log('navigator.onLine', v))
  await clickText(page, 'Flat'); await page.wait(400); await clickText(page, 'Mountains')
  await settle(page, 20000).catch(() => {})
  page.log('offline, cached place', await reading(page))
  const mapB = await page.eval(`(() => { const r = document.querySelector('.ol-viewport').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  await page.click(mapB[0] + mapB[2] * 0.8, mapB[1] + mapB[3] * 0.2)
  await page.wait(1500)
  await settle(page, 20000).catch(() => {})
  page.log('offline, new place', await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`), await reading(page))
  await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })

  // C. Mapterhorn blocked: the place loads from AWS.
  await clearShadowCaches(page)
  await page.cdp('Network.setBlockedURLs', { urls: ['*tiles.mapterhorn.com*'] })
  await store(page, HALL)
  await open(page)
  await settle(page)
  if (await dialogOpen(page)) await clickText(page, 'Load')
  await settle(page).catch(() => {})
  await page.waitFor(`!!document.querySelector('[data-spot-state]') || document.body.textContent.includes('did not load')`, 90000).catch(() => {})
  page.log('mapterhorn blocked', await reading(page), await attribution(page))

  // D. Both blocked.
  await clearShadowCaches(page)
  await page.cdp('Network.setBlockedURLs', { urls: ['*tiles.mapterhorn.com*', '*elevation-tiles-prod*'] })
  await open(page)
  await settle(page)
  if (await dialogOpen(page)) await clickText(page, 'Load')
  await page.waitFor(`document.body.textContent.includes('did not load')`, 60000).catch(() => {})
  page.log('both blocked', await reading(page))
  await page.shot('task12-390x844-failed')
  await page.cdp('Network.setBlockedURLs', { urls: [] })

  // E. Slow network, then a new spot during the load: the old place never shows.
  await clearShadowCaches(page)
  await open(page)
  await settle(page)
  // Slow only from here on: the dev server's page itself must load at full speed.
  await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 100 * 1024 })
  if (await dialogOpen(page)) await clickText(page, 'Load')
  await page.wait(2500)
  page.log('slow: loading', await reading(page))
  const map = await page.eval(`(() => { const r = document.querySelector('.ol-viewport').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  await page.click(map[0] + map[2] * 0.8, map[1] + map[3] * 0.2)
  await page.wait(1500)
  const spot2 = await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`)
  page.log('new spot', spot2, 'reading', await reading(page), 'dialog', await dialogOpen(page))
  if (await dialogOpen(page)) await clickText(page, 'Not now')
  await page.wait(12000)
  page.log('12 s later: reading', await reading(page), 'mask shown', await page.eval(`!!document.querySelector('[data-spot-state]')`))
  await page.cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })

  // F. Settings: Clear sets 0.0 MB, and the next visit asks again.
  await store(page, HALL)
  await open(page)
  await settle(page)
  if (await dialogOpen(page)) await clickText(page, 'Load')
  await page.waitFor(`!!document.querySelector('[data-spot-state]')`, 90000).catch(() => {})
  await page.eval(`document.querySelector('header button').click(); true`)
  await page.wait(400)
  await clickText(page, 'Settings')
  await page.wait(500)
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Saved mountains')).click(); true`)
  await page.wait(1500)
  const before = await page.eval(`document.querySelector('[data-saved-mountains]')?.textContent`)
  await page.eval(`[...document.querySelectorAll('[role=dialog] button, aside button, button')].find(b => b.textContent.trim() === 'Clear').click(); true`)
  await page.wait(1500)
  page.log('settings before', before, 'after Clear', await page.eval(`document.querySelector('[data-saved-mountains]')?.textContent`))
  await open(page)
  await settle(page)
  page.log('next visit asks', await dialogOpen(page))
  page.log('errors', page.errors)
}
