// The Shadow plate on a phone, and at rest under reduced motion.
const scrollToShadow = `(() => { const p = [...document.querySelectorAll('.plate-live')][2]; scrollTo(0, p.getBoundingClientRect().top + scrollY - 20); return true })()`
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 390, height: 844 })
  await page.waitFor(`!!document.querySelector('.so-ray')`, 30000)
  await page.wait(2000)
  await page.eval(scrollToShadow)
  await page.wait(3000)
  await page.shot('phone-shadow-plate')
  await page.goto('http://localhost:4000/', { width: 1440, height: 900, reduced: true })
  await page.waitFor(`!!document.querySelector('.so-ray')`, 30000)
  await page.wait(2500)
  await page.eval(scrollToShadow)
  await page.wait(500)
  page.log('reduced: running animations', await page.eval(`document.getAnimations().filter(a => a.playState === 'running').length`))
  await page.shot('reduced-shadow-plate')
  page.log('errors', page.errors)
}
