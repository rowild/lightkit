// Runs the shadow test pages in a hidden Chrome and saves the results.
//
//   node scripts/run.mjs <label> "<query>" ["<query>" ...]
//   node scripts/run.mjs baseline "cam=top" "cam=oblique"
//
// It writes logs/results-<label>.json and screenshots/<label>__<query>.png.
// Every file stays inside this folder (also Chrome's profile and temp files).
// It never overwrites: an existing name gets a number added.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [label, ...queries] = process.argv.slice(2)
if (!label || queries.length === 0) {
  console.error('usage: node scripts/run.mjs <label> "<query>" ["<query>" ...]')
  process.exit(2)
}

const PORT = 9333
const BASE = process.env.BASE ?? 'http://localhost:4173/' // 4173 = untouched Cesium, 4174 = patched Cesium
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
for (const d of ['logs', 'screenshots', 'chrome-profile', 'tmp']) mkdirSync(join(root, d), { recursive: true })

const freeName = (dir, name, ext) => {
  let file = join(root, dir, `${name}.${ext}`)
  for (let n = 2; existsSync(file); n++) file = join(root, dir, `${name}-${n}.${ext}`)
  return file
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${join(root, 'chrome-profile')}`,
  '--window-size=1100,750',
  '--no-first-run',
  '--no-default-browser-check',
  '--ignore-gpu-blocklist',
  '--disable-extensions',
  'about:blank'
], { env: { ...process.env, TMPDIR: join(root, 'tmp') }, stdio: 'ignore' })

const stop = () => { try { chrome.kill('SIGTERM') } catch {} }
process.on('exit', stop)

const waitForChrome = async () => {
  for (let i = 0; i < 60; i++) {
    try { return await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json() } catch { await sleep(250) }
  }
  throw new Error('Chrome did not start')
}

const openTab = async () => {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result)
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails
      errors.push(d.exception?.description ?? d.text)
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '))
    }
  }
  const send = (method, params = {}) => new Promise((res, rej) => {
    pending.set(++id, { res, rej })
    ws.send(JSON.stringify({ id, method, params }))
  })
  return { send, errors, id: target.id, close: () => ws.close() }
}

const results = []
try {
  const version = await waitForChrome()
  console.log('browser:', version.Browser)
  for (const query of queries) {
    const tab = await openTab()
    await tab.send('Page.enable')
    await tab.send('Runtime.enable')
    await tab.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 750, deviceScaleFactor: 1, mobile: false })
    await tab.send('Page.navigate', { url: `${BASE}?${query}` })
    let result = null
    for (let i = 0; i < 240 && !result; i++) {
      await sleep(500)
      const r = await tab.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__result ?? null)', returnByValue: true })
      result = JSON.parse(r.result.value ?? 'null')
      if (!result && tab.errors.length > 0 && i > 10) break
    }
    await sleep(300)
    const shot = await tab.send('Page.captureScreenshot', { format: 'png' })
    const file = freeName('screenshots', `${label}__${query.replace(/[^a-z0-9]+/gi, '-')}`, 'png')
    writeFileSync(file, Buffer.from(shot.data, 'base64'))
    const row = { query, result: result ?? 'NO RESULT (page error or timeout after 120 s)', errors: tab.errors, screenshot: file.slice(root.length + 1) }
    results.push(row)
    console.log(JSON.stringify(row))
    tab.close()
    await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`).catch(() => {})
  }
} finally {
  const file = freeName('logs', `results-${label}`, 'json')
  writeFileSync(file, JSON.stringify(results, null, 2) + '\n')
  console.log('saved', file.slice(root.length + 1))
  stop()
}
