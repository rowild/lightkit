// The browser checks of plans/2026-12-04__weather-forecast-map.md, Task 9.
import { fakeOpenMeteo } from './fake-sky.mjs'
import { fakeOpenWeather } from './fake-ow.mjs'

const BASE = 'http://localhost:4000'
const reqs = `window.__req.length`
const omReqs = `window.__req.filter(r => r.includes('open-meteo')).length`
const owReqs = `window.__req.filter(r => r.includes('openweathermap')).length`
const note = `document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`
const centre = (sel) => `(() => { const out = []; for (const el of document.querySelectorAll(${JSON.stringify(sel)})) { const b = el.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(el.querySelector('span') ?? el); const t = el.querySelector('span').getBoundingClientRect(); out.push([Math.round((t.left + t.width / 2 - b.left - b.width / 2) * 100) / 100, Math.round((t.top + t.height / 2 - b.top - b.height / 2) * 100) / 100]) } return out })()`
const basemapNames = `[...document.querySelectorAll('button[aria-pressed]')].map(b => b.textContent.trim())`
const pressedBasemap = `[...document.querySelectorAll('button[aria-pressed="true"]')].map(b => b.textContent.trim())`
const setDate = (iso) => `(() => { const i = document.querySelector('input[type=date]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(iso)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return i.value })()`
const day = (plus) => { const d = new Date(Date.now() + plus * 86400000); return d.toISOString().slice(0, 10) }
// Sum of the sky canvas's alpha over a sample: > 0 means something is drawn.
const skyInk = `(() => { const cs = [...document.querySelectorAll('.ol-layer canvas, canvas')].filter(c => c.width > 300 && c.style.position === 'absolute'); let best = 0; for (const c of cs) { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 0; for (let i = 3; i < d.length; i += 400) a += d[i]; best = Math.max(best, a) } catch {} } return best })()`

async function fresh (page, path, W, H, dark, storage) {
  await page.goto(BASE + path, { width: W, height: H, dark })
  await page.eval(`localStorage.clear(); ${Object.entries(storage).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join(' ')} true`)
  await page.goto(BASE + path, { width: W, height: H, dark })
  await page.waitFor(`!!document.querySelector('button[aria-label^="Weather overlay"]')`, 30000)
  await page.wait(2500)
}

export default async function (page) {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: fakeOpenMeteo })
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: fakeOpenWeather })
  const view = JSON.stringify({ lon: 13.6, lat: 47.6, zoom: 8 })

  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    const tag = `${W}-${dark ? 'dark' : 'light'}`
    page.log(`=== Shadow ${tag}`)
    await fresh(page, '/shadow', W, H, dark, { 'dpt:shadow-weather-layer': '"sky"', 'dpt:map-view': view, 'dpt:theme': dark ? '"dark"' : '"light"' })
    page.log('title', await page.eval('document.title'), '| heading', await page.eval(`document.body.innerText.includes('SHADOW CHECK') || document.body.innerText.includes('Shadow Check')`))
    page.log('requests at load', await page.eval(omReqs), '| sky drawn', (await page.eval(skyInk)) > 0)
    page.log('basemaps without Carto key', await page.eval(basemapNames))
    page.log('menu', await page.eval(`(() => { document.querySelector('button[aria-label^="Weather overlay"]').click(); return true })()`))
    await page.wait(300)
    page.log('menu entries', await page.eval(`[...document.querySelectorAll('[role=radiogroup][aria-label="Weather overlay"] [role=radio]')].map(b => b.getAttribute('aria-label'))`))
    await page.key('Escape')
    await page.eval(`document.querySelector('button[aria-label^="Weather overlay"]').click(); true`)
    page.log('source buttons', await page.eval(`[...document.querySelectorAll('[data-weather-source] button')].map(b => b.textContent.trim() + (b.disabled ? ' (disabled)' : '') + (b.getAttribute('aria-checked') === 'true' ? ' (on)' : ''))`))
    page.log('centre of source names [dx, dy]', await page.eval(centre('[data-weather-source] button')))

    // The needle moves 3 hours: no new request.
    await page.eval(`document.querySelector('[role=slider]').focus(); true`)
    for (let i = 0; i < 3; i++) await page.key('PageUp')
    await page.wait(800)
    page.log('after needle +3 h: requests', await page.eval(omReqs))
    // 5 days ahead: one new request (outside the fetched 3 days).
    page.log('date', await page.eval(setDate(day(5))))
    await page.wait(1500)
    page.log('after date +5 d: requests', await page.eval(omReqs), '| note', await page.eval(note))
    await page.shot(`check-${tag}-sky-plus5`)
    // 20 days ahead: beyond Open-Meteo.
    await page.eval(setDate(day(20)))
    await page.wait(1500)
    page.log('date +20 d: note', await page.eval(note))
    if (await page.eval(note)) page.log('centre of note', await page.eval(centre('[data-weather-now]')))
    page.log('phone fit: scroll', await page.eval('document.documentElement.scrollHeight'), 'inner', await page.eval('innerHeight'))
  }

  page.log('=== OpenWeather source (made-up answers, fake key)')
  await fresh(page, '/shadow', 1440, 900, false, { 'dpt:shadow-weather-layer': '"sky"', 'dpt:map-view': view, OWM_API_KEY: 'TESTKEY-not-real' })
  const before = await page.eval(owReqs)
  await page.eval(`[...document.querySelectorAll('[data-weather-source] button')].find(b => b.textContent.includes('OpenWeather')).click(); true`)
  await page.wait(3000)
  page.log('OpenWeather requests for the grid', (await page.eval(owReqs)) - before, '| sky drawn', (await page.eval(skyInk)) > 0)
  page.log('a logged request (key hidden by the spy)', await page.eval(`window.__req.find(r => r.includes('openweathermap'))`))
  await page.shot('check-ow-sky-now')
  await page.eval(setDate(day(7)))
  await page.wait(1500)
  page.log('OpenWeather 7 days ahead: note', await page.eval(note))
  await page.shot('check-ow-plus7')
  // A now-map at another day.
  await page.eval(setDate(day(2)))
  await page.eval(`document.querySelector('button[aria-label^="Weather overlay"]').click(); true`)
  await page.wait(300)
  await page.eval(`document.querySelector('[role=radio][aria-label="Clouds"]').click(); true`)
  await page.wait(1200)
  page.log('now-map Clouds at +2 d: note', await page.eval(note), '| source switch shown', await page.eval(`!!document.querySelector('[data-weather-source]')`))
  page.log('attribution', await page.eval(`(() => { document.querySelector('button[aria-label=Attribution]').click(); return true })()`))
  await page.wait(400)
  page.log('attribution lines', await page.eval(`[...document.querySelectorAll('[role=dialog] li')].map(l => l.textContent.trim())`))
  await page.key('Escape')

  page.log('=== Carto')
  await fresh(page, '/shadow', 1440, 900, false, { 'dpt:map-style': '"light"', 'dpt:map-view': view })
  page.log('stored Day, no key: pressed', await page.eval(pressedBasemap), '| list', await page.eval(basemapNames))
  await fresh(page, '/shadow', 1440, 900, false, { 'dpt:map-style': '"light"', 'dpt:map-view': view, CARTO_API_KEY: 'fake-carto-key' })
  await page.wait(1500)
  page.log('stored Day, with key: pressed', await page.eval(pressedBasemap), '| list', await page.eval(basemapNames))
  page.log('Carto tile addresses', await page.eval(`[...new Set(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('cartocdn')).map(n => n.replace(/\\/\\d+\\/\\d+\\/\\d+\\.png/, '/{z}/{x}/{y}.png').replace(/key=[^&]+/, 'key=' + (n.includes('key=fake-carto-key') ? 'THE-KEY' : 'OTHER'))))]`))
  await page.shot('check-carto-fake-key')
  // Settings drawer.
  await page.eval(`document.querySelector('button[aria-label="Menu"]').click(); true`)
  await page.wait(700)
  await page.eval(`[...document.querySelectorAll('nav[aria-label="Main"] button')].find(b => b.textContent.trim() === 'Settings').click(); true`)
  await page.wait(800)
  page.log('settings: Carto field', await page.eval(`!!document.querySelector('[data-carto-key] input#carto-key')`), '| value is the stored key', await page.eval(`document.querySelector('#carto-key')?.value === 'fake-carto-key'`))
  await page.shot('check-settings-keys')

  page.log('=== Solar')
  await fresh(page, '/solar', 1440, 900, false, { 'dpt:weather-layer': '"sky"', 'dpt:map-view': view })
  page.log('solar sky drawn', (await page.eval(skyInk)) > 0, '| requests', await page.eval(omReqs))
  await page.eval(`document.querySelector('button[aria-label^="Weather overlay"]').click(); true`)
  await page.wait(300)
  page.log('solar menu', await page.eval(`[...document.querySelectorAll('[role=radiogroup][aria-label="Weather overlay"] [role=radio]')].map(b => b.getAttribute('aria-label'))`))
  await page.shot('check-solar-sky')
  page.log('solar date +3: ', await page.eval(setDate(day(3))))
  await page.wait(1500)
  page.log('solar requests after date change', await page.eval(omReqs))

  page.log('=== Reduced motion')
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await fresh(page, '/shadow', 1440, 900, false, { 'dpt:shadow-weather-layer': '"sky"', 'dpt:map-view': view })
  const a = await page.eval(skyInk)
  await page.wait(700)
  const b = await page.eval(skyInk)
  page.log('reduced motion: drawn', a > 0, '| still (same picture after 700 ms)', a === b)
  await page.cdp('Emulation.setEmulatedMedia', { features: [] })
  page.log('errors', page.errors)
}
