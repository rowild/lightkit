/**
 * The Shadow Planner's own tile caches (spec 8.2), in the Cache API. Browser
 * only. The service worker keeps these caches but never fills them.
 */
export const DEM_CACHE = 'shadow-dem'
export const IMAGERY_CACHE = 'shadow-imagery'

const hasCaches = () => typeof caches !== 'undefined'

export const hasTile = async (cacheName: string, url: string): Promise<boolean> => {
  if (!hasCaches()) return false
  const cache = await caches.open(cacheName)
  return !!(await cache.match(url))
}

/** From the cache, else from the network into the cache. */
export const getTile = async (cacheName: string, url: string, signal?: AbortSignal): Promise<Blob> => {
  const cache = hasCaches() ? await caches.open(cacheName) : null
  const hit = await cache?.match(url)
  if (hit) return hit.blob()
  const response = await fetch(url, { signal, mode: 'cors' })
  if (response.status !== 200) throw new Error(`Tile answered ${response.status}`)
  if (cache) await cache.put(url, response.clone())
  return response.blob()
}

/** The bytes stored in these caches (spec 8.4). */
export const cacheBytes = async (cacheNames: string[]): Promise<number> => {
  if (!hasCaches()) return 0
  let total = 0
  for (const name of cacheNames) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      const response = await cache.match(request)
      if (response) total += (await response.blob()).size
    }
  }
  return total
}

export const clearCaches = async (cacheNames: string[]): Promise<void> => {
  if (!hasCaches()) return
  await Promise.all(cacheNames.map(name => caches.delete(name)))
}
