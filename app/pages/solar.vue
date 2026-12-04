<template>
  <!-- One flex column on a phone, two columns from lg. `h-0 grow` on every size,
       not just lg: a zero basis makes this take exactly the space the shell has
       left, which is what `fitViewport` promises. -->
  <main class="flex flex-col gap-3 sm:gap-4 lg:grid lg:grid-cols-12 lg:gap-6 items-stretch grow min-h-0 h-0">

    <!-- The reading column.

         `contents` on a phone dissolves this wrapper, so its three children
         become rows of the page itself and the map can sit between them - the
         order a pilot works in: what is the day doing, where am I, what is the
         light doing now. From lg it is a real scrolling column again and the
         map returns to its left/right arrangement. -->
    <div class="contents lg:order-2 lg:col-span-5 lg:flex lg:flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-2 lg:pb-1 lg:gap-4">
      <div class="order-1 shrink-0 animate-panel">
        <ClientOnly>
          <DaySchedule :lat="lat" :lng="lng" :date="selectedDate" />
        </ClientOnly>
      </div>

      <div class="order-3 shrink-0 animate-panel">
        <ClientOnly>
          <LightState :lat="lat" :lng="lng" :date="selectedDate" />
        </ClientOnly>
      </div>

      <!-- Weather is hidden on a phone for now, not removed: the four blocks
           above are what the tool is opened for, and they have to fit. -->
      <div class="order-4 hidden lg:flex grow shrink-0 flex-col min-h-0 animate-panel">
        <ClientOnly>
          <WeatherWidget
            :weather="activeWeather"
            :loading="weatherLoading"
            :error="weatherError"
            :hasKey="!!apiKey"
            :airQuality="airQuality"
          />
        </ClientOnly>
      </div>
    </div>

    <!-- Location map. Takes whatever height the fixed rows leave it. -->
    <div class="order-2 lg:order-1 lg:col-span-7 flex flex-col grow min-h-0 lg:h-full animate-panel">
      <ClientOnly>
        <LocationPicker
          v-model:dateStr="dateStr"
          :lat="lat"
          :lng="lng"
          :isDark="isDark"
          :apiKey="apiKey"
          :weather-time="weatherTime"
          @update:location="onLocationUpdated"
        >
          <!-- The weather summary rides on the coordinates line, so it costs no
               height on a screen that has none left to give. -->
          <template #meta>
            <WeatherStrip
              :weather="activeWeather"
              :loading="weatherLoading"
              :error="weatherError"
              :hasKey="!!apiKey"
              :airQuality="airQuality"
            />
          </template>
        </LocationPicker>
      </ClientOnly>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * The solar planner.
 *
 * Owns the weather. The launch site and the followed date come from
 * useLaunchSite and useFollowedDate, because the Shadow Planner shares the same
 * spot. The resolved theme and the API key are shared through their own
 * composables, because the layout needs them too.
 */
import { computed, watch, onMounted } from 'vue'
import DaySchedule from '../components/DaySchedule.vue'
import LightState from '../components/LightState.vue'
import WeatherWidget from '../components/WeatherWidget.vue'
import WeatherStrip from '../components/WeatherStrip.vue'
import LocationPicker from '../components/LocationPicker.vue'
import { useWeather } from '../composables/useWeather'
import { useTheme } from '../composables/useTheme'
import { useLaunchSite } from '../composables/useLaunchSite'
import { useFollowedDate } from '../composables/useFollowedDate'

// This tool now fits one screen at every size, so the shell may cap its own
// height and keep the footer on the bottom edge instead of below the fold.
definePageMeta({ fitViewport: true })

useHead({ title: 'Solar Planner // LightKit' })

const { isDark } = useTheme()

// The date always opens on today; a remembered date would be stale by morning.
const { dateStr, selectedDate } = useFollowedDate()
// The map's forecast layers: now on today, noon of another chosen day (the
// day's reading uses the same noon).
const weatherTime = computed(() =>
  selectedDate.value.toDateString() === new Date().toDateString() ? null : selectedDate.value.getTime()
)
const { lat, lng, setLocation } = useLaunchSite()

const weather = useWeather()
const apiKey = computed(() => weather.apiKey.value)
const weatherLoading = computed(() => weather.loading.value)
const weatherError = computed(() => weather.error.value)
const airQuality = computed(() => weather.airQuality.value)
const activeWeather = computed(() => weather.getWeatherForDateTime(selectedDate.value))

const onLocationUpdated = setLocation

const triggerWeatherFetch = () => {
  if (apiKey.value) weather.fetchWeather(lat.value, lng.value)
}

watch([lat, lng, apiKey], triggerWeatherFetch)

onMounted(triggerWeatherFetch)
</script>
