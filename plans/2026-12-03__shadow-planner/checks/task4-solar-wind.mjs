// Task 4: nothing changed for the solar page's weather.
const open = async (page) => {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(2500)
  await page.key('Escape')
  await page.wait(1000)
}
export default async function (page) {
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:weather-layer', 'null'); true`)
  await open(page)
  await page.eval(`document.querySelector('[aria-label^="Weather overlay:"]').click(); true`)
  await page.wait(400)
  await page.eval(`document.querySelector('[role=radio][aria-label="Wind"]').click(); true`)
  await page.wait(1500)
  page.log('stored after choosing Wind', await page.eval(`localStorage.getItem('dpt:weather-layer')`))
  await open(page)
  page.log('after reload, button label', await page.eval(`document.querySelector('[aria-label^="Weather overlay:"]').getAttribute('aria-label')`))
  await page.wait(3000)
  const box = await page.eval(`(() => { const r = document.querySelector('.ol-viewport').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  const x = box[0] + box[2] * 0.6, y = box[1] + box[3] * 0.5
  await page.eval(`(() => { const t = document.querySelector('.ol-viewport'); window.__shift = true; return true })()`)
  // Shift-click through CDP: modifiers 8 = Shift.
  await page.eval(`true`)
  const before = await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`)
  await page.shiftClick(x, y)
  await page.wait(1200)
  page.log('wind reading shown', await page.eval(`[...document.querySelectorAll('span.font-mono')].map(s => s.textContent).filter(t => t.includes('km/h'))`))
  page.log('spot unchanged by shift-click', JSON.stringify(before) === JSON.stringify(await page.eval(`[localStorage.getItem('dpt:lat'), localStorage.getItem('dpt:lng')]`)))
  await page.eval(`document.querySelector('[aria-label="Attribution"]').click(); true`)
  await page.wait(600)
  page.log('attribution', await page.eval(`[...document.querySelectorAll('li.t-body')].map(l => l.textContent.trim())`))
  await page.shot('task4-solar-wind')
}
