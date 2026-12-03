// Task 17, Step 3: phone sizes. Close and ⓘ reachable, the bar usable, the
// Close icon centred in its button (under 0.5 px). Runs after task17-stage.mjs.
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844)
const tag = `${W}x${H}`
const stage = `document.querySelector('[role=dialog][aria-label="3D view"]')`

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','47.5622'); localStorage.setItem('dpt:lng','13.6493'); localStorage.setItem('dpt:shadow-level','"flat"'); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[data-open-3d]')`, 30000)
  await page.wait(800)
  page.log('3D button on screen', await page.eval(`(() => { const r = document.querySelector('[data-open-3d]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth })()`))
  await page.eval(`document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(`!!${stage}?.querySelector('.opacity-100 canvas')`, 60000)
  await page.wait(1500)
  await page.shot(`task17-${tag}-stage`)
  page.log('buttons', await page.eval(`(() => [...${stage}.querySelectorAll('button')].filter(b => /About the 3D view|Close the 3D view/.test(b.getAttribute('aria-label'))).map(b => { const r = b.getBoundingClientRect(); const i = b.querySelector('svg').getBoundingClientRect(); return { label: b.getAttribute('aria-label'), onScreen: r.top >= 0 && r.right <= innerWidth, size: [r.width, r.height], dx: +((i.x + i.width / 2) - (r.x + r.width / 2)).toFixed(2), dy: +((i.y + i.height / 2) - (r.y + r.height / 2)).toFixed(2) } }))()`))
  const bar = await page.eval(`(() => { const r = ${stage}.querySelector('[role=slider]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, r.bottom <= innerHeight] })()`)
  page.log('bar box', bar)
  const before = await page.eval(`${stage}.querySelector('[role=slider]').getAttribute('aria-valuetext')`)
  await page.click(bar[0] + bar[2] * 0.62, bar[1] + bar[3] / 2)
  await page.wait(600)
  page.log('bar tap', before, '→', await page.eval(`${stage}.querySelector('[role=slider]').getAttribute('aria-valuetext')`), await page.eval(`${stage}.querySelector('[data-stage-line]').textContent.replace(/\\s+/g, ' ').trim()`))
  await page.eval(`${stage}.querySelector('[data-stage-close]').click(); true`)
  await page.wait(600)
  page.log('closed', await page.eval(`${stage} === null`))
  page.log('errors', page.errors)
}
