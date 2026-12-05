// How many times is the forecast layer built on one page load? (needs DEBUG-TEMP)
export default async function (page) {
  for (let run = 0; run < 3; run++) {
    await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
    await page.eval(`localStorage.setItem('dpt:weather-layer', '"fc-clouds"'); localStorage.setItem('dpt:forecast-map-source', '"open-meteo"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 10, lat: 50, zoom: 4 })); true`)
    await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
    await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
    await page.wait(1500)
    await page.key('Escape')
    await page.wait(25000)
    page.log(run, await page.eval(`JSON.stringify([window.__builds, window.__tilesAt, window.__tileErr])`))
    await page.shot('builds-' + run)
  }
}
