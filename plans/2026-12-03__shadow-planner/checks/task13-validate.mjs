// Task 13: summit heights, the horizon against PVGIS, and the speed.
import { readFileSync, writeFileSync } from 'node:fs'
const W = 1440, H = 900
const dir = 'plans/2026-12-03__shadow-planner/measurements'
const clickText = (page, text) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true })()`)
const at = async (page, lat, lng) => {
  await page.eval(`localStorage.setItem('dpt:lat','${lat}'); localStorage.setItem('dpt:lng','${lng}'); localStorage.setItem('dpt:shadow-level','"terrain"'); localStorage.setItem('dpt:shadow-height','0'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${lng}, lat: ${lat}, zoom: 13})); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!window.__shadowTerrain`, 30000)
  await page.waitFor(`(() => { const s = window.__shadowTerrain.status.value; return s === 'ask' || s === 'ready' })()`, 60000)
  if (await page.eval(`window.__shadowTerrain.status.value === 'ask'`)) await clickText(page, 'Load')
  await page.waitFor(`window.__shadowTerrain.status.value === 'ready' && !!window.__shadowTerrain.spotDay.value`, 90000)
}

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  const out = {}

  // 1. Summit heights.
  for (const [name, lat, lng, real] of [['Patscherkofel', 47.2086, 11.4606, 2246], ['Grossglockner', 47.0742, 12.6947, 3798]]) {
    await at(page, lat, lng)
    const h = await page.eval(`window.__shadowTerrain.engine.value.groundHeight(${lat}, ${lng})`)
    out[name] = { real, read: Math.round(h * 10) / 10, error: Math.round((h - real) * 10) / 10 }
    page.log(name, out[name])
  }

  // 2. Horizon at Hallstatt against PVGIS.
  await at(page, 47.5622, 13.6493)
  const pv = JSON.parse(readFileSync(`${dir}/pvgis-horizon-hallstatt.json`, 'utf8')).outputs.horizon_profile
  const ours = await page.eval(`(async () => {
    const p = await window.__shadowTerrain.engine.value.horizon({ lat: 47.5622, lng: 13.6493, height: 0 })
    const at = (az) => { const n = p.length, f = (((az % 360) + 360) % 360) / 360 * n, i0 = Math.floor(f) % n, t = f - Math.floor(f); return p[i0] * (1 - t) + p[(i0 + 1) % n] * t }
    return ${JSON.stringify(pv.map(r => r.A))}.map(a => Math.round(at(a + 180) * 10) / 10)
  })()`)
  out.horizon = pv.map((r, k) => ({ azimuthNorth: (r.A + 180) % 360, pvgis: r.H_hor, ours: ours[k], diff: Math.round((ours[k] - r.H_hor) * 10) / 10 }))
  out.firstSun = await page.eval(`(() => { const d = window.__shadowTerrain.spotDay.value; const f = t => t === null ? null : new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); return { firstSun: f(d.firstSun), lastSun: f(d.lastSun), sunMinutes: d.sunMinutes } })()`)
  page.log('Hallstatt horizon diff', out.horizon.map(r => r.diff).join(' '))

  // 3. Speed, CPU 4× slower.
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 4 })
  out.speed = await page.eval(`(async () => {
    const e = window.__shadowTerrain.engine.value
    const time = async (f) => { const t = performance.now(); await f(); return Math.round(performance.now() - t) }
    const r = { horizon: [], mask192: [], mask512: [] }
    for (let i = 0; i < 3; i++) {
      r.horizon.push(await time(() => e.horizon({ lat: 47.5622, lng: 13.6493, height: 2 })))
      r.mask192.push(await time(() => e.mask({ ring: 'near', sunAzimuth: 180, sunAltitude: 19, size: 192, height: 2 })))
      r.mask512.push(await time(() => e.mask({ ring: 'near', sunAzimuth: 180, sunAltitude: 19, size: 512, height: 2 })))
    }
    r.lowSun512 = await time(() => e.mask({ ring: 'near', sunAzimuth: 140, sunAltitude: 5, size: 512, height: 2 }))
    return r
  })()`)
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 1 })
  page.log('speed (ms, CPU 4×)', JSON.stringify(out.speed))
  writeFileSync(`${dir}/task13-raw.json`, JSON.stringify(out, null, 2))
  page.log('errors', page.errors)
}
