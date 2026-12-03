<template>
  <!-- A low sun climbs a little along the horizon and sinks again. The stone's
       shadow answers it: it swings round its foot and grows shorter as the sun
       rises. Drawn in the picture's own coordinates (public/cards/shadow-live.webp,
       1200 × 1000; the stone's foot is at 744, 560). -->
  <svg viewBox="0 0 1200 1000" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="shadow-omen-sun">
        <stop offset="0" stop-color="#fff6df" />
        <stop offset="0.28" stop-color="#ffd27a" />
        <stop offset="0.55" stop-color="#ffb347" stop-opacity="0.35" />
        <stop offset="1" stop-color="#ffb347" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="shadow-omen-fade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#1a0d08" stop-opacity="0.62" />
        <stop offset="1" stop-color="#1a0d08" stop-opacity="0.12" />
      </linearGradient>
      <!-- The sun sets behind the dunes, never in front of them. -->
      <clipPath id="shadow-omen-sky">
        <rect x="0" y="0" width="1200" height="386" />
      </clipPath>
    </defs>

    <g clip-path="url(#shadow-omen-sky)">
      <circle class="sun" cx="980" cy="400" r="120" fill="url(#shadow-omen-sun)" />
    </g>

    <path class="shade" d="M744 557 L744 563 L-86 1030 L-126 980 Z" fill="url(#shadow-omen-fade)" />
  </svg>
</template>

<script setup lang="ts">
/** The Shadow Planner plate's animation. Decoration only, hidden from readers. */
</script>

<style scoped>
.sun {
  transform-box: view-box;
  animation: shadow-omen-sun 24s ease-in-out infinite;
}

@keyframes shadow-omen-sun {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-150px, -110px); }
}

/* The shadow points away from the sun: as the sun moves left and up, the
   shadow swings down towards the viewer and shortens. */
.shade {
  transform-box: view-box;
  transform-origin: 744px 560px;
  mix-blend-mode: multiply;
  animation: shadow-omen-shade 24s ease-in-out infinite;
}

@keyframes shadow-omen-shade {
  0%, 100% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(-14deg) scale(0.5); }
}
</style>
