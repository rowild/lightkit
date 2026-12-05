// The app's own rain tiles: how many pixels each one paints (needs the DEBUG-TEMP hook).
export default async function (page) {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:weather-layer', '"${process.env.LAYER || 'fc-rain'}"'); localStorage.setItem('dpt:forecast-map-source', '"open-meteo"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 10, lat: 50, zoom: 4 })); true`)
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
  await page.wait(12000)
  page.log(await page.eval(`JSON.stringify(window.__tiles ?? null)`))
}
