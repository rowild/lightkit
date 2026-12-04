// The three tool plates on the start page, at rest and a few seconds on.
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 1440, height: 900 })
  await page.waitFor(`document.querySelectorAll('.plate-live').length === 3`, 30000)
  await page.wait(2500)
  const y = await page.eval(`document.querySelector('.plate-live').getBoundingClientRect().top + scrollY - 40`)
  await page.eval(`scrollTo(0, ${y}); true`)
  const shots = (process.env.SHOTS ?? '0,6000').split(',').map(Number)
  let t = 0
  for (const at of shots) { await page.wait(at - t); t = at; await page.shot(`cards-${process.env.TAG ?? 'now'}-${at}ms`) }
  page.log('errors', page.errors)
}
