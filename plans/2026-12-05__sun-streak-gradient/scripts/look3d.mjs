// The sun line in the 3D view: open it, confirm the download, wait, look.
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.waitFor(`!!document.querySelector('.ol-viewport')`, 30000)
  await page.wait(2000)
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === '3D view' || b.textContent.trim() === '3D VIEW').click(); true`)
  await page.wait(1500)
  page.log('dialog buttons', await page.eval(`[...document.querySelectorAll('[role=dialog] button, dialog button')].map(b => b.textContent.trim())`))
  await page.eval(`(() => { const b = [...document.querySelectorAll('[role=dialog] button, dialog button')].find(b => /load|show|open|yes|download/i.test(b.textContent)); b?.click(); return !!b })()`)
  await page.wait(25000)
  await page.shot('streak-3d')
  page.log('errors', page.errors)
}
