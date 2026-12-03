// Serves dist/ on http://localhost:4100 for checks of the real build.
// Unknown paths get 200.html, as on Cloudflare Pages.
//   node plans/2026-12-03__shadow-planner/scripts/serve-dist.mjs
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../../dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.jpg': 'image/jpeg' }
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '')
  for (const file of [join(root, path), join(root, path, 'index.html'), join(root, '200.html')]) {
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
      res.end(body)
      return
    } catch {}
  }
  res.writeHead(404); res.end()
}).listen(4100, () => console.log('dist on http://localhost:4100'))
