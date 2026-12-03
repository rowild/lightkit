import { onMounted } from 'vue'
import { usePersistedRef, readPersisted } from './usePersistedRef'

/**
 * The launch site: the one spot that every tool shares (`dpt:lat`, `dpt:lng`).
 *
 * Moved out of the Solar Planner so the Shadow Planner reads and writes the
 * same spot. Picking a place in one tool moves it in the other.
 *
 * Location is remembered, because picking a spot on the map is a real choice.
 * Default is Reykjavik, Iceland until the browser or the user says otherwise.
 */
export const useLaunchSite = () => {
  const lat = usePersistedRef('lat', 64.1466)
  const lng = usePersistedRef('lng', -21.9426)
  const hasStoredLocation = readPersisted<number | null>('lat', null) !== null

  const setLocation = (newLat: number, newLng: number) => {
    lat.value = newLat
    lng.value = newLng
  }

  /** Last resort when the browser will not give coordinates. */
  const fallbackToIpGeolocation = async () => {
    for (const url of ['https://ipapi.co/json/', 'https://freeipapi.com/api/json']) {
      try {
        const response = await fetch(url)
        if (!response.ok) continue
        const data = await response.json()
        if (typeof data?.latitude === 'number' && typeof data?.longitude === 'number') {
          setLocation(data.latitude, data.longitude)
          return
        }
      } catch (err) {
        console.warn('[Location Startup] IP geolocation failed:', url, err)
      }
    }
  }

  onMounted(() => {
    // A remembered location is a deliberate choice; overwriting it would be rude.
    if (hasStoredLocation) return

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => setLocation(position.coords.latitude, position.coords.longitude),
        () => fallbackToIpGeolocation(),
        { enableHighAccuracy: false, timeout: 3000 }
      )
    } else {
      fallbackToIpGeolocation()
    }
  })

  return { lat, lng, setLocation }
}
