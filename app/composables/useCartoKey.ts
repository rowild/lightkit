/**
 * The Carto key, for the "Day" and "Night" maps (Carto needs a key since
 * 25 September 2026).
 *
 * Shared state like `useApiKey`: the field is in the settings drawer, the map
 * that uses it is on the tool pages. The key is the user's own and never leaves
 * the browser except inside the tile requests to Carto. Never log a tile address.
 */
const STORAGE_KEY = 'CARTO_API_KEY'

export const useCartoKey = () => {
  const cartoKey = useState<string>('carto-api-key', () => '')

  /** Read once on the client. Safe to call from several components. */
  const restore = () => {
    if (!import.meta.client) return
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) cartoKey.value = saved
    } catch {
      // Storage blocked: the Carto maps stay hidden.
    }
  }

  const setCartoKey = (key: string) => {
    const trimmed = key.trim()
    cartoKey.value = trimmed
    if (!import.meta.client) return
    try {
      if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage full or blocked. The key still works for this visit.
    }
  }

  const clearCartoKey = () => setCartoKey('')

  return { cartoKey, restore, setCartoKey, clearCartoKey }
}
