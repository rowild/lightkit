// The blind, frame by frame: is the panel ever hidden again once it started
// to show? Records every animation frame inside the page for 1.1 s.
const trigger = `document.querySelector('button[aria-label="Menu"]')`
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!${trigger}`, 30000)
  await page.wait(1500)
  await page.eval(`(() => {
    window.__frames = []
    const t0 = performance.now()
    const tick = () => {
      const p = document.querySelector('nav[aria-label="Main"]')
      if (p) {
        const r = p.getBoundingClientRect()
        const cs = getComputedStyle(p)
        const m = cs.clipPath.match(/inset\\(([^)]*)\\)/)
        const parts = m ? m[1].split(' round')[0].trim().split(/\\s+/) : ['0px', '0px', '0px', '0px']
        const bottom = parts.length >= 3 ? parts[2] : parts[0]
        const shownPx = bottom.endsWith('%') ? r.height * (1 - parseFloat(bottom) / 100) : r.height - parseFloat(bottom)
        const blades = [...p.querySelectorAll('li')]
        window.__frames.push({ t: Math.round(performance.now() - t0), shown: Math.round(shownPx), of: Math.round(r.height), opacity: cs.opacity, cls: p.className.includes('enter-active'), lastSlat: getComputedStyle(blades[blades.length - 1]).transform.slice(0, 40) })
      } else window.__frames.push({ t: Math.round(performance.now() - t0), shown: null })
      if (performance.now() - t0 < 1100) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    ${trigger}.click()
    return true
  })()`)
  for (const ms of [90, 180, 300, 420, 560]) { /* screenshots on the way */ }
  await page.wait(150); await page.shot('blind-150ms')
  await page.wait(150); await page.shot('blind-300ms')
  await page.wait(1000)
  const f = await page.eval(`window.__frames`)
  // Every ~60ms, plus any frame where less is shown than before (except tiny hitches).
  let max = 0, drops = []
  for (const x of f) {
    if (x.shown == null) continue
    if (x.shown < max - 0.12 * x.of) drops.push(x)
    max = Math.max(max, x.shown)
  }
  page.log('frames', f.length, 'first shown at', f.find(x => x.shown > 0)?.t, 'ms; fully open at', f.find(x => x.shown >= x.of)?.t, 'ms')
  page.log('timeline', f.filter((_, i) => i % 3 === 0).map(x => `${x.t}:${x.shown}/${x.of}`).join(' '))
  page.log('big drops (panel hidden again):', drops.length ? drops : 'none')
  page.log('after the end: shown', f.at(-1).shown, 'of', f.at(-1).of, 'opacity', f.at(-1).opacity, 'class still on', f.at(-1).cls)
  page.log('panel shown every frame from 700ms on', f.filter(x => x.t >= 700).every(x => x.shown === x.of && x.opacity === '1'))
  page.log('errors', page.errors)
}
