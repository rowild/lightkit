// Full-size crops of the tool row's lower edge while the planned plates fall.
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 1440, height: 900 })
  let prev = 0
  for (const ms of [1300, 1500, 1700, 1900]) {
    await page.wait(ms - prev); prev = ms
    const shot = await page.cdp('Page.captureScreenshot', { format: 'png', clip: { x: 500, y: 560, width: 900, height: 340, scale: 1 } })
    const fs = await import('node:fs')
    fs.writeFileSync(new URL(`../screenshots/overlap-${ms}.png`, import.meta.url), Buffer.from(shot.data, 'base64'))
    page.log('shot', ms, 'planned tops', await page.eval(`[...document.querySelectorAll('[data-intro="planned"]')].map(e => Math.round(e.getBoundingClientRect().top))`), 'element at (1100,700):', await page.eval(`(() => { const e = document.elementFromPoint(1100, 700); return e ? (e.closest('[data-intro]')?.dataset.intro ?? e.tagName) : null })()`))
  }
}
