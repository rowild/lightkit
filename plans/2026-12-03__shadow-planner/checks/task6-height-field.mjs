// The height field: the number and the "m" share one baseline.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('input[type=number]')`, 30000)
  await page.wait(800)
  page.log('baseline gap px', await page.eval(`(() => {
    const input = document.querySelector('input[type=number]'); const m = input.nextElementSibling
    const probe = (el) => { const s = document.createElement('span'); s.textContent = 'x'; s.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.appendChild(s); const y = s.getBoundingClientRect().top; s.remove(); return y }
    const ir = input.getBoundingClientRect(); const cs = getComputedStyle(input)
    const mr = m.getBoundingClientRect()
    return { inputCentre: +(ir.top + ir.height / 2).toFixed(2), mCentre: +(mr.top + mr.height / 2).toFixed(2), sameFont: cs.fontSize === getComputedStyle(m).fontSize, mBaseline: +probe(m).toFixed(2) }
  })()`))
  await page.shot('task6-height-field')
}
