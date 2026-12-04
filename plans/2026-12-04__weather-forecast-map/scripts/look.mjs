// First look: the drawn sky over a wide view, on the Shadow page and the Solar page.
const spy = `(() => { window.__req = []; const f = window.fetch; window.fetch = (u, o) => { const s = String(u); if (/open-meteo|openweathermap/.test(s)) window.__req.push(s.replace(/appid=[^&]*/, 'appid=…').slice(0, 90)); return f(u, o) } })()`
export default async function (page) {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: spy })
  for (const path of ['/shadow', '/solar']) {
    await page.goto('http://localhost:4000' + path, { width: 1440, height: 900 })
    await page.eval(`localStorage.setItem('dpt:${path === '/shadow' ? 'shadow-weather-layer' : 'weather-layer'}', '"sky"'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 11, lat: 49, zoom: 5 })); true`)
    await page.goto('http://localhost:4000' + path, { width: 1440, height: 900 })
    await page.waitFor(`!!document.querySelector('[data-weather-source]')`, 30000)
    await page.wait(5000)
    page.log(path, 'requests', await page.eval(`window.__req`))
    page.log('note', await page.eval(`document.querySelector('[data-weather-now]')?.textContent.trim() ?? null`))
    await page.shot(`look${path.replace('/', '-')}-z5`)
  }
  page.log('errors', page.errors)
}
