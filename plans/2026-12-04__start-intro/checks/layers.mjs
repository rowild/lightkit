export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 1440, height: 900 })
  await page.wait(4000)
  page.log(await page.eval(`(() => {
    const s = [...document.querySelectorAll('main > section')]
    return s.map(e => { const cs = getComputedStyle(e); return [e.getAttribute('aria-label') || e.getAttribute('aria-labelledby'), cs.position, cs.zIndex, cs.transform, cs.isolation] })
  })()`))
  page.log('main', await page.eval(`(() => { const cs = getComputedStyle(document.querySelector('main')); return [cs.position, cs.zIndex, cs.transform] })()`))
}
