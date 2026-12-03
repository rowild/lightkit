// Is the OpenWeatherMap key field reachable from the Shadow Planner? Reads only; types nothing.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('[role=slider]')`, 30000)
  await page.wait(1000)
  const menu = await page.eval(`[...document.querySelectorAll('header button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim())`)
  page.log('header buttons', menu)
  await page.eval(`[...document.querySelectorAll('header button')].find(b => /menu/i.test(b.getAttribute('aria-label') || b.textContent)).click(); true`)
  await page.wait(500)
  page.log('menu items', await page.eval(`[...document.querySelectorAll('[role=menuitem], [role=menu] button')].map(b => b.textContent.trim())`))
  await page.eval(`[...document.querySelectorAll('button, [role=menuitem]')].find(b => b.textContent.trim() === 'Settings').click(); true`)
  await page.wait(800)
  page.log('drawer sections', await page.eval(`[...document.querySelectorAll('[role=dialog] button')].map(b => b.textContent.trim()).filter(Boolean).slice(0, 8)`))
  await page.eval(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent.includes('Weather API key'))?.click(); true`)
  await page.wait(500)
  page.log('key field', await page.eval(`(() => { const i = document.querySelector('[role=dialog] input[placeholder="Paste your API key here"]'); return i ? { visible: i.offsetParent !== null, type: i.type } : null })()`))
  await page.shot('settings-key-on-shadow')
  page.log('errors', page.errors)
}
