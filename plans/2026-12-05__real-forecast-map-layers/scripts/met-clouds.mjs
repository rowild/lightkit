// MET clouds: the note must say there is no cloud map (tiles answer 404).
const note = `document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`
export default async function (page) {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:weather-layer', '"fc-snow"'); localStorage.setItem('dpt:forecast-map-source', '"met-norway"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 5, lat: 52, zoom: 4 })); true`)
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
  await page.wait(1500); await page.key('Escape'); await page.wait(3000)
  await page.eval(`document.querySelector('button[aria-label^="Weather overlay"]').click(); true`); await page.wait(400)
  page.log('clicked clouds', await page.eval(`(() => { const b = document.querySelector('[role=radio][aria-label="Clouds (forecast)"]'); b?.click(); return !!b })()`))
  await page.wait(600)
  page.log('sources', await page.eval(`[...document.querySelectorAll('[data-map-source] button')].map(b => b.textContent.trim() + (b.disabled ? ' (grey)' : '') + (b.getAttribute('aria-checked') === 'true' ? ' (on)' : ''))`))
  for (let i = 0; i < 8; i++) { page.log(i, await page.eval(note)); await page.wait(1000) }
  await page.shot('met-clouds')
}
