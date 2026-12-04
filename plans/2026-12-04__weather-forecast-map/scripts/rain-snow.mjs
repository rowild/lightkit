import { fakeOpenMeteo } from './fake-sky.mjs'
export default async function (page) {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: fakeOpenMeteo })
  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.eval(`localStorage.setItem('dpt:shadow-weather-layer', '"sky"'); localStorage.setItem('dpt:theme', ${JSON.stringify(dark ? '"dark"' : '"light"')}); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 13.6, lat: 47.6, zoom: 9 })); true`)
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.waitFor(`!!document.querySelector('[data-weather-source]')`, 30000)
    await page.wait(3000)
    page.log(W, 'requests', (await page.eval(`window.__req`)).length)
    await page.shot(`rain-snow-${W}-${dark ? 'dark' : 'light'}`)
  }
  page.log('errors', page.errors)
}
