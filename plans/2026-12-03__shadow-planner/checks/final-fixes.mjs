// Final review fix pass: "Now" on another date, a new spot keeps the time,
// a stored "terrain" does not light up Mountains, no console errors.
const W = 1440, H = 900
const slider = (page) => page.eval(`(() => { const s = document.querySelector('[role=slider]'); return { now: +s.getAttribute('aria-valuenow'), text: s.getAttribute('aria-valuetext'), min: +s.getAttribute('aria-valuemin'), max: +s.getAttribute('aria-valuemax') } })()`)
const nowShown = (page) => page.eval(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Now')`)
const dateValue = (page) => page.eval(`document.querySelector('input[type=date]').value`)
const open = async (page) => {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[role=slider]') && !!document.querySelector('.ol-viewport canvas')`, 30000)
  await page.wait(1500)
}

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','47.27'); localStorage.setItem('dpt:lng','11.39'); localStorage.setItem('dpt:shadow-level', '"terrain"'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: 11.39, lat: 47.27, zoom: 15})); true`)
  await open(page)

  // 1. Stored "terrain": Flat is checked, not the disabled Mountains.
  page.log('level checked', await page.eval(`[...document.querySelectorAll('[role=radio][aria-checked=true]')].map(b => b.textContent.trim())`))

  // 2. Live: the instant is the clock, and the span holds it.
  const s0 = await slider(page)
  page.log('live start', s0.text, 'clock diff (s)', Math.round((s0.now - Date.now()) / 1000), 'in span', s0.min <= s0.now && s0.now <= s0.max, 'Now shown', await nowShown(page))

  // 3. Pick another date, then "Now": back to today and live.
  const today = await dateValue(page)
  await page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = '2026-06-21'; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
  await page.wait(500)
  page.log('other date', await dateValue(page), (await slider(page)).text, 'Now shown', await nowShown(page))
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Now').click(); true`)
  await page.wait(500)
  const s1 = await slider(page)
  page.log('after Now', await dateValue(page), 'is today', (await dateValue(page)) === today, s1.text, 'clock diff (s)', Math.round((s1.now - Date.now()) / 1000), 'Now shown', await nowShown(page))

  // 4. Choose a time, then pick a new spot: the time stays.
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('Home')
  for (let i = 0; i < 8; i++) await page.key('PageUp')
  await page.wait(300)
  const s2 = await slider(page)
  const map = await page.eval(`(() => { const r = document.querySelector('.ol-viewport').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`)
  await page.click(map[0] + map[2] * 0.3, map[1] + map[3] * 0.35)
  await page.wait(1000)
  const s3 = await slider(page)
  page.log('chosen', s2.text, 'after new spot', s3.text, 'kept', s2.now === s3.now, 'Now shown', await nowShown(page))
  page.log('reading', await page.eval(`[...document.querySelectorAll('[aria-live=polite] p')].map(p => p.textContent.replace(/\\s+/g, ' ').trim())`))
  await page.shot('final-fixes-1440-light')

  page.log('errors', page.errors)
}
