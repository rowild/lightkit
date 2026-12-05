// The sun streak on /shadow: light and dark, desktop and phone. Map overlay off.
export default async function (page) {
  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.eval(`localStorage.setItem('dpt:shadow-weather-layer', 'null'); localStorage.setItem('dpt:theme', ${JSON.stringify(dark ? '"dark"' : '"light"')}); true`)
    await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
    await page.waitFor(`!!document.querySelector('.ol-viewport')`, 30000)
    await page.wait(4000)
    // Read back the sun line's pixels: alpha along the line (sun end → spot).
    page.log(W, dark ? 'dark' : 'light', 'dpr', await page.eval('devicePixelRatio'))
    await page.shot(`streak-${W}-${dark ? 'dark' : 'light'}`)
  }
  page.log('errors', page.errors)
}
