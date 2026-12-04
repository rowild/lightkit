// The start page entrance, recorded every animation frame for 3.5 s, plus
// screenshots on the way. Also: the footer version, and reduced motion.
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900)
export default async function (page) {
  await page.goto('about:blank', { width: W, height: H })
  // Record from the first frame the page paints.
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__rec = []
    const t0 = performance.now()
    const tick = () => {
      const pick = (sel) => [...document.querySelectorAll(sel)].map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Number(cs.opacity).toFixed(2)] })
      window.__rec.push({ t: Math.round(performance.now() - t0), tools: pick('[data-intro="tool"]'), planned: pick('[data-intro="planned"]'), lead: pick('[data-intro="lead"]'), chars: document.querySelectorAll('.start-title div, .start-title span').length })
      if (performance.now() - t0 < 4500) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  ` })
  await page.goto('http://localhost:4000/', { width: W, height: H })
  for (const ms of [500, 800, 1100, 1500, 1900, 2400]) { await page.wait(ms === 500 ? 500 : ms - prev); prev = ms; await page.shot(`intro-${W}-${ms}ms`) }
  await page.wait(2200)
  const rec = await page.eval('window.__rec')
  const at = (ms) => rec.find(r => r.t >= ms) ?? rec.at(-1)
  for (const ms of [300, 600, 800, 1000, 1200, 1500, 1800, 2200, 2800, 4000]) {
    const r = at(ms)
    page.log(ms + 'ms', 'tools', JSON.stringify(r.tools), '| planned', JSON.stringify(r.planned.map(p => [p[1], p[3]])), '| lead', JSON.stringify(r.lead))
  }
  page.log('footer', await page.eval(`document.querySelector('footer').textContent.replace(/\\s+/g, ' ').trim()`))
  page.log('errors', page.errors)
}
let prev = 0
