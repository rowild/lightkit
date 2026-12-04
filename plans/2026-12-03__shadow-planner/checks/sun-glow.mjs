// The 3D view's sun after the glow texture: morning, noon, low sun.
const W = 1440, H = 900
const SPOT = { lat: 47.5622, lng: 13.6493 }
const stage = `document.querySelector('[role=dialog][aria-label="3D view"]')`
const clickText = (page, text) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:shadow-level','"flat"'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 13})); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[data-open-3d]')`, 30000)
  await page.wait(800)
  await page.eval(`(() => { const i = document.querySelector('input[type=date]'); i.value = '2026-06-21'; i.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
  await page.wait(400)
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.wait(1500)
  await clickText(page, 'Load')
  await page.waitFor(`!!${stage}?.querySelector('.opacity-100 canvas')`, 120000)
  await page.wait(2000)
  await page.eval(`${stage}.querySelector('[role=slider]').focus(); true`)
  await page.key('Home')
  for (let i = 0; i < 4; i++) await page.key('PageUp')
  for (let i = 0; i < 25; i++) await page.cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 720, y: 400, deltaX: 0, deltaY: 400 })
  await page.wait(1000)
  // Lower the camera to the horizon, then turn round in steps to find the sun.
  await page.drag(720, 650, 720, 100)
  await page.wait(800)
  for (let k = 0; k < 3; k++) {
    await page.shot(`sun-glow-dawn${k}`)
    await page.drag(600, 400, 700, 400)
    await page.wait(800)
  }
  page.log('errors', page.errors)
}
