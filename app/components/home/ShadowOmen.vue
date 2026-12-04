<template>
  <!-- A sundial at dusk, in the night-sky family of the Solar and ND plates.
       A post stands on a ground dial. The sun crosses the sky; an amber ray runs
       from it over the post's top to the tip of the shadow, which sweeps round
       the dial: long at morning, short at noon, long again. Each hour tick
       lights as the shadow passes it. Late in the day the sun drops behind the
       ridge on the right and the ground goes blue before the sun has set: the
       thing the Mountains mode knows and flat ground does not.

       Drawn on public/cards/shadow-dial.webp (1200 × 1000, horizon at 470).
       Every position comes from one small parallel projection (see below), so
       sun, post top and shadow tip always stand on one straight line. -->
  <svg viewBox="0 0 1200 1000" preserveAspectRatio="xMidYMid slice">
    <component :is="'style'">{{ css }}</component>
    <defs>
      <radialGradient id="shadow-omen-sun">
        <stop offset="0" stop-color="#fff6df" />
        <stop offset="0.16" stop-color="#ffd27a" />
        <stop offset="0.42" stop-color="#ffb347" stop-opacity="0.3" />
        <stop offset="1" stop-color="#ffb347" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="shadow-omen-lit" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#ffc56b" stop-opacity="0.5" />
        <stop offset="0.6" stop-color="#ffb347" stop-opacity="0.22" />
        <stop offset="1" stop-color="#ffb347" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="shadow-omen-shade-blue" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#6fc3ff" stop-opacity="0.36" />
        <stop offset="1" stop-color="#6fc3ff" stop-opacity="0" />
      </radialGradient>
      <!-- Dark at the foot, fading out along its length: a long evening
           shadow thins out on the ground. -->
      <linearGradient id="shadow-omen-cast" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#010305" stop-opacity="0.9" />
        <stop offset="0.7" stop-color="#010305" stop-opacity="0.45" />
        <stop offset="1" stop-color="#010305" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="shadow-omen-ridge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0a1621" />
        <stop offset="1" stop-color="#03070b" />
      </linearGradient>
      <!-- The sun lives in the sky only: below the horizon it is gone. -->
      <clipPath id="shadow-omen-sky">
        <rect x="0" y="0" width="1200" :height="HORIZON" />
      </clipPath>
    </defs>

    <!-- Night falls over the sky between sunset and sunrise. -->
    <rect class="so-night" x="0" y="0" width="1200" :height="HORIZON" fill="#01040a" :style="rest.night" />

    <g clip-path="url(#shadow-omen-sky)">
      <g class="so-sun" :style="rest.sun">
        <circle r="110" fill="url(#shadow-omen-sun)" />
      </g>
    </g>

    <!-- The near ridge, in front of the sun. Its crest catches the sky. -->
    <path :d="ridgePath" fill="url(#shadow-omen-ridge)" />
    <path :d="ridgeCrest" fill="none" stroke="#8cc0e6" stroke-opacity="0.28" stroke-width="1.5" />

    <!-- The dial: the ground round the post, lit warm in sun, blue in shade. -->
    <ellipse class="so-lit" :cx="FOOT[0]" :cy="FOOT[1]" :rx="RX * 1.25" :ry="RZ * 1.25" fill="url(#shadow-omen-lit)" :style="rest.lit" />
    <ellipse class="so-blue" :cx="FOOT[0]" :cy="FOOT[1]" :rx="RX * 1.25" :ry="RZ * 1.25" fill="url(#shadow-omen-shade-blue)" :style="rest.blue" />
    <ellipse :cx="FOOT[0]" :cy="FOOT[1]" :rx="RX" :ry="RZ" fill="none" stroke="#fff" stroke-opacity="0.26" stroke-width="1.25" />
    <ellipse :cx="FOOT[0]" :cy="FOOT[1]" :rx="RX * 0.62" :ry="RZ * 0.62" fill="none" stroke="#fff" stroke-opacity="0.14" stroke-width="1" stroke-dasharray="3 9" />

    <g>
      <line
        v-for="tick in ticks"
        :key="tick.hour"
        class="so-tick"
        :class="{ 'so-tick-live': tick.live }"
        :x1="tick.x1"
        :y1="tick.y1"
        :x2="tick.x2"
        :y2="tick.y2"
        stroke="#ffe2ad"
        stroke-width="2.5"
        stroke-linecap="round"
        :style="tick.live ? { animationDelay: `${tick.delay}s` } : undefined"
      />
      <text
        v-for="label in labels"
        :key="label.text"
        class="so-label"
        :x="label.x"
        :y="label.y"
        text-anchor="middle"
        dominant-baseline="central"
        fill="#fff"
        fill-opacity="0.5"
      >{{ label.text }}</text>
    </g>

    <!-- The cast shadow, then the ray that makes it, then the post. -->
    <path class="so-shade" d="M0 -7 L1 -14 L1 14 L0 7 Z" fill="url(#shadow-omen-cast)" :style="rest.shade" />
    <path
      class="so-ray"
      d="M0 0 L1 0"
      stroke="#ffc257"
      fill="none"
      :style="rest.ray"
    />
    <line :x1="FOOT[0]" :y1="FOOT[1]" :x2="TOP[0]" :y2="TOP[1]" stroke="#e8edec" stroke-width="5" stroke-linecap="round" />
    <circle :cx="TOP[0]" :cy="TOP[1]" r="5.5" fill="#ffe2ad" />
    <circle :cx="FOOT[0]" :cy="FOOT[1]" r="3" fill="#e8edec" />
  </svg>
</template>

<script setup lang="ts">
/**
 * The Shadow Planner plate's animation. Decoration only, hidden from readers.
 *
 * The scene is computed once, here, as a list of frames, and handed to CSS as
 * @keyframes. So it runs like the other plates' animations: no script loop, and
 * ToolPlate's `animation-play-state: paused` stops it when it is off screen.
 *
 * The projection is parallel (no vanishing point): ground X to the right, Z
 * towards the viewer, Y up, the post one unit tall at the origin.
 *     screen x = foot x + X · RX
 *     screen y = foot y + Z · RZ − Y · POST
 * Straight lines stay straight under it, which is why the ray from the sun
 * through the post's top lands exactly on the shadow's tip.
 */
const CYCLE = 26 // seconds for one day and its night
const DAY = 0.8 // share of the cycle the sun is up
const HORIZON = 470
const FOOT = [600, 556] as const
const POST = 130
const TOP = [FOOT[0], FOOT[1] - POST] as const
const RX = 300 // the dial's half width on screen, one ground unit
const RZ = 68 // its half depth
const SUN_DISTANCE = 340 // how far from the post's top the sun is drawn
const MAX_SHADOW = 2.4 // ground units; longer shadows run off the plate anyway

/** The ridge's crest from left to right; it stands on the horizon. */
const RIDGE: [number, number][] = [
  [690, HORIZON], [745, 438], [800, 408], [846, 372], [884, 352], [915, 362],
  [952, 326], [990, 306], [1028, 322], [1072, 296], [1118, 318], [1160, 304], [1210, 316]
]
const ridgeCrest = 'M' + RIDGE.map(([x, y]) => `${x} ${y}`).join(' L')
const ridgePath = `${ridgeCrest} L1210 ${HORIZON + 2} L690 ${HORIZON + 2} Z`

/** The crest's height at screen x, or the horizon outside the ridge. */
const crestAt = (x: number) => {
  for (let i = 1; i < RIDGE.length; i++) {
    const [x0, y0] = RIDGE[i - 1]!
    const [x1, y1] = RIDGE[i]!
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return HORIZON
}

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const round = (v: number) => Math.round(v * 10) / 10

/** The sun at a moment of the day, t from 0 (dawn) to 1 (dusk). */
const sunAt = (t: number) => {
  const azimuth = rad(-95 + 190 * t) // 0 = straight behind the post
  const elevation = rad(64 * Math.sin(Math.PI * t) - 5)
  const dx = Math.cos(elevation) * Math.sin(azimuth)
  const dz = -Math.cos(elevation) * Math.cos(azimuth)
  const dy = Math.sin(elevation)
  // The sun's direction on screen, from the post's top.
  const sx = dx * RX
  const sy = dz * RZ - dy * POST
  const n = Math.hypot(sx, sy)
  const sun = [TOP[0] + (sx / n) * SUN_DISTANCE, TOP[1] + (sy / n) * SUN_DISTANCE] as const
  return { azimuth, elevation, dx, dz, sun }
}

/** One frame of the cycle: where everything is, and how much of it shows. */
const frameAt = (f: number) => {
  const day = f < DAY
  const { elevation, dx, dz, sun } = sunAt(day ? f / DAY : 1 + ((f - DAY) / (1 - DAY)) * 0.1)
  const up = elevation > 0
  const behindRidge = sun[1] > crestAt(sun[0]) - 18
  const sunlit = day && up && !behindRidge
  const strength = sunlit ? Math.min(1, deg(elevation) / 10) : 0

  // The shadow's tip on the ground, then on screen.
  const length = up ? Math.min(MAX_SHADOW, Math.cos(elevation) / Math.sin(elevation)) : MAX_SHADOW
  const h = Math.hypot(dx, dz) || 1
  const tip = [FOOT[0] - (dx / h) * length * RX, FOOT[1] - (dz / h) * length * RZ] as const
  const shadeAngle = deg(Math.atan2(tip[1] - FOOT[1], tip[0] - FOOT[0]))
  const shadeLength = Math.hypot(tip[0] - FOOT[0], tip[1] - FOOT[1])
  const rayAngle = deg(Math.atan2(tip[1] - sun[1], tip[0] - sun[0]))
  const rayLength = Math.hypot(tip[0] - sun[0], tip[1] - sun[1])

  return {
    sun: `transform: translate(${round(sun[0])}px, ${round(sun[1])}px); opacity: ${day && elevation > rad(-3) ? 1 : 0}`,
    shade: `transform: translate(${FOOT[0]}px, ${FOOT[1]}px) rotate(${round(shadeAngle)}deg) scale(${round(shadeLength)}, 1); opacity: ${round(strength * 0.95)}`,
    // A unit line scaled to length. Its stroke width and dashes are divided
    // by the same length, so they stay 1.5px and 6/7px on screen. (Chrome's
    // vector-effect: non-scaling-stroke drops this line at steep angles.)
    ray: `transform: translate(${round(sun[0])}px, ${round(sun[1])}px) rotate(${round(rayAngle)}deg) scale(${round(rayLength)}); stroke-width: ${(1.5 / rayLength).toFixed(5)}; stroke-dasharray: ${(6 / rayLength).toFixed(5)} ${(7 / rayLength).toFixed(5)}; opacity: ${round(strength * 0.8)}`,
    lit: `opacity: ${round(strength)}`,
    blue: `opacity: ${round(day && !sunlit ? 1 : day ? 0 : 0.5)}`,
    night: `opacity: ${round(day ? (up ? 0 : 0.35) : 0.55)}`,
    shadeAngle,
    rayAngle,
    sunlit
  }
}

// Sixty-five frames, with the rotations unwrapped so no shadow ever spins the
// long way round between two of them.
const STEPS = 64
const frames = Array.from({ length: STEPS + 1 }, (_, i) => frameAt((i / STEPS) % 1))
const unwrap = (key: 'shadeAngle' | 'rayAngle') => {
  for (let i = 1; i < frames.length; i++) {
    let a = frames[i]![key]
    const prev = frames[i - 1]![key]
    while (a - prev > 180) a -= 360
    while (a - prev < -180) a += 360
    if (a !== frames[i]![key]) {
      const f = frames[i]!
      const field = key === 'shadeAngle' ? 'shade' : 'ray'
      f[field] = f[field].replace(/rotate\([^)]*\)/, `rotate(${round(a)}deg)`)
      f[key] = a
    }
  }
}
unwrap('shadeAngle')
unwrap('rayAngle')

const PARTS = ['sun', 'shade', 'ray', 'lit', 'blue', 'night'] as const
const css = PARTS.map((part) => {
  const steps = frames.map((f, i) => `${round((i / STEPS) * 100)}% { ${f[part]} }`).join(' ')
  return `@keyframes so-${part} { ${steps} } .so-${part} { animation: so-${part} ${CYCLE}s linear infinite; }`
}).join('\n')

// Reduced motion stops every animation, and each part rests here: mid-afternoon,
// the sun well up, the shadow out to the left.
const restFrame = frameAt(DAY * 0.62)
const rest = Object.fromEntries(PARTS.map((part) => [part, restFrame[part]])) as Record<(typeof PARTS)[number], string>

/** The hour ticks: where the shadow points at each hour from 6 to 18. */
const ticks = Array.from({ length: 13 }, (_, i) => {
  const hour = 6 + i
  const t = i / 12
  const { dx, dz } = sunAt(t)
  const h = Math.hypot(dx, dz) || 1
  const ux = -dx / h
  const uz = -dz / h
  const at = (r: number) => [FOOT[0] + ux * r * RX, FOOT[1] + uz * r * RZ]
  const [x1, y1] = at(0.9)
  const [x2, y2] = at(1.08)
  const f = t * DAY
  return {
    hour,
    x1: round(x1!), y1: round(y1!), x2: round(x2!), y2: round(y2!),
    // Peak exactly when the shadow passes; only while the post casts one.
    live: frameAt(f).sunlit,
    delay: round(f * CYCLE - CYCLE)
  }
})

const labels = [6, 9, 12, 15, 18].map((hour) => {
  const { dx, dz } = sunAt((hour - 6) / 12)
  const h = Math.hypot(dx, dz) || 1
  return {
    text: String(hour),
    x: round(FOOT[0] - (dx / h) * 1.26 * RX),
    y: round(FOOT[1] - (dz / h) * 1.42 * RZ)
  }
})
</script>

<style scoped>
.so-sun,
.so-lit,
.so-blue {
  mix-blend-mode: screen;
}

.so-label {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 300;
  letter-spacing: 0.04em;
}

.so-tick {
  opacity: 0.35;
}

.so-tick-live {
  animation: so-tick-flash 26s linear infinite;
}

@keyframes so-tick-flash {
  0% { opacity: 1; }
  7% { opacity: 0.35; }
  100% { opacity: 0.35; }
}
</style>
