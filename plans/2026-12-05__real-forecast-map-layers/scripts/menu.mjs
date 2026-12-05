// The weather menu with a (fake) OpenWeather key: forecast entries, divider, now entries.
export default async function (page) {
  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.eval(`localStorage.setItem('OWM_API_KEY', 'fake-test-key'); localStorage.setItem('dpt:shadow-weather-layer', '"fc-rain"'); localStorage.setItem('dpt:theme', '${dark ? '"dark"' : '"light"'}'); localStorage.setItem('dpt:map-view', JSON.stringify({ lon: 5, lat: 52, zoom: 4 })); true`)
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.waitFor(`!!document.querySelector('[data-map-source]')`, 30000)
    await page.wait(4000)
    await page.eval(`document.querySelector('button[aria-label^="Weather overlay"]').click(); true`)
    await page.wait(600)
    page.log(W, await page.eval(`[...document.querySelectorAll('[role=radiogroup][aria-label="Weather overlay"] [role=radio]')].map(b => b.getAttribute('aria-label'))`),
      'divider', await page.eval(`!!document.querySelector('[role=radiogroup][aria-label="Weather overlay"] span[aria-hidden=true]')`),
      'menu right / map right', await page.eval(`[Math.round(document.querySelector('[role=radiogroup][aria-label="Weather overlay"]').getBoundingClientRect().right), Math.round(document.querySelector('.ol-viewport').getBoundingClientRect().right)]`))
    await page.shot(`menu-${W}`)
  }
  page.log('errors', page.errors)
}
