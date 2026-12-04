// Reduced motion shows everything at once; a tool page still fades its panels in.
const vis = `[...document.querySelectorAll('.intro-item, .animate-panel')].map(e => getComputedStyle(e).opacity).filter(o => o !== '1').length`
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 1440, height: 900, reduced: true })
  await page.wait(1500)
  page.log('reduced: parts not fully shown', await page.eval(vis), 'of', await page.eval(`document.querySelectorAll('.intro-item, .animate-panel').length`))
  await page.goto('http://localhost:4000/solar', { width: 1440, height: 900 })
  await page.wait(500)
  page.log('solar at 0.5 s: parts still fading', await page.eval(vis))
  await page.wait(3500)
  page.log('solar at 4 s: parts not fully shown', await page.eval(vis))
  await page.goto('http://localhost:4000/', { width: 390, height: 844 })
  await page.wait(4500)
  page.log('phone start page at 4.5 s: parts not fully shown', await page.eval(vis), 'tool transforms', await page.eval(`[...document.querySelectorAll('[data-intro=tool]')].map(e => getComputedStyle(e).transform)`))
  await page.shot('phone-after-intro')
  page.log('errors', page.errors)
}
