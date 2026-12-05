// The browser checks of plans/2026-12-05__real-forecast-map-layers.md, Task 5. Real network.
const BASE = 'http://localhost:4000'
const note = `document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`
const omFiles = `[...new Set(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('.om')).map(n => n.split('/').pop()))]`
const centre = (sel) => `(() => { const out = []; for (const el of document.querySelectorAll(${JSON.stringify(sel)})) { const b = el.getBoundingClientRect(); const t = el.querySelector('span').getBoundingClientRect(); out.push([Math.round((t.left + t.width / 2 - b.left - b.width / 2) * 100) / 100, Math.round((t.top + t.height / 2 - b.top - b.height / 2) * 100) / 100]) } return out })()`
const setDate = (iso) => `(() => { const i = document.querySelector('input[type=date]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(iso)}); i.dispatchEvent(new Event('input', { bubbles: true })); return i.value })()`
const day = (plus) => new Date(Date.now() + plus * 86400000).toISOString().slice(0, 10)
const openMenu = `(() => { document.querySelector('button[aria-label^="Weather overlay"]').click(); return true })()`
const menu = `[...document.querySelectorAll('[role=radiogroup][aria-label="Weather overlay"] [role=radio]')].map(b => b.getAttribute('aria-label') + (b.disabled ? ' (grey)' : ''))`
const divider = `!!document.querySelector('[role=radiogroup][aria-label="Weather overlay"] span[aria-hidden=true]')`
const sources = `[...document.querySelectorAll('[data-map-source] button')].map(b => b.textContent.trim() + (b.disabled ? ' (grey)' : '') + (b.getAttribute('aria-checked') === 'true' ? ' (on)' : ''))`
const key = `document.querySelector('[data-map-key]')?.textContent.replace(/\\s+/g, ' ').trim() ?? null`
const fits = `(() => { const map = document.querySelector('[data-map-source]').closest('.relative.overflow-hidden, .relative') ; const m = document.querySelector('.ol-viewport').getBoundingClientRect(); const out = {}; for (const [n, s] of [['menu', '[role=radiogroup][aria-label="Weather overlay"]'], ['switch', '[data-map-source]'], ['key', '[data-map-key]']]) { const e = document.querySelector(s); if (!e) { out[n] = 'none'; continue } const r = e.getBoundingClientRect(); out[n] = r.right <= m.right + 0.5 && r.left >= m.left - 0.5 ? 'fits' : 'OVERFLOWS by ' + Math.round(r.right - m.right) } return out })()`
const waitLoaded = async (page) => {
  const t0 = Date.now()
  try { await page.waitFor(`(${note}) !== 'Loading forecast map…'`, 60000) } catch { return 'still loading after 60 s' }
  return `${Math.round((Date.now() - t0) / 100) / 10} s`
}

async function fresh (page, path, W, H, dark, storage) {
  await page.goto(BASE + path, { width: W, height: H, dark })
  await page.eval(`localStorage.clear(); ${Object.entries(storage).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join(' ')} true`)
  await page.goto(BASE + path, { width: W, height: H, dark })
  await page.eval(`performance.setResourceTimingBufferSize(20000); true`)
  await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
}

export default async function (page) {
  const view = JSON.stringify({ lon: 5, lat: 52, zoom: 4 })
  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    const tag = `${W}-${dark ? 'dark' : 'light'}`
    const theme = dark ? '"dark"' : '"light"'

    page.log(`=== Shadow ${tag}`)
    await fresh(page, '/shadow', W, H, dark, { 'dpt:shadow-weather-layer': '"fc-rain"', 'dpt:map-view': view, 'dpt:theme': theme })
    page.log('note at start', await page.eval(note))
    page.log('first map drawn after', await waitLoaded(page), '| note', await page.eval(note))
    page.log('key', await page.eval(key))
    page.log('sources', await page.eval(sources), '| centre [dx,dy]', await page.eval(centre('[data-map-source] button')))
    await page.eval(openMenu); await page.wait(300)
    page.log('menu', await page.eval(menu), '| divider', await page.eval(divider), '| fits', await page.eval(fits))
    await page.shot(`check-shadow-${tag}-menu`)
    await page.eval(openMenu); await page.wait(200)
    page.log('om files', await page.eval(omFiles))
    await page.eval(`document.querySelector('[role=slider]').focus(); true`)
    for (let i = 0; i < 3; i++) { await page.key('PageUp'); await page.wait(100) }
    await page.wait(1000)
    page.log('needle +3 h: new hour drawn after', await waitLoaded(page), '| om files', await page.eval(omFiles))
    await page.shot(`check-shadow-${tag}-rain-om`)

    // MET Norway: rain, and Snow is grey in the menu.
    await page.eval(`[...document.querySelectorAll('[data-map-source] button')].find(b => b.textContent.includes('MET')).click(); true`)
    await page.wait(500)
    page.log('MET rain drawn after', await waitLoaded(page), '| key', await page.eval(key), '| sources', await page.eval(sources))
    await page.eval(openMenu); await page.wait(300)
    page.log('menu on MET', await page.eval(menu))
    await page.eval(openMenu); await page.wait(200)
    await page.shot(`check-shadow-${tag}-rain-met`)
    await page.eval(`document.querySelector('button[aria-label=Attribution]').click(); true`); await page.wait(400)
    page.log('attribution', await page.eval(`[...document.querySelectorAll('[role=dialog] li')].map(l => l.textContent.trim())`))
    await page.key('Escape'); await page.wait(300)

    page.log(`=== Solar ${tag}`)
    await fresh(page, '/solar', W, H, dark, { 'dpt:weather-layer': '"fc-snow"', 'dpt:forecast-map-source': '"met-norway"', 'dpt:map-view': view, 'dpt:theme': theme })
    await page.wait(1500); await page.key('Escape')
    page.log('snow with MET stored: sources', await page.eval(sources), '| drawn after', await waitLoaded(page), '| note', await page.eval(note))
    await page.shot(`check-solar-${tag}-snow`)
    await page.eval(openMenu); await page.wait(300)
    await page.eval(`document.querySelector('[role=radio][aria-label="Clouds (forecast)"]').click(); true`); await page.wait(300)
    await page.eval(`[...document.querySelectorAll('[data-map-source] button')].find(b => b.textContent.includes('MET')).click(); true`)
    await page.wait(6000)
    page.log('MET clouds: note', await page.eval(note), '| centre of note', await page.eval(centre('[data-weather-now]')))
    await page.eval(`[...document.querySelectorAll('[data-map-source] button')].find(b => b.textContent.includes('Open-Meteo')).click(); true`)
    page.log('OM clouds drawn after', await waitLoaded(page))
    await page.shot(`check-solar-${tag}-clouds-om`)
    await page.eval(setDate(day(5)))
    page.log('+5 days, OM clouds: drawn after', await waitLoaded(page), '| note', await page.eval(note))
    await page.eval(`[...document.querySelectorAll('[data-map-source] button')].find(b => b.textContent.includes('MET')).click(); true`)
    await page.wait(3000)
    page.log('+5 days, MET clouds: note', await page.eval(note))
    await page.eval(`[...document.querySelectorAll('[data-map-source] button')].find(b => b.textContent.includes('Open-Meteo')).click(); true`)
    await page.eval(setDate(day(20)))
    await page.wait(3000)
    page.log('+20 days: note', await page.eval(note))
  }
  page.log('errors', page.errors)
}
