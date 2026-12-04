// Titles in line, "Open" in the same corner, its colour at rest and on hover.
const measure = `(() => {
  const L = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]) }
  return [...document.querySelectorAll('.plate-live')].map(p => {
    const r = p.getBoundingClientRect(), t = p.querySelector('.plate-title').getBoundingClientRect(), o = p.querySelector('.plate-state')
    const b = o.getBoundingClientRect(), cs = getComputedStyle(o)
    const m = cs.color.match(/[\\d.]+/g).map(Number), a = Number(cs.opacity)
    const shown = 'rgb(' + m.slice(0, 3).map(v => v * a + 5 * (1 - a)).join(',') + ')'
    return { titleTop: Math.round(t.top - r.top), openRight: Math.round(r.right - b.right), openBottom: Math.round(r.bottom - b.bottom), size: cs.fontSize, colour: cs.color, opacity: cs.opacity, contrastOnBlack: Math.round(((L(shown) + 0.05) / (L('rgb(5,8,12)') + 0.05)) * 100) / 100 }
  })
})()`
export default async function (page) {
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
    await page.goto('http://localhost:4000/', { width: w, height: h })
    await page.waitFor(`document.querySelectorAll('.plate-live').length === 3`, 30000)
    await page.wait(2500)
    page.log(`${w}x${h} rest`, await page.eval(measure))
  }
  await page.goto('http://localhost:4000/', { width: 1440, height: 900 })
  await page.waitFor(`document.querySelectorAll('.plate-live').length === 3`, 30000)
  await page.wait(2500)
  const y = await page.eval(`document.querySelector('.plate-live').getBoundingClientRect().top + scrollY - 40`)
  await page.eval(`scrollTo(0, ${y}); true`)
  const box = await page.eval(`(() => { const r = document.querySelectorAll('.plate-live')[1].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
  await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box[0], y: box[1] })
  await page.wait(600)
  page.log('ND hovered', (await page.eval(measure))[1])
  await page.shot('plates-hover-nd')
  page.log('errors', page.errors)
}
