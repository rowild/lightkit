// A made-up OpenWeather 5 day / 3 hour answer for any point: 40 steps from
// the last 3-hour mark. No real key exists in this run; the request is not sent.
export const fakeOpenWeather = `(() => {
  const f = window.fetch
  window.fetch = (u, o) => {
    const s = String(u)
    if (!/api.openweathermap.org\\/data\\/2.5\\/forecast\\?/.test(s)) return f(u, o)
    window.__req.push(s.replace(/appid=[^&]*/, 'appid=…').slice(0, 90))
    const q = new URL(s).searchParams
    const lat = +q.get('lat'), lon = +q.get('lon')
    const first = Math.floor(Date.now() / 10800000) * 10800
    const list = []
    for (let k = 0; k < 40; k++) {
      const dt = first + k * 10800
      const c = Math.round(50 + 50 * Math.sin(lon * 3 + lat * 2 + k / 4))
      list.push({ dt, clouds: { all: c }, wind: { speed: 6, deg: 300, gust: 11 }, visibility: 10000, rain: c > 80 ? { '3h': 4 } : undefined })
    }
    return Promise.resolve(new Response(JSON.stringify({ cod: '200', cnt: 40, list, city: { coord: { lat, lon } } }), { status: 200, headers: { 'content-type': 'application/json' } }))
  }
})()`
