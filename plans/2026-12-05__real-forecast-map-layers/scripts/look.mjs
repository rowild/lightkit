// First look: each forecast map (Open-Meteo rain, snow, clouds; MET rain, clouds) on /solar.
const set = (layer, source, zoom, lon = 10, lat = 50) => `
  localStorage.setItem('dpt:weather-layer', JSON.stringify(${JSON.stringify(layer)}));
  localStorage.setItem('dpt:forecast-map-source', JSON.stringify(${JSON.stringify(source)}));
  localStorage.setItem('dpt:map-view', JSON.stringify({ lon: ${lon}, lat: ${lat}, zoom: ${zoom} })); true`
export default async function (page) {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  const runs = [
    ['fc-rain', 'open-meteo', 2], ['fc-rain', 'open-meteo', 6], ['fc-snow', 'open-meteo', 4],
    ['fc-clouds', 'open-meteo', 4], ['fc-rain', 'met-norway', 4], ['fc-clouds', 'met-norway', 4]
  ]
  for (const [layer, source, zoom] of runs) {
    await page.eval(set(layer, source, zoom))
    await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
    await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
    await page.wait(1500)
    await page.key('Escape')
    await page.wait(9000)
    page.log(layer, source, zoom,
      'key:', await page.eval(`document.querySelector('[data-map-key]')?.textContent.replace(/\\s+/g,' ').trim() ?? null`),
      'note:', await page.eval(`document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`),
      'isolated:', await page.eval(`self.crossOriginIsolated`))
    await page.shot(`look-${layer}-${source}-z${zoom}`)
  }
  page.log('errors', page.errors)
}
