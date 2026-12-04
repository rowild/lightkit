// Where is the ray at a few moments? Pauses the animations at set times.
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('.so-ray')`, 30000)
  await page.wait(1000)
  const y = await page.eval(`document.querySelector('.plate-live').getBoundingClientRect().top + scrollY - 40`)
  await page.eval(`scrollTo(0, ${y}); true`)
  for (const s of [3, 6, 9, 12, 15]) {
    page.log(s + 's', await page.eval(`(() => {
      for (const a of document.getAnimations()) { a.pause(); a.currentTime = ${s * 1000} }
      const r = document.querySelector('.so-ray'), cs = getComputedStyle(r)
      const b = r.getBoundingClientRect()
      return { t: cs.transform, o: cs.opacity, box: [b.x, b.y, b.width, b.height].map(Math.round) }
    })()`))
    await page.shot('ray-' + s + 's')
  }
}
