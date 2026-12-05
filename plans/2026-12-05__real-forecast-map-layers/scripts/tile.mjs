// Ask the Open-Meteo library for one tile per variable and count the painted pixels.
const LIB = 'http://localhost:4000/_nuxt/@fs/Users/robertwildling/Desktop/_WWW/_PWA%20LIGHT-KIT/node_modules/@openmeteo/weather-map-layer/dist/index.mjs'
const FILE = 'https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/2026/12/05/0000Z/2026-12-05T0800.om'
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 800, height: 600 })
  const out = await page.eval(`(async () => {
    const lib = await import('${LIB}')
    const rule = {
      pattern: /^rain$/, provides: { directions: false, barbs: false }, scaleFactor: 'primary',
      getSourceVars: ({ variable, stored }) => !stored.has(variable) && stored.has('precipitation') && stored.has('snowfall_water_equivalent') ? ['precipitation', 'snowfall_water_equivalent'] : null,
      process: ([t, s]) => ({ values: Float32Array.from({ length: t.length }, (_, i) => Number.isNaN(t[i]) ? t[i] : Math.max(t[i] - (s[i] || 0), 0)), directions: undefined })
    }
    const settings = { ...lib.defaultOmProtocolSettings, fileReaderConfig: { ...lib.defaultOmProtocolSettings.fileReaderConfig, derivationRules: [rule, ...lib.defaultDerivationRules] } }
    lib.updateCurrentBounds([-30, 30, 40, 70])
    const res = {}
    for (const v of ['precipitation', 'rain', 'snowfall', 'showers', 'cloud_cover']) {
      try {
        const url = 'om://${FILE}?variable=' + v + (v === 'cloud_cover' ? '' : '&delta_time_hours=1')
        const tj = await lib.omProtocol({ url, type: 'json' }, new AbortController(), settings)
        const tpl = tj.data.tiles[0]
        const tileUrl = tpl.replace('{z}', '2').replace('{x}', '2').replace('{y}', '1')
        const t = await lib.omProtocol({ url: tileUrl, type: 'image' }, new AbortController(), settings)
        const bmp = t.data
        const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0)
        const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++
        res[v] = { tpl: tpl.slice(0, 60), w: bmp.width, painted: n }
      } catch (e) { res[v] = 'ERR ' + (e && e.message || e) }
    }
    return JSON.stringify(res)
  })()`)
  page.log(out)
  page.log('errors', page.errors)
}
