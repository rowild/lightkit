// The shadow arrow, close up: Tree 15 at 15:00, zoom 18, light theme.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:lat','47.27'); localStorage.setItem('dpt:lng','11.39'); localStorage.setItem('dpt:shadow-height','15'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: 11.39, lat: 47.27, zoom: 18})); true`)
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(1500)
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('Home')
  for (let i = 0; i < 15; i++) await page.key('PageUp')
  await page.wait(1500)
  page.log(await page.eval(`document.querySelector('[role=slider]').getAttribute('aria-valuetext')`), await page.eval(`[...document.querySelectorAll('[aria-live=polite] p')].map(p => p.textContent.replace(/\\s+/g, ' ').trim())`))
  await page.shot('task6-arrow-zoom18')
}
