// Phase 3 review fixes, in the browser: (1) no frame per second while live,
// (2) a new spot rebuilds the stage and asks again, (4) focus comes back to
// "3D view" after the dialog path, (5) the live region does not hold the clock.
const W = 1440, H = 900
const stage = `document.querySelector('[role=dialog][aria-label="3D view"]')`
const isReady = `!!${stage}?.querySelector('.opacity-100 canvas')`
const dialogOpen = (title) => `[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes(${JSON.stringify(title)}))`
const clickLoad = `(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Load'); b?.click(); return !!b })()`
// The page's own setLocation, found through Vue's component tree (dev build).
const setSpot = (lat, lng) => `(() => {
  const seen = new Set()
  const walk = (vnode) => {
    if (!vnode || typeof vnode !== 'object' || seen.has(vnode)) return null
    seen.add(vnode)
    const c = vnode.component
    if (c) {
      if (c.setupState && typeof c.setupState.setLocation === 'function' && 'stageOpen' in c.setupState) return c.setupState
      const r = walk(c.subTree); if (r) return r
    }
    if (Array.isArray(vnode.children)) for (const k of vnode.children) { const r = walk(k); if (r) return r }
    if (vnode.suspense) { const r = walk(vnode.suspense.activeBranch); if (r) return r }
    return null
  }
  const page = walk(document.querySelector('#__nuxt').__vue_app__._instance.subTree)
  if (!page) return 'page not found'
  page.setLocation(${lat}, ${lng})
  return 'moved'
})()`

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.eval(`localStorage.setItem('dpt:lat','47.5622'); localStorage.setItem('dpt:lng','13.6493'); localStorage.setItem('dpt:shadow-level','"flat"'); localStorage.removeItem('dpt:date'); true`)
  // The pictures not saved, so the 3D dialog comes; the heights stay saved.
  await page.eval(`caches.delete('shadow-imagery').then(() => true)`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H })
  await page.waitFor(`!!document.querySelector('[data-open-3d]')`, 30000)
  await page.wait(1000)
  page.log('live (no Now button)', await page.eval(`![...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Now')`))

  // 4. Through the dialog.
  await page.eval(`document.querySelector('[data-open-3d]').focus(); document.querySelector('[data-open-3d]').click(); true`)
  await page.waitFor(dialogOpen('Load the 3D view?'), 20000)
  await page.eval(clickLoad)
  await page.waitFor(isReady, 90000)
  await page.wait(1500)

  // 5. What the live region holds.
  page.log('live region text', await page.eval(`[...${stage}.querySelectorAll('[aria-live]')].map(e => e.textContent.replace(/\\s+/g, ' ').trim())`))

  // 1. Idle while live: draw calls in 3 s.
  await page.eval(`(() => { window.__draws = 0; for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) { if (P.__counted) continue; const o = P.drawElements; P.drawElements = function (...a) { window.__draws++; return o.apply(this, a) }; P.__counted = true } return true })()`)
  await page.wait(500)
  await page.eval(`window.__draws = 0; true`)
  await page.wait(3000)
  page.log('live: draw calls in 3 s idle', await page.eval(`window.__draws`))

  // 2. A new spot while the stage is open (as a late first location does).
  page.log('set spot', await page.eval(setSpot(46.0207, 7.7491)))
  for (let k = 0; k < 8 && !(await page.eval(`${dialogOpen('Load the mountains?')} || ${isReady}`)); k++) {
    await page.wait(2500)
    page.log('  t+' + (k + 1) * 2.5 + 's stage:', await page.eval(`${stage}?.querySelector('[aria-live=polite] p')?.textContent ?? null`), 'canvas:', await page.eval(`${stage}?.querySelector('canvas') ? 'yes' : 'no'`), 'line:', await page.eval(`${stage}?.querySelector('[data-stage-line]')?.textContent.replace(/\\s+/g, ' ').trim()`))
  }
  page.log('after new spot: heights dialog', await page.eval(dialogOpen('Load the mountains?')), 'stage ready', await page.eval(isReady))
  if (await page.eval(dialogOpen('Load the mountains?'))) {
    page.log('dialog', await page.eval(`[...document.querySelectorAll('[role=dialog]')].find(d => d.textContent.includes('Load the mountains?')).textContent.replace(/\\s+/g, ' ').trim()`))
    await page.eval(clickLoad)
    for (let k = 0; k < 12 && !(await page.eval(isReady)); k++) {
      await page.wait(5000)
      page.log('  t+' + (k + 1) * 5 + 's stage:', await page.eval(`${stage}?.querySelector('[aria-live=polite] p')?.textContent ?? null`), 'reading:', await page.eval(`[...document.querySelectorAll('main [aria-live=polite] p')].map(p => p.textContent.trim()).join(' | ')`))
    }
    await page.waitFor(isReady, 5000)
    page.log('rebuilt for the new spot: ready', await page.eval(isReady))
    await page.wait(2000)
    await page.shot('task17-review-new-spot')
  }

  // 4. Close: where is the focus?
  await page.key('Escape')
  await page.wait(800)
  page.log('focus after close', await page.eval(`(() => { const a = document.activeElement; return a === document.body ? 'body' : (a.hasAttribute('data-open-3d') ? '3D view button' : a.outerHTML.slice(0, 80)) })()`))

  // Back to Hallstatt for the next checks.
  await page.eval(setSpot(47.5622, 13.6493))
  await page.wait(500)
  page.log('errors', page.errors)
}
