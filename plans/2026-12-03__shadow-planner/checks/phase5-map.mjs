// Task 26: the weather map on the shadow map, without an OpenWeather key
// (no key in the test browser; the Clouds layer is Robert's step).
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900), DARK = !!process.env.DARK
const tag = `${W}x${H}-${DARK ? 'dark' : 'light'}`
const SPOT = { lat: 47.5622, lng: 13.6493 }
const chip = `document.querySelector('[data-weather-now]')`
const trigger = `document.querySelector('button[aria-label^="Weather overlay:"]')`
const pick = (page, name) => page.eval(`(() => { ${trigger}.click(); return new Promise(r => setTimeout(() => { const b = document.querySelector('[aria-label="Weather overlay"] button[aria-label=${JSON.stringify(name)}]'); if (b) b.click(); r(!!b) }, 300)) })()`)
const store = (page) => page.eval(`({ shadow: localStorage.getItem('dpt:shadow-weather-layer'), solar: localStorage.getItem('dpt:weather-layer') })`)

export default async function (page) {
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.eval(`localStorage.clear(); localStorage.setItem('dpt:theme', ${JSON.stringify(DARK ? '"dark"' : '"light"')}); localStorage.setItem('dpt:weather-layer', '"wind"'); localStorage.setItem('dpt:shadow-level', '"terrain"'); localStorage.setItem('dpt:lat','${SPOT.lat}'); localStorage.setItem('dpt:lng','${SPOT.lng}'); localStorage.setItem('dpt:map-view', JSON.stringify({lon: ${SPOT.lng}, lat: ${SPOT.lat}, zoom: 12})); true`)
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${trigger}`, 30000)
  await page.wait(3000)
  page.log('fresh: button', await page.eval(`${trigger}.getAttribute('aria-label')`), '| store', await store(page), '| chip', await page.eval(`!!${chip}`))
  await page.eval(`${trigger}.click(); true`); await page.wait(300)
  page.log('menu without key:', await page.eval(`[...document.querySelectorAll('[aria-label="Weather overlay"] button')].map(b => b.getAttribute('aria-label')).join(', ')`))
  await page.eval(`${trigger}.click(); true`); await page.wait(300)

  // Mountains: wait for the mask, then Wind on.
  await page.waitFor(`!!document.querySelector('[data-spot-state]')`, 120000).catch(() => page.log('mountains not ready'))
  await pick(page, 'Wind')
  await page.wait(3000)
  page.log('wind on: store', await store(page), '| live chip', await page.eval(`!!${chip}`))

  // Drag the needle: the chip comes.
  await page.eval(`document.querySelector('[role=slider]').focus(); true`)
  await page.key('PageUp'); await page.wait(1200)
  page.log('needle moved: chip', await page.eval(`${chip}?.textContent.trim() ?? null`))
  page.log('chip centring', await page.eval(`(() => {
    const c = ${chip}, m = document.querySelector('.ol-viewport').getBoundingClientRect(), r = c.getBoundingClientRect()
    const range = document.createRange(); range.selectNodeContents(c); const t = range.getBoundingClientRect()
    const panel = document.querySelector('#location-search')?.closest('.glass-panel')?.getBoundingClientRect()
    return { chipVsMap: +((r.left + r.width / 2) - (m.left + m.width / 2)).toFixed(2), textVsChipX: +((t.left + t.width / 2) - (r.left + r.width / 2)).toFixed(2), textVsChipY: +((t.top + t.height / 2) - (r.top + r.height / 2)).toFixed(2), chipTop: Math.round(r.top - m.top), gapUnderPanel: panel ? Math.round(r.top - panel.bottom) : null, pointerEvents: getComputedStyle(c.parentElement).pointerEvents }
  })()`))
  // The ink of the caps: baseline from a zero-size marker, cap height from canvas.
  page.log('chip ink centre', await page.eval(`(() => {
    const c = ${chip}.firstElementChild, r = ${chip}.getBoundingClientRect(), cs = getComputedStyle(c)
    const mark = document.createElement('span'); mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; c.appendChild(mark)
    const base = mark.getBoundingClientRect().top; mark.remove()
    const k = document.createElement('canvas').getContext('2d'); k.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily
    const text = c.textContent.trim().toUpperCase(); const m = k.measureText(text)
    const ls = parseFloat(cs.letterSpacing) || 0
    const range = document.createRange(); range.selectNodeContents(c); const t = range.getBoundingClientRect()
    const inkLeft = t.left + m.actualBoundingBoxLeft * -1, inkRight = t.right - ls
    return { dx: +(((inkLeft + inkRight) / 2) - (r.left + r.width / 2)).toFixed(2), dy: +((base - m.actualBoundingBoxAscent / 2) - (r.top + r.height / 2)).toFixed(2) }
  })()`))
  page.log('chip colours', await page.eval(`(() => { const c = ${chip}; return { fg: getComputedStyle(c.firstElementChild).color, bg: getComputedStyle(c).backgroundColor } })()`))
  await page.shot(`phase-5-map-${tag}-wind-chip`)
  await page.eval(`document.querySelector('button[aria-label=Attribution]').click(); true`); await page.wait(500)
  page.log('attribution:', await page.eval(`[...document.querySelectorAll('[role=dialog] li')].map(l => l.textContent.trim()).join(' | ')`))
  await page.key('Escape'); await page.wait(400)

  // Now: the chip goes.
  await page.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Now')?.click(); true`)
  await page.wait(800)
  page.log('after Now: chip', await page.eval(`!!${chip}`))

  // Reload: still Wind on /shadow.
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${trigger}`, 30000); await page.wait(2500)
  page.log('reload: button', await page.eval(`${trigger}.getAttribute('aria-label')`), '| store', await store(page))

  // /solar keeps its own; change it to Off; back to /shadow: still Wind.
  await page.goto('http://localhost:4000/solar', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${trigger}`, 30000); await page.wait(2500)
  page.log('solar: button', await page.eval(`${trigger}.getAttribute('aria-label')`))
  await pick(page, 'Off'); await page.wait(500)
  page.log('solar set Off: store', await store(page))
  await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark: DARK })
  await page.waitFor(`!!${trigger}`, 30000); await page.wait(2500)
  page.log('back on shadow: button', await page.eval(`${trigger}.getAttribute('aria-label')`), '| store', await store(page))
  page.log('errors', page.errors.filter(e => !e.includes('Reverse geocoding')))
}
