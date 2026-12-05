// Why is the Open-Meteo layer empty? WebGL, requests, console warnings.
export default async function (page) {
  await page.cdp('Runtime.enable', {})
  const warns = []
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:weather-layer', '"fc-rain"'); localStorage.setItem('dpt:forecast-map-source', '"open-meteo"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 10, lat: 50, zoom: 4 })); true`)
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`performance.setResourceTimingBufferSize(20000); true`)
  await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
  await page.wait(1500)
  await page.key('Escape')
  await page.wait(12000)
  page.log('webgl2', await page.eval(`!!document.createElement('canvas').getContext('webgl2')`))
  page.log('resources', await page.eval(`JSON.stringify(performance.getEntriesByType('resource').filter(e => /s3|open-meteo|worker|wasm/.test(e.name)).map(e => [e.name.slice(0, 140), e.responseStatus, Math.round(e.transferSize)]))`))
  page.log('canvases', await page.eval(`JSON.stringify([...document.querySelectorAll('.ol-layer canvas, canvas')].map(c => [c.width, c.height, c.className]))`))
  page.log('errors', page.errors)
}
