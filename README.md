# LightKit

**Live:** https://lightkit.pages.dev/ (Cloudflare Pages)

LightKit is a browser-based light and exposure planner for drone pilots, photographers and filmmakers. It brings solar timing, location planning, weather conditions, and neutral-density filter calculations into one responsive interface.

The toolkit helps identify golden- and blue-hour windows for a selected place and date. Weather data adds wind, gust, cloud, precipitation, humidity, pressure movement, and basic flyability guidance so pilots can make a more informed go/no-go assessment. It is a planning aid only; always verify local airspace rules, weather, and aircraft limitations before flying.

## Features

- A start page with a plate for every tool, and the tools still to come in grey
- Interactive location search and map with world, terrain, night, and day layers
- Golden hour, blue hour, twilight, sunrise, and sunset calculations
- A 3D sky view of the day, opening by itself with the Solar Planner: the sun's path as a bow over a small planet, with fans of light to the golden and blue hours — on the true sky or as a clock, on NASA Earth or a dot globe — and any other place one tap or search away. The sun moves live, and below the horizon it turns into an eclipse whose corona shows how deep it has sunk
- The day schedule, the map and the light windows on one phone screen, without scrolling
- Wind arrows across the visible map, with an optional animated flow, from Open-Meteo — no API key needed
- Weather overlays for cloud, rain, pressure and temperature, each with its own strength setting
- Forecast weather maps for the chosen time: clouds, rain and snow from Open-Meteo (15 days) or MET Norway (2 days), no key, and wind from Open-Meteo or OpenWeather (your key), on both tools
- Current conditions and five-day forecast data from OpenWeatherMap
- Wind, gust, cloud cover, precipitation, humidity, six-hour pressure trend,
  visibility, fog risk, air quality, source time and flyability indicators
- Shadow Check: drag through the day and see where the sun stands, which way a shadow falls and how long it is for a thing of your height, drawn on the map. Mountains loads the height data for the place (about 5 MB, then offline) and tells you when a ridge hides the sun: in sun or in shade, the hours of direct sun, and the mountain shadows on the map. The 3D view shows the same ground and calculated shadow from any side, with satellite pictures
- Shadow Check weather (optional, off until you turn it on): a Sky line with the cloud forecast for the hour you picked, up to 16 days ahead (Open-Meteo, no key, or OpenWeather with your key), and the weather map on the shadow map, with its own layer choice. The forecast layers follow the time you picked; the OpenWeather now-maps say "Weather map shows now" when you look at another time.
- ND-filter calculator: enter the exposure your camera meters and the frame rate you want, and it tells you which filter to fit
- Gear list of 20 aircraft and 30 camera bodies, each with a cited source, narrowing the filter choice to what is sold for your model
- Each tool has its own URL, so it can be bookmarked and shared
- Light, dark, and system theme modes
- Remembers your basemap, location, filter choices, and sky-view settings between visits
- Installable PWA with on-demand caching of map tiles for offline use

## Built with

- Nuxt 4 and Vue 3
- TypeScript
- Tailwind CSS
- OpenLayers with OpenStreetMap, CARTO and Esri basemaps
- Three.js, loaded only when the sky view opens, which is also when the Solar Planner opens
- NASA Blue Marble and Black Marble imagery, Natural Earth land outlines
- SunCalc
- OpenWeatherMap
- Open-Meteo
- GSAP

## Requirements

Use **Node.js 24.11.0 or later in the Node 24 LTS release line**. npm is included with Node.js and is the package manager used by this project.

The version is pinned in `.nvmrc`, so `nvm use` selects it in this directory. Stay on the Node 24 line: on Node 26 the dev server prints a `DEP0205 DeprecationWarning: module.register() is deprecated` on every start. It is a warning, not an error — the server runs — but it comes from `@tailwindcss/node` and cannot be fixed from this codebase.

Live weather is optional and requires a free [OpenWeatherMap API key](https://openweathermap.org/appid). Shadow Check's weather map uses the same key as the Solar Planner (Menu → Settings); its Sky line (the cloud forecast) needs no key. The wind field is the exception: it comes from [Open-Meteo](https://open-meteo.com/), which needs no key at all, and is available whether or not one is configured. Open-Meteo is free for non-commercial use and asks for attribution, which the map's ⓘ button carries. Location search and map tiles require an internet connection unless the relevant tiles have already been cached. The sky view downloads its 3D engine and Earth images the first time it opens; after that the service worker keeps them for offline use. Fonts are bundled with the app. The "Day" and "Night" maps come from Carto and need a free [Carto key](https://carto.com/basemaps/) (Menu → Settings → API keys); without one they are not offered.

## Getting started

Install the dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:4000](http://localhost:4000) in a browser.

To enable live weather, open the settings drawer in the app and enter an OpenWeatherMap API key. The key is stored in the browser's local storage and sent directly to OpenWeatherMap when weather data is requested.

## npm scripts

```bash
# Start the development server on port 4000
npm run dev

# Create a production build
npm run build

# Preview the production build locally
npm run preview

# Generate a static deployment
npm run generate

# Run the unit tests once
npm test

# Run the unit tests in watch mode
npm run test:watch
```

Generated Nuxt and Nitro output, dependencies, local environment files, and logs are excluded from version control.

## Licence

GPL-2.0 (see [LICENSE](LICENSE)), the licence of Open-Meteo's map library (`@openmeteo/weather-map-layer`), which the forecast maps use. Weather data: Open-Meteo and MET Norway, both CC BY 4.0.
