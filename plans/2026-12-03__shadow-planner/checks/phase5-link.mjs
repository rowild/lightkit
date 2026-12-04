// Does a real click on the Sky row's "Open-Meteo" link open a tab?
export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.eval(`localStorage.setItem('dpt:shadow-sky','true'); localStorage.setItem('dpt:lat','47.5622'); localStorage.setItem('dpt:lng','13.6493'); true`)
  await page.goto('http://localhost:4000/shadow', { width: 1440, height: 900 })
  await page.eval(`document.querySelector('[role=slider]') && true`)
  await page.waitFor(`!!document.querySelector('[data-sky] a')`, 30000).catch(() => {})
  // noon
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('Home'); for (let i = 0; i < 12; i++) await page.key('PageUp')
  await page.waitFor(`!!document.querySelector('[data-sky] a')`, 30000)
  const r = await page.eval(`(() => { const a = document.querySelector('[data-sky] a'); const b = a.getBoundingClientRect(); const top = document.elementFromPoint(b.left + b.width/2, b.top + b.height/2); return { href: a.href, target: a.target, x: b.left + b.width/2, y: b.top + b.height/2, w: b.width, h: b.height, hit: top === a || a.contains(top), topIs: top?.outerHTML.slice(0, 80) } })()`)
  page.log('link', r)
  const before = (await page.cdp('Target.getTargets', {})).targetInfos.filter(t => t.type === 'page').length
  await page.click(Math.round(r.x), Math.round(r.y))
  await page.wait(1500)
  const after = (await page.cdp('Target.getTargets', {})).targetInfos.filter(t => t.type === 'page').map(t => t.url)
  page.log('pages before', before, 'after', after)
}
