// The dropdown menu: place, look, fan, keyboard, contrast, at a desktop and a
// phone size, light and dark.
const trigger = `document.querySelector('button[aria-label="Menu"]')`
const panel = `document.querySelector('nav[aria-label="Main"]')`
const active = `(() => { const a = document.activeElement; if (!a) return null; if (a === document.body) return 'body'; return (a.getAttribute('aria-label') || a.textContent).trim().slice(0, 30) })()`

const lum = `(c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]) }`
// Any CSS colour drawn over a base (0 = black, 255 = white), read back as rgb().
const flat = `(c, base) => { const k = document.createElement('canvas'); k.width = k.height = 1; const x = k.getContext('2d'); x.fillStyle = 'rgb(' + base + ',' + base + ',' + base + ')'; x.fillRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')' }`

const measure = `(() => {
  const b = ${trigger}.getBoundingClientRect()
  const icon = ${trigger}.querySelector('.menu-trigger-icon svg:last-child').getBoundingClientRect()
  const bars = ${trigger}.querySelector('.menu-trigger-icon svg:first-child').getBoundingClientRect()
  const p = ${panel}.getBoundingClientRect()
  const r = (v) => Math.round(v * 100) / 100
  return {
    panel: [r(p.left), r(p.top), r(p.width), r(p.height)],
    viewport: [innerWidth, innerHeight],
    rightEdgeVsIcon: r(p.right - icon.right),
    gapBelowIcon: r(p.top - icon.bottom),
    crossCentreOffset: [r(icon.left + icon.width / 2 - (b.left + b.width / 2)), r(icon.top + icon.height / 2 - (b.top + b.height / 2))],
    barsCentreOffset: [r(bars.left + bars.width / 2 - (b.left + b.width / 2)), r(bars.top + bars.height / 2 - (b.top + b.height / 2))],
  }
})()`

// The panel's own colour, mixed over black (worst case for dark ink) and over
// white (worst case for light ink), against every text colour in it.
const contrast = `(() => {
  const L = ${lum}, F = ${flat}
  const bg = getComputedStyle(${panel}).backgroundColor
  const worst = (fg) => Math.min(...[0, 255].map(b => { const l1 = L(F(fg, 0)), l2 = L(F(bg, b)); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }))
  const out = {}
  for (const el of ${panel}.querySelectorAll('p, span')) {
    const t = el.textContent.trim(); if (!t) continue
    out[t] = Math.round(worst(getComputedStyle(el).color) * 100) / 100
  }
  const icons = [...${panel}.querySelectorAll('svg')].map(s => Math.round(worst(getComputedStyle(s).color) * 100) / 100)
  return { bg: [F(bg, 0), F(bg, 255)], min: Math.min(...Object.values(out)), iconsMin: Math.min(...icons), out }
})()`

// Enter as a real keyboard sends it, with its text, so a button activates.
const enter = async (page) => {
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
}

async function round (page, W, H, dark) {
  const tag = `${W}x${H}-${dark ? 'dark' : 'light'}`
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
  await page.eval(`localStorage.setItem('dpt:theme', ${JSON.stringify(dark ? '"dark"' : '"light"')}); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
  await page.waitFor(`!!${trigger}`, 30000)
  await page.wait(1500)
  page.log(`--- ${tag}  theme attr:`, await page.eval(`document.documentElement.dataset.theme ?? null`))

  // Open by click, catch the fan mid-way, then at rest.
  await page.eval(`${trigger}.click(); true`)
  await page.wait(110)
  await page.shot(`menu-${tag}-fan-110ms`)
  await page.wait(800)
  await page.shot(`menu-${tag}-open`)
  page.log('aria-expanded', await page.eval(`${trigger}.getAttribute('aria-expanded')`), 'controls ok', await page.eval(`${trigger}.getAttribute('aria-controls') === ${panel}.id`))
  page.log('focus on open', await page.eval(active), '| aria-current', await page.eval(`${panel}.querySelector('[aria-current=page]')?.textContent.trim()`))
  page.log('geometry', await page.eval(measure))
  page.log('contrast', await page.eval(contrast))
  page.log('enter class gone', await page.eval(`!${panel}.className.includes('enter')`))

  // Keyboard.
  await page.key('ArrowDown'); page.log('ArrowDown →', await page.eval(active))
  await page.key('End'); page.log('End →', await page.eval(active))
  await page.key('ArrowDown'); page.log('ArrowDown wraps →', await page.eval(active))
  await page.key('Escape'); await page.wait(300)
  page.log('Escape: open', await page.eval(`!!${panel}`), 'focus', await page.eval(active))

  // Tab past the end closes.
  await enter(page); await page.wait(700)
  await page.key('End'); await page.key('Tab'); await page.wait(300)
  page.log('Tab past end: open', await page.eval(`!!${panel}`), 'focus', await page.eval(active))

  // Shift+Tab before the first closes.
  await enter(page); await page.wait(700)
  await page.key('Home')
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 })
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 })
  await page.wait(300)
  page.log('Shift+Tab before first: open', await page.eval(`!!${panel}`), 'focus', await page.eval(active))

  // A click outside closes.
  await page.eval(`${trigger}.click(); true`); await page.wait(700)
  await page.click(20, H - 60); await page.wait(300)
  page.log('click outside: open', await page.eval(`!!${panel}`))

  // ⓘ: the dialog over the open menu, focus back on the ⓘ after.
  await page.eval(`${trigger}.click(); true`); await page.wait(700)
  await page.eval(`${panel}.querySelector('button[aria-label="About Shadow Planner"]').focus(); ${panel}.querySelector('button[aria-label="About Shadow Planner"]').click(); true`)
  await page.wait(500)
  page.log('info dialog open', await page.eval(`[...document.querySelectorAll('[role=dialog]')].some(d => d.textContent.includes('See where the shadows fall'))`), 'menu still open', await page.eval(`!!${panel}`))
  await page.shot(`menu-${tag}-info`)
  await page.key('Escape'); await page.wait(400)
  page.log('after info Escape: menu open', await page.eval(`!!${panel}`), 'focus', await page.eval(active))

  // A "More" row fires its dialog and closes the menu.
  await page.eval(`[...${panel}.querySelectorAll('button')].find(b => b.textContent.trim() === 'Settings').click(); true`)
  await page.wait(500)
  page.log('Settings: menu open', await page.eval(`!!${panel}`), 'a dialog open', await page.eval(`document.querySelectorAll('[role=dialog]').length > 0 || !!document.querySelector('.z-\\\\[5000\\\\]')`))
  await page.key('Escape'); await page.wait(400)
}

export default async function (page) {
  if (!process.env.ONLY_REDUCED) {
    await round(page, 1440, 900, false)
    await round(page, 390, 844, true)
    await round(page, 390, 844, false)
  }

  // Reduced motion: no fan, the panel is there at once.
  await page.goto('http://localhost:4000/nd', { width: 1440, height: 900 })
  await page.waitFor(`!!${trigger}`, 30000)
  await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.wait(1000)
  page.log('reduce is on', await page.eval(`matchMedia('(prefers-reduced-motion: reduce)').matches`))
  await page.eval(`${trigger}.click(); true`)
  await page.wait(60)
  page.log('reduced motion after 60ms: enter class gone', await page.eval(`!${panel}.className.includes('enter-active')`), 'panel opacity', await page.eval(`getComputedStyle(${panel}.querySelector('li')).opacity`))
  await page.shot('menu-reduced-motion')

  // A link navigates and the menu closes.
  await page.eval(`[...${panel}.querySelectorAll('a')].find(a => a.textContent.trim() === 'Solar Planner').click(); true`)
  await page.wait(1200)
  page.log('link: path', await page.eval(`location.pathname`), 'menu open', await page.eval(`!!${panel}`))
  page.log('errors', page.errors)
}
