// Drives a hidden Chrome for the browser checks of the real forecast map plan.
//
//   node plans/2026-12-05__real-forecast-map-layers/scripts/probe.mjs <check-file.mjs>
//
// The check file exports `default async function (page)`. `page` offers:
//   goto(url, { width, height, dark })   load a page at a size (dark = prefers-color-scheme)
//   eval(expression)                     run JS in the page, return the value
//   wait(ms), waitFor(expression, ms)    wait for time or for a true expression
//   click(x, y), drag(x1, y1, x2, y2), key(name)   real input events
//   shot(name)                           save screenshots/<name>.png (never overwrites)
//   errors                               console errors and exceptions so far
//   log(...)                             print a line
//   cdp(method, params)                  a raw DevTools command
//
// Chrome's profile, temp files and screenshots all stay inside the plan folder.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const planDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const checkFile = process.argv[2]
if (!checkFile) { console.error('usage: node probe.mjs <check-file.mjs>'); process.exit(2) }

const PORT = 9334
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
for (const d of ['screenshots', 'browser/profile', 'browser/tmp']) mkdirSync(join(planDir, d), { recursive: true })
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${join(planDir, 'browser/profile')}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars',
  'about:blank'
], { env: { ...process.env, TMPDIR: join(planDir, 'browser/tmp') }, stdio: 'ignore' })
process.on('exit', () => { try { chrome.kill('SIGTERM') } catch {} })

let ready = false
for (let i = 0; i < 80 && !ready; i++) {
  try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); ready = true } catch { await sleep(250) }
}
if (!ready) throw new Error('Chrome did not start')

const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
let id = 0
const pending = new Map()
const errors = []
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data)
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id); pending.delete(msg.id)
    msg.error ? rej(new Error(msg.error.message)) : res(msg.result)
  } else if (msg.method === 'Target.attachedToTarget') {
    // A worker: listen to its console too (flat session, same socket).
    ws.send(JSON.stringify({ id: ++id, sessionId: msg.params.sessionId, method: 'Runtime.enable' }))
    ws.send(JSON.stringify({ id: ++id, sessionId: msg.params.sessionId, method: 'Runtime.runIfWaitingForDebugger' }))
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails
    errors.push(d.exception?.description ?? d.text)
  } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
    errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '))
  }
}
const send = (method, params = {}) => new Promise((res, rej) => {
  pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params }))
})
await send('Page.enable'); await send('Runtime.enable')
await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })

let size = { width: 390, height: 844 }
const page = {
  errors,
  /** A raw DevTools command, for example Network.setBlockedURLs. */
  cdp: send,
  log: (...a) => console.log(...a),
  wait: sleep,
  async goto (url, { width = 390, height = 844, dark = false } = {}) {
    size = { width, height }
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] })
    await send('Page.navigate', { url })
    await sleep(500)
    await page.waitFor('document.readyState === "complete"', 30000)
  },
  async eval (expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  },
  async waitFor (expression, ms = 15000) {
    for (let t = 0; t < ms; t += 200) {
      try { if (await page.eval(expression)) return true } catch {}
      await sleep(200)
    }
    throw new Error(`timeout waiting for: ${expression}`)
  },
  async click (x, y) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
    }
  },
  async shiftClick (x, y) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, modifiers: 8 })
    }
  },
  async drag (x1, y1, x2, y2, steps = 8) {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 })
    for (let i = 1; i <= steps; i++) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps, button: 'left', buttons: 1 })
      await sleep(30)
    }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 })
  },
  async key (key) {
    const codes = { ArrowLeft: 37, ArrowRight: 39, ArrowUp: 38, ArrowDown: 40, PageUp: 33, PageDown: 34, Home: 36, End: 35, Escape: 27, Enter: 13, Tab: 9 }
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: codes[key] ?? 0 })
    }
  },
  async shot (name) {
    let file = join(planDir, 'screenshots', `${name}.png`)
    for (let n = 2; existsSync(file); n++) file = join(planDir, 'screenshots', `${name}-${n}.png`)
    const r = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(file, Buffer.from(r.data, 'base64'))
    console.log('screenshot', file.slice(planDir.length + 1))
    return file
  }
}

try {
  const mod = await import(pathToFileURL(resolve(checkFile)).href)
  await mod.default(page)
} catch (err) {
  console.log('CHECK FAILED:', err.message)
  process.exitCode = 1
} finally {
  console.log('errors:', JSON.stringify(errors))
  ws.close()
  chrome.kill('SIGTERM')
}
