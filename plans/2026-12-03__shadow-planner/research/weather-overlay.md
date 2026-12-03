# Weather overlay for the Shadow Planner: what each provider can do

Checked on 2026-12-03. Marks: **[V]** = read on the page or in a live answer that day,
**[I]** = my conclusion from those facts, **[M]** = from memory, not checked.

## The short answer

- **meteoblue map tiles are not possible for a free key.** The Maps API is in the
  Enterprise plans only (from 100 EUR a month) and each tile costs 200 credits.
- **meteoblue point data is possible** with the free key: the `clouds` package gives low
  cloud, fog probability and sunshine time for one spot. The free budget is about
  1,250 calls a year.
- **OpenWeather map tiles are possible** with the free key that LightKit already uses,
  but they show the clouds of **now** only. Tiles for a chosen time need the Developer plan.
- **Open-Meteo needs no key** and gives hourly cloud data for 16 days. LightKit already
  uses it for the wind field. It has no ready map tiles for OpenLayers.

So the question "will clouds hide the sun at my time?" gets its answer from **point data
for the chosen time**. The map tiles are a picture of the clouds of now.

## Table

| Provider | Product | Key | Free plan | Time can be chosen | URL template | Credit to show |
|---|---|---|---|---|---|---|
| Open-Meteo | Forecast API (one or many points) | no | yes, non-commercial, 10,000 calls a day | yes, hourly, 16 days | `https://api.open-meteo.com/v1/forecast?latitude=&longitude=&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration,visibility,direct_radiation,is_day&forecast_days=16&timezone=UTC` | CC BY 4.0 |
| OpenWeather | Weather Maps 1.0 | yes | yes | **no** (now only) | `https://tile.openweathermap.org/map/{layer}/{z}/{x}/{y}.png?appid=` with `clouds_new`, `precipitation_new`, `pressure_new`, `wind_new`, `temp_new` | text, link, logo |
| OpenWeather | Weather Maps 2.0, layer `CL` | yes | no (Developer plan and up) | yes, `date=` Unix UTC, 3 h steps, 10 days | `https://maps.openweathermap.org/maps/2.0/weather/CL/{z}/{x}/{y}?date=&appid=` | same |
| OpenWeather | 5 day / 3 hour forecast (point) | yes | yes | yes, 3 h steps, 5 days | `https://api.openweathermap.org/data/2.5/forecast?lat=&lon=&appid=` (field `list.clouds.all`) | same |
| meteoblue | Forecast API, package `clouds` (point) | yes | 1 year, 10 M credits; 3h, 6h and day steps | yes, 3 h steps, 7 days | `https://my.meteoblue.com/packages/clouds-3h?lat=&lon=&apikey=` | visible meteoblue reference |
| meteoblue | Maps Tile API (low cloud, total cloud, sunshine) | yes | **no** (Enterprise) | yes, `{time}` in the path | `https://maps-api.meteoblue.com/v1/map/raster/{domain}/{time}/{layer}/{z}/{x}/{y}?apikey=` | meteoblue and its sources |
| meteoblue | Satellite tiles | yes | no | no (observed) | `https://maps-api.meteoblue.com/v1/tiles/satellite_global/{date-value}/{date-time}/{z}/{x}/{y}.jpg` | same |
| EUMETSAT | WMS fog / low cloud picture | no | yes | no (observed) | `https://view.eumetsat.int/geoserver/ows?service=WMS&layers=mtg_fd:rgb_fog` | © EUMETSAT [I] |
| NASA GIBS | GOES / Himawari GeoColor | no | yes | no (observed), no good cover of Europe | `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_GeoColor/default/{Time}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.png` | acknowledgement |

## meteoblue in detail

### Maps API (tiles) [V]

- Docs: https://docs.meteoblue.com/en/weather-apis/maps-api/overview. Tiles are "OSM
  compatible", raster and vector. Raster is PNG, or WebP when the `Accept` header asks.
- There are no fixed layer names. `{layer}` is a long definition text, for example for low
  cloud: `73~low cld lay~hourly~none~contourSteps~0.0~rgba(255,255,255,0.0)~20.0~…`.
  The ready texts come from the Inventory API, which answers without a key:
  `https://maps-api.meteoblue.com/v1/map/inventory/filter?lang=en&maps=totalClouds,lowClouds,sunshine,visibility,satellite,cloudsAndPrecipitation`.
- Map ids of interest: `totalClouds`, `lowClouds`, `midClouds`, `highClouds`,
  `cloudsAndPrecipitation`, `sunshine` (daily only), `visibility` (restricted),
  `satellite`, `radar`. There is no fog map. Fog exists as variable 642 in the NEMS models.
- Raster tiles are 512 px and stop at zoom 5 (`lowClouds`) or 7 (`totalClouds`,
  `sunshine`). Above that the inventory changes to vector tiles.
- Time: `{time}` looks like `2020-03-12T00Z`. Valid times come from
  `https://maps-api.meteoblue.com/v1/time/hourly/{domain}` (needs a key, costs no credits).

| Model (`domain`) | Area | Step | Forecast length |
|---|---|---|---|
| `NEMS4` | Central Europe, 4 km | hourly | 72 h |
| `NEMS12` | Europe, 12 km | hourly | 180 h |
| `NEMSGLOBAL` | world, 30 km | hourly | 180 h |
| `ICON` | world, 13 km | 3-hourly | 180 h |
| `ICONEU` | Europe, 7 km | 3-hourly | 120 h |
| `ICOND2` | Germany and Alps, 2 km | hourly | 48 h |

- Price: "Each API request consumes 200 credits." The plan table shows the Maps API with
  "–" for Free and Prepaid and "✓" for Enterprise only
  (https://business.meteoblue.com/products/weather-apis/free-weather-api). The pricing
  page says "Requires Gold Support" and counts 50 tiles per map view.
- Caching: "Caching is not allowed by default. Repeated requests count toward your monthly
  tile usage." So these tiles may not go into an offline cache.
- CORS: `access-control-allow-origin: *` on `maps-api.meteoblue.com` and `my.meteoblue.com`.
- Key in the browser: meteoblue asks for a signed call (needs a secret, not possible in a
  static app) or an origin allow list (possible with a key that the user pastes).
- The meteoblue Maps Plugin is a Mapbox GL add-on. It is not needed. There is no official
  OpenLayers example. A plain XYZ source with `tileSize: 512` should work [I], not tested.

### Forecast API (point data) [V]

- `https://my.meteoblue.com/packages/clouds-3h?lat=47.1&lon=8.6&apikey=…`. Packages can be
  joined with commas (`/packages/clouds-3h,basic-3h`).
- The `clouds` package gives: `totalcloudcover`, `lowclouds`, `midclouds`, `highclouds`,
  `sunshinetime`, `fog_probability`, `visibility`.
- Free Weather API: "free for one year, including 10 million credits". `clouds-3h` costs
  8,000 credits a call, so the year holds about 1,250 calls (about 3 a day) [I].
- Free steps for clouds: 3 h, 6 h and day. Hourly is not free. Forecast length: 7 days.
- Terms 9.05: "a clearly visible reference to METEOBLUE has to be displayed close to the
  METEOBLUE DATA" (https://business.meteoblue.com/terms-conditions).

## OpenWeather in detail [V]

- Weather Maps 1.0 is in the Free plan ("60 API calls/minute, 1,000,000 calls/month").
  The docs have no time parameter and the plan table calls it "Weather maps API - Current".
  LightKit's `LocationPicker.vue` already draws these tiles with the key from the settings.
- Weather Maps 2.0: `date` is "Date and time of (Unix time, UTC)", "rounded to the previous
  3-hour interval", "any date and time within the next 10 days". Not in Free or Startup.
  Developer plan: 140 GBP a month on the markdown page, 160 EUR on the rendered page.
- New: Weather Maps 3.0, a MapLibre based SDK, 235 EUR a month. Not of use here.
- 5 day / 3 hour forecast is free: `list[].clouds.all` is the cloud cover in percent.
  LightKit already loads this forecast for the Solar Planner.
- One Call is now version 4.0 (3.0 is deprecated): 1,000 free calls a day, as a separate
  subscription. Not needed.
- Credit on the Free plan: "Weather data provided by OpenWeather", a link and the logo.

## Open-Meteo in detail [V]

- Hourly, 16 days (384 steps), no key, CORS `*`. One request can hold many coordinates.
- Fields of use: `cloud_cover_low`, `cloud_cover`, `cloud_cover_mid`, `cloud_cover_high`,
  `direct_radiation`, `sunshine_duration`, `visibility`, `is_day`.
- Terms: under 10,000 calls a day, 5,000 an hour, 600 a minute, 300,000 a month;
  non-commercial; CC BY 4.0 (https://open-meteo.com/en/terms).
- There is an Open-Meteo map layer (`@openmeteo/weather-map-layer`), but it is for MapLibre
  only and its README says "not yet fully production-ready". Do not use it.

## Not verified

- A real meteoblue tile or time answer (no key was used): the exact time list, 256 px
  tiles, and how the tiles look in OpenLayers.
- What a meteoblue free key does after its year ends.
- That OpenWeather `clouds_new` is "now only": this rests on the plan label and the missing
  time parameter, not on one clear sentence.
- If Open-Meteo counts its daily limit per visitor address for browser calls [I].
- The EUMETSAT and NASA terms for use inside a public app.
