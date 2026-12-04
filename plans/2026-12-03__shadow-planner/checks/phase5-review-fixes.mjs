// Final review fixes: (1) an old forecast is asked for again, (6) no chip without
// a drawn weather layer, (4) keyboard focus stays in the Sky row.
const row = `document.querySelector('[data-sky]')`
const spy = `(() => { window.__meteo = 0; const f = window.fetch; window.fetch = (u, o) => { if (String(u).includes('api.open-meteo.com')) window.__meteo++; return f(u, o) }; return true })()`
const active = `(() => { const a = document.activeElement; return a === document.body ? 'body' : (a.getAttribute('aria-label') || a.textContent).trim().slice(0, 40) })()`
const noon = async (page) => { await page.eval(`document.querySelector('[role=slider]').focus(); true`); await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp'); await page.wait(600) }
const enter = async (page) => {
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
}
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.eval(`localStorage.clear(); localStorage.setItem('dpt:shadow-weather-layer', '"clouds_new"'); localStorage.setItem('dpt:lat','47.5622'); localStorage.setItem('dpt:lng','13.6493'); true`)
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!${row}`, 30000); await page.eval(spy); await page.wait(2000)
  await noon(page)
  page.log('(6) stored clouds, no key, needle off now: chip shown', await page.eval(`!!document.querySelector('[data-weather-now]')`), '(want false)')

  // (4) Keyboard: Show → focus on Hide; Hide → focus on Show.
  await page.eval(`[...${row}.querySelectorAll('button')].find(b => b.textContent.includes('Show the cloud forecast')).focus(); true`)
  await enter(page); await page.wait(400)
  page.log('(4) after Show: focus', await page.eval(active), '(want Hide the cloud forecast)')
  await page.waitFor(`!!document.querySelector('[data-sky-text]')`, 20000)
  await page.eval(`${row}.querySelector('.sky-hide').focus(); true`)
  await enter(page); await page.wait(400)
  page.log('(4) after Hide: focus', await page.eval(active), '(want Show the cloud forecast)')

  // (1) On again, then the clock jumps 2 h and the page comes back into view.
  await page.eval(`[...${row}.querySelectorAll('button')].find(b => b.textContent.includes('Show the cloud forecast')).click(); true`)
  await page.waitFor(`!!document.querySelector('[data-sky-text]')`, 20000)
  const n0 = await page.eval(`window.__meteo`)
  await page.eval(`(() => { const real = Date.now; const jump = 2 * 3600e3; Date.now = () => real() + jump; document.dispatchEvent(new Event('visibilitychange')); return true })()`)
  await page.wait(300)
  page.log('(1) 2 h later, row', await page.eval(`${row}.textContent.replace(/\\s+/g, ' ').trim()`))
  await page.wait(3000)
  page.log('(1) new requests', (await page.eval(`window.__meteo`)) - n0, '(want 1) row', await page.eval(`${row}.textContent.replace(/\\s+/g, ' ').trim()`))
  page.log('errors', page.errors)
}
