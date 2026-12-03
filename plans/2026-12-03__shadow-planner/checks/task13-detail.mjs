// Task 13: the odd values. Peak search round the Grossglockner, our ground
// height at Hallstatt, and the speed of smaller masks.
const W = 1440, H = 900
const clickText = (page, text) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
const at = async (page, lat, lng) => {
  await page.eval(`localStorage.setItem('dpt:lat','${lat}'); localStorage.setItem('dpt:lng','${lng}'); localStorage.setItem('dpt:shadow-level','"terrain"'); localStorage.setItem('dpt:shadow-height','0'); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!window.__shadowTerrain`, 30000)
  await page.waitFor(`(() => { const s = window.__shadowTerrain.status.value; return s === 'ask' || s === 'ready' })()`, 60000)
  if (await page.eval(`window.__shadowTerrain.status.value === 'ask'`)) await clickText(page, 'Load')
  await page.waitFor(`window.__shadowTerrain.status.value === 'ready' && !!window.__shadowTerrain.spotDay.value`, 90000)
}
const peak = (page, lat, lng) => page.eval(`(async () => {
  const e = window.__shadowTerrain.engine.value
  let best = { h: -1e9 }
  for (let dy = -150; dy <= 150; dy += 5) for (let dx = -150; dx <= 150; dx += 5) {
    const la = ${lat} + dy / 111320, ln = ${lng} + dx / (111320 * Math.cos(${lat} * Math.PI / 180))
    const h = await e.groundHeight(la, ln)
    if (h > best.h) best = { h: Math.round(h * 10) / 10, lat: +la.toFixed(5), lng: +ln.toFixed(5), dx, dy }
  }
  return best
})()`)
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await at(page, 47.0742, 12.6947)
  page.log('Grossglockner peak within 150 m', await peak(page, 47.0742, 12.6947))
  await at(page, 47.2086, 11.4606)
  page.log('Patscherkofel peak within 150 m', await peak(page, 47.2086, 11.4606))
  await at(page, 47.5622, 13.6493)
  page.log('Hallstatt ground here', await page.eval(`window.__shadowTerrain.engine.value.groundHeight(47.5622, 13.6493)`))
  page.log('speed (ms, full speed)', await page.eval(`(async () => {
    const e = window.__shadowTerrain.engine.value
    const time = async (f) => { const t = performance.now(); await f(); return Math.round(performance.now() - t) }
    const r = {}
    for (const size of [128, 192, 256, 384, 512]) { const a = []; for (let i = 0; i < 3; i++) a.push(await time(() => e.mask({ ring: 'near', sunAzimuth: 180, sunAltitude: 19, size, height: 2 }))); r['mask' + size] = a }
    return JSON.stringify(r)
  })()`))
}
