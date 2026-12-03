// Task 13, Step 3 (second source): first and last direct sun at Hallstatt on
// 21 December 2026 from the PVGIS horizon, with SunCalc and the same
// refraction rule as app/utils/shadow/refraction.ts (repeated here: a plain
// .mjs cannot import the app's TypeScript).
//   node plans/2026-12-03__shadow-planner/scripts/pvgis-first-sun.mjs
import { readFileSync } from 'node:fs'
import SunCalc from 'suncalc'
// With the argument "ours", the same is done with OUR horizon, read at the
// same 7.5° steps (measurements/task13-raw.json): it shows how much of a gap
// comes from the coarse steps alone.
const useOurs = process.argv[2] === 'ours'
const pv = JSON.parse(readFileSync('plans/2026-12-03__shadow-planner/measurements/pvgis-horizon-hallstatt.json', 'utf8')).outputs.horizon_profile
const ours = JSON.parse(readFileSync('plans/2026-12-03__shadow-planner/measurements/task13-raw.json', 'utf8')).horizon
const hor = (useOurs ? ours.map(r => ({ az: r.azimuthNorth, h: r.ours })) : pv.map(r => ({ az: (r.A + 180 + 360) % 360, h: r.H_hor })))
  .filter((r, i, a) => a.findIndex(x => x.az === r.az) === i).sort((a, b) => a.az - b.az)
const horizonAt = (az) => { // linear between the 7.5° steps, round north
  const step = 7.5, f = (((az % 360) + 360) % 360) / step, i0 = Math.floor(f) % 48, t = f - Math.floor(f)
  return hor[i0].h * (1 - t) + hor[(i0 + 1) % 48].h * t
}
const limb = (alt) => { if (alt < -2) return alt; const t = alt + 0.267; return t + 1.02 / Math.tan((t + 10.3 / (t + 5.11)) * Math.PI / 180) / 60 }
const [lat, lng] = [47.5622, 13.6493]
let first = null, last = null, minutes = 0
for (let t = Date.parse('2026-12-21T05:00:00+01:00'); t < Date.parse('2026-12-21T19:00:00+01:00'); t += 60_000) {
  const p = SunCalc.getPosition(new Date(t), lat, lng)
  const alt = p.altitude * 180 / Math.PI, az = (p.azimuth * 180 / Math.PI + 180) % 360
  if (limb(alt) > horizonAt(az)) { first ??= t; last = t + 60_000; minutes++ }
}
const f = t => t === null ? '—' : new Date(t).toLocaleTimeString('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit' })
console.log(JSON.stringify({ firstSun: f(first), lastSun: f(last), minutes }))
