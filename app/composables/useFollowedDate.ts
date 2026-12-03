import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useNow } from './useNow'
import { followToday, toLocalDateString } from '../utils/localDate'

/**
 * The date a tool shows: it opens on today, on the reader's own calendar (not
 * in UTC, see toLocalDateString).
 *
 * An open page follows today across midnight, but only while it is showing
 * today: a date picked on purpose stays (see followToday). Checked once a
 * minute, and as soon as a phone or laptop that slept shows the page again.
 */
export const useFollowedDate = () => {
  const dateStr = ref(toLocalDateString(new Date()))

  let lastToday = dateStr.value
  const checkToday = () => {
    const today = toLocalDateString(new Date())
    if (today === lastToday) return
    dateStr.value = followToday(dateStr.value, lastToday, today)
    lastToday = today
  }
  watch(useNow(60_000), checkToday)
  const onVisibility = () => {
    if (!document.hidden) checkToday()
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibility))
  onUnmounted(() => document.removeEventListener('visibilitychange', onVisibility))

  // Noon, so a timezone shift cannot move the reading to the previous day.
  const selectedDate = computed(() => {
    if (!dateStr.value) return new Date()
    return new Date(`${dateStr.value}T12:00:00`)
  })

  return { dateStr, selectedDate }
}
