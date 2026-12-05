// The source group next to the zoom buttons (under the search box on a phone), its toggle, and the note.
const measure = `(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? b : null }
  const zoomIn = r('button[aria-label="Zoom in"]'), group = r('[data-map-sources]'), toggle = r('[data-map-sources-toggle]')
  const panel = r('#map-sources-panel'), note = r('[data-weather-now]'), map = r('.ol-viewport'), search = r('input[type=search], input[placeholder]')
  const icon = document.querySelector('[data-map-sources-toggle] svg')?.getBoundingClientRect()
  const round = (n) => Math.round(n * 100) / 100
  return {
    toggleTopVsPlus: toggle && zoomIn ? round(toggle.top - zoomIn.top) : null,
    gapToZoom: toggle && zoomIn ? round(toggle.left - zoomIn.right) : null,
    iconCentre: icon && toggle ? [round(icon.left + icon.width / 2 - toggle.left - toggle.width / 2), round(icon.top + icon.height / 2 - toggle.top - toggle.height / 2)] : null,
    panelShown: !!panel,
    groupFits: group && map ? group.right <= map.right + 0.5 && group.bottom <= map.bottom : null,
    noteBelowGroup: note && group ? round(note.top - group.bottom) : null,
    noteTopVsMap: note && map ? round(note.top - map.top) : null,
    groupBox: group ? [round(group.left - map.left), round(group.top - map.top), round(group.width), round(group.height)] : null
  }
})()`
const clickToggle = `document.querySelector('[data-map-sources-toggle]').click(); true`
export default async function (page) {
  for (const [W, H, dark] of [[1440, 900, false], [390, 844, true]]) {
    for (const layer of ['fc-rain', 'wind']) {
      const tag = `${W}-${dark ? 'dark' : 'light'}-${layer}`
      await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
      await page.eval(`localStorage.clear(); localStorage.setItem('dpt:shadow-weather-layer', ${JSON.stringify(JSON.stringify(layer))}); localStorage.setItem('dpt:theme', ${JSON.stringify(dark ? '"dark"' : '"light"')}); true`)
      await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
      await page.waitFor(`!!document.querySelector('[data-map-sources]')`, 30000)
      await page.wait(3000)
      page.log(tag, 'open', JSON.stringify(await page.eval(measure)))
      await page.shot(`${tag}-open`)
      await page.eval(clickToggle); await page.wait(400)
      page.log(tag, 'folded', JSON.stringify(await page.eval(measure)), 'stored', await page.eval(`localStorage.getItem('dpt:map-sources-open')`))
      await page.shot(`${tag}-folded`)
      await page.goto('http://localhost:4000/shadow', { width: W, height: H, dark })
      await page.waitFor(`!!document.querySelector('[data-map-sources]')`, 30000)
      await page.wait(1500)
      page.log(tag, 'after reload', JSON.stringify(await page.eval(measure)))
      await page.eval(clickToggle); await page.wait(400)
    }
  }
  page.log('errors', page.errors)
}
