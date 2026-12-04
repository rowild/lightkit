// The height chips on the Shadow page after the Drone chip went.
export default async function (page) {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    await page.goto('http://localhost:4000/shadow', { width: w, height: h })
    await page.waitFor(`[...document.querySelectorAll('button')].some(b => b.textContent.trim().startsWith('Tree'))`, 30000)
    await page.wait(1000)
    page.log(w, await page.eval(`(() => {
      const bs = [...document.querySelectorAll('button')].filter(b => /^(Ground|Person|Tree|Drone)/.test(b.textContent.trim()))
      return bs.map(b => { const r = b.getBoundingClientRect(); return [b.textContent.replace(/\\s+/g, ' ').trim(), Math.round(r.left), Math.round(r.width)] })
    })()`))
  }
  page.log('errors', page.errors)
}
