// Does DevTools CPU throttling slow a Web Worker too?
const job = `let s = 0; for (let i = 0; i < 3e7; i++) s += Math.sqrt(i); s`
const run = (page) => page.eval(`(async () => {
  const t0 = performance.now(); ${job}; const main = performance.now() - t0
  const blob = new Blob(['onmessage = () => { const t = performance.now(); ${job}; postMessage(performance.now() - t) }'], { type: 'text/javascript' })
  const w = new Worker(URL.createObjectURL(blob))
  const worker = await new Promise(r => { w.onmessage = e => r(e.data); w.postMessage(0) })
  w.terminate()
  return { main: Math.round(main), worker: Math.round(worker) }
})()`)
export default async function (page) {
  await page.goto('http://localhost:4000/', { width: 800, height: 600 })
  page.log('normal', await run(page))
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 4 })
  page.log('4x', await run(page))
  await page.cdp('Emulation.setCPUThrottlingRate', { rate: 1 })
}
