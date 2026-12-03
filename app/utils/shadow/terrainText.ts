/**
 * Mountains: when to load without asking (spec 8.2, 8.3), and the words the
 * reading card uses (spec 5). Plain functions, node-tested.
 */
import { AUTO_LOAD_LIMIT_BYTES, SUN_DOWN_ALT_DEG } from './constants'
import { nextChange, type SpotDay, type SpotState } from './spotTimeline'
import { MAX_TILE_LAT } from './tiles'

export type LoadDecision = 'load' | 'ask' | 'offline' | 'unavailable'

export const decideLoad = (o: { lat: number; bytes: number; saveData: boolean; online: boolean }): LoadDecision => {
  if (Math.abs(o.lat) > MAX_TILE_LAT) return 'unavailable'
  if (o.bytes === 0) return 'load'
  if (!o.online) return 'offline'
  if (o.bytes < AUTO_LOAD_LIMIT_BYTES && !o.saveData) return 'load'
  return 'ask'
}

const STATE_TEXT: Record<SpotState, string> = { sun: 'In sun', shade: 'In shade', down: 'The sun is down' }
export const spotStateText = (state: SpotState): string => STATE_TEXT[state]

export const durationText = (minutes: number): string => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

const CHANGE_TEXT: Record<SpotState, string> = { shade: 'Shade begins', sun: 'Sun begins', down: 'The sun sets' }

/** "Shade begins 15:10"; null when nothing changes before the day ends. */
export const nextChangeText = (day: SpotDay, t: number, formatTime: (t: number) => string): string | null => {
  const change = nextChange(day, t)
  return change ? `${CHANGE_TEXT[change.to]} ${formatTime(change.at)}` : null
}

/** The hatched bands of the day bar: sun up, but a mountain hides it. */
export const shadeBands = (day: SpotDay | null): { start: number; end: number }[] =>
  (day?.intervals ?? []).filter(i => i.state === 'shade').map(({ start, end }) => ({ start, end }))

/** The state line of the 3D stage: "In sun · until 15:10". */
export const stageLine = (state: SpotState, day: SpotDay | null, t: number, formatTime: (t: number) => string): string => {
  const change = day ? nextChange(day, t) : null
  return change ? `${STATE_TEXT[state]} · until ${formatTime(change.at)}` : STATE_TEXT[state]
}

/** Memory (GB) and cores at or below which the 3D view may be slow. */
const SLOW_DEVICE_GB = 4
const SLOW_DEVICE_CORES = 4

/** A hint only; a number the browser does not give is no reason to warn. */
export const mayBeSlowIn3d = (device: { deviceMemory?: number; hardwareConcurrency?: number }): boolean =>
  (device.deviceMemory !== undefined && device.deviceMemory <= SLOW_DEVICE_GB) ||
  (device.hardwareConcurrency !== undefined && device.hardwareConcurrency <= SLOW_DEVICE_CORES)

/** The 3D scene draws a new sun only after it moved this far: a live clock ticks every second. */
const STAGE_SUN_STEP_DEG = 0.05

type Sun = { azimuth: number; altitude: number }
/** Does the 3D view need a new frame for this sun? Always when it rises or sets. */
export const sunMovedFor3d = (last: Sun | null, next: Sun): boolean => {
  if (!last) return true
  if ((last.altitude <= SUN_DOWN_ALT_DEG) !== (next.altitude <= SUN_DOWN_ALT_DEG)) return true
  const dAz = Math.abs(((next.azimuth - last.azimuth + 540) % 360) - 180)
  return dAz >= STAGE_SUN_STEP_DEG || Math.abs(next.altitude - last.altitude) >= STAGE_SUN_STEP_DEG
}
