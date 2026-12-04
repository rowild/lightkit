// The "Subject height" label: one line, clear of the number field, at desktop and phone.
export default async function (page) {
  for (const [w, h] of [[1440, 900], [390, 844], [320, 700]]) {
    await page.goto('http://localhost:4000/shadow', { width: w, height: h })
    await page.waitFor(`[...document.querySelectorAll('span')].some(s => s.textContent.trim() === 'Subject height')`, 30000)
    await page.wait(800)
    page.log(w, await page.eval(`(() => {
      const l = [...document.querySelectorAll('span')].find(s => s.textContent.trim() === 'Subject height')
      const f = l.parentElement.querySelector('label')
      const a = l.getBoundingClientRect(), b = f.getBoundingClientRect()
      return { labelHeight: Math.round(a.height), gapToField: Math.round(b.left - a.right), name: (() => { const lab = f.querySelector('input').labels?.[0]; const c = lab.cloneNode(true); c.querySelectorAll('[aria-hidden=true]').forEach(e => e.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() })() }
    })()`))
  }
  page.log('errors', page.errors)
}
