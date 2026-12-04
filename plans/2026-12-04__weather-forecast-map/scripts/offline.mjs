// The forecast layer with no connection: the map must say so.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:shadow-weather-layer', '"sky"'); true`)
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const f = window.fetch; window.fetch = (u, o) => /open-meteo/.test(String(u)) ? Promise.reject(new TypeError('offline')) : f(u, o) })()` })
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[data-weather-source]')`, 30000)
  await page.wait(2500)
  page.log('note offline', await page.eval(`document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`))
  await page.shot('offline-note')
}
