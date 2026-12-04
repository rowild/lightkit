// Why does Tab past the end land one step past the menu button?
const trigger = `document.querySelector('button[aria-label="Menu"]')`
const panel = `document.querySelector('nav[aria-label="Main"]')`
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!${trigger}`, 30000)
  await page.wait(1000)
  await page.eval(`window.__f = []; document.addEventListener('focusin', e => __f.push((e.target.getAttribute('aria-label') || e.target.textContent).trim().slice(0,20)), true); document.addEventListener('keydown', e => __f.push('key ' + e.key + ' prevented ' + e.defaultPrevented), false); true`)
  await page.eval(`${trigger}.click(); true`); await page.wait(700)
  await page.key('Escape'); await page.wait(300)
  page.log('after Escape open', await page.eval(`!!${panel}`))
  await page.key('Enter'); await page.wait(700)
  page.log('after Enter open', await page.eval(`!!${panel}`))
  await page.key('End')
  await page.key('Tab'); await page.wait(400)
  page.log('sequence', await page.eval(`__f`))
  page.log('open', await page.eval(`!!${panel}`))
}
