// Rain in the west, snow in the east, cloud everywhere at different strengths:
// a made-up Open-Meteo answer, so the rain and snow drawing can be checked on
// any day. The real request is not sent.
export const fakeOpenMeteo = `(() => {
  const f = window.fetch
  window.__req = []
  performance.setResourceTimingBufferSize(20000)
  window.fetch = (u, o) => {
    const s = String(u)
    if (/open-meteo|openweathermap/.test(s)) window.__req.push(s.replace(/appid=[^&]*/, 'appid=…').slice(0, 90))
    if (!/api.open-meteo.com\\/v1\\/forecast\\?latitude=[^&]*,/.test(s)) return f(u, o)
    const q = new URL(s).searchParams
    const lats = q.get('latitude').split(',').map(Number)
    const lons = q.get('longitude').split(',').map(Number)
    const start = Date.parse(q.get('start_date') + 'T00:00:00Z') / 1000
    const end = Date.parse(q.get('end_date') + 'T23:00:00Z') / 1000
    const minLon = Math.min(...lons), maxLon = Math.max(...lons)
    const out = lats.map((lat, i) => {
      const fx = (lons[i] - minLon) / (maxLon - minLon || 1)
      const time = [], cloud = [], prec = [], snow = [], ws = [], wd = [], wg = []
      for (let t = start; t <= end; t += 3600) {
        time.push(t)
        cloud.push(Math.round(30 + 70 * Math.abs(Math.sin(fx * 3 + lat / 3))))
        const rain = fx < 0.4 ? 3 : 0
        const sn = fx > 0.65 ? 1.4 : 0
        prec.push(rain + sn * 10 / 7); snow.push(sn)
        ws.push(25); wd.push(250); wg.push(40)
      }
      return { latitude: lat, longitude: lons[i], hourly: { time, cloud_cover: cloud, precipitation: prec, snowfall: snow, wind_speed_10m: ws, wind_direction_10m: wd, wind_gusts_10m: wg } }
    })
    return Promise.resolve(new Response(JSON.stringify(out), { status: 200, headers: { 'content-type': 'application/json' } }))
  }
})()`
