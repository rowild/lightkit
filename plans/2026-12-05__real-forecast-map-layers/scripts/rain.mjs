// One look at the Rain forecast map at zoom 4 over Europe.
export default async function (page) {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:weather-layer', '"fc-rain"'); localStorage.setItem('dpt:forecast-map-source', '"open-meteo"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 10, lat: 50, zoom: 4 })); true`)
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
  await page.wait(1500)
  await page.key('Escape')
  await page.wait(10000)
  await page.shot(process.env.SHOT || 'rain')
  page.log('errors', page.errors)
}
