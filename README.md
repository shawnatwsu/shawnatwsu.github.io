# shawnatwsu.github.io

Shawn Preston's personal site: climate, weather and GIS projects. It is a hobby site, plus some research from school.

https://shawnatwsu.github.io

It is not run or endorsed by NOAA, NASA, USGS or any other agency named here. Nothing on it is an official forecast or warning. For those, use [weather.gov](https://www.weather.gov).

## Pages

| Address | What it is |
| --- | --- |
| `/` | A live globe with 16 projects to pick from |
| `/storm-train/` | Storm Train, a live globe of storms, temperature, wind, rivers and alerts |
| `/research.html` | The two apple climate studies |
| `/portfolio.html` | Maps |
| `/projects/*.html`, `/validation.html` | Cascadia, WildfireIQ and NEXUS, and how Cascadia was tested |
| `/about.html` | About |

## The home page

The visitor's own browser fetches the pictures and feeds. There is no server, and no keys are needed. If one source is down, the rest still loads.

| What you see | Source | Which one is shown |
| --- | --- | --- |
| Clouds over the Americas and the Pacific | [NOAA GOES-East and GOES-West](https://www.star.nesdis.noaa.gov/goes/), GeoColor | The newest when the page opens |
| Clouds over the rest of the world | NOAA-20 VIIRS, through [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/) | Yesterday's |
| Land and sea where there is no picture | NASA Blue Marble, through GIBS | A fixed, cloud-free map |
| City lights | NASA Black Marble, through GIBS | A fixed map from 2016 |
| Earthquakes, when NEXUS is picked | [USGS](https://earthquake.usgs.gov/earthquakes/feed/) | Magnitude 2.5 and up, last 24 hours |
| Fires, when WildfireIQ is picked | [NASA EONET](https://eonet.gsfc.nasa.gov/) | Open wildfires, last 20 days, planned burns included |
| Borders | [US Census Bureau](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html), [Natural Earth](https://github.com/nvkelso/natural-earth-vector) | Fixed |

Good to know:

- The time shown for the GOES picture is when NOAA posted it, some minutes after it was taken.
- At night, GOES GeoColor shows clouds in infrared over a fixed picture of city lights.
- The line between day and night is worked out from the clock on the visitor's device.
- A dot marks where a project's work took place. Projects that cover the whole country or the whole world have no dot.

## The projects and their data

| Project | When | Data | Code |
| --- | --- | --- | --- |
| Storm Train | December 2026 | NOAA, National Weather Service. Full list under Sources on its page | `public/storm-train/` |
| Emberward | July 2026 | NASA GISTEMP, ERA5 and four more temperature records | [emberward](https://github.com/shawnatwsu/emberward) |
| Cascadia | June 2026 | USGS, NOAA, gridMET, NASA FIRMS, US Census | [cascadia](https://github.com/shawnatwsu/cascadia) |
| WildfireIQ | February 2026 | Open-Meteo, NASA EONET, National Weather Service | [wildfireiq](https://github.com/shawnatwsu/wildfireiq) |
| NEXUS | February 2026 | USGS, NASA EONET | [nexus-hazard](https://github.com/shawnatwsu/nexus-hazard) |
| HazardApp | 2025 | NASA FIRMS, National Weather Service, Open-Meteo | [HazardApp](https://github.com/shawnatwsu/HazardApp) |
| Kerr County flood | July 2025 | gridMET | Not online |
| March heat, Pacific Northwest | March 2025 | gridMET | [MarchHeatPNW](https://github.com/shawnatwsu/MarchHeatPNW) |
| South Carolina wildfires | Spring 2025 | Sentinel-2, VIIRS | [airquality](https://github.com/shawnatwsu/airquality) |
| City heat and night lights | 2025 | Landsat 8, VIIRS | [NOAA-PATHWAY-PROJECT-2025_UHI](https://github.com/shawnatwsu/NOAA-PATHWAY-PROJECT-2025_UHI) |
| Climate risk for US apples | 2024 | gridMET | [Changing-Climate-Risks…](https://github.com/shawnatwsu/Changing-Climate-Risks-for-High-Value-Tree-Fruit-Production-across-the-United-States) |
| US apples, 2031 to 2060 | 2024 | CESM2 Large Ensemble, gridMET | [Projected-Changes…](https://github.com/shawnatwsu/Projected-Changes-in-Climate-Conditions-Affecting-U.S.-Apple-Production-Using-Large-Ensembles) |
| July 2024 heat | July 2024 | Not named on the maps | Not online |
| Texas winter storm | February 2021 | NASA Black Marble (VIIRS), county poverty rates for 2021. The code names the poverty file but not where it came from | [2021_Texas_Storm](https://github.com/shawnatwsu/2021_Texas_Storm) |
| Every Earth Day since 1948 | April 2025 | NCEP/NCAR Reanalysis | [earthday2025](https://github.com/shawnatwsu/earthday2025) |
| Greenhouse Invaders | 2021 | None, it is a game | [Greenhouse-Invaders](https://github.com/shawnatwsu/Greenhouse-Invaders) |

## Storm Train

`public/storm-train/` is plain HTML and JavaScript that runs as it is, with nothing to build. Each view says whether it is observed or from a computer model, and links its source. The atmospheric river levels are the page's own calculation, not an official rating. Past winters and their numbers are in `numbers.html`.

## Working on it

Needs Node 22.

```
npm ci
npm run dev
npm run build
```

`npm run dev` opens a local copy. `npm run build` writes the finished site to `dist/`. Anything pushed to `main` is built and published by GitHub Actions.

| Where | What |
| --- | --- |
| `src/pages/index.astro` | The home page |
| `src/home/hub.js` | The project list: words, links, data and where the globe turns to |
| `src/home/earth.js` | The globe |
| `src/home/main.js` | Dots, cards, filters and live feeds |
| `src/projects.js` | The Cascadia, WildfireIQ and NEXUS pages |
| `src/gallery.json` | The maps on `/portfolio.html` |
| `public/assets/` | Full-size maps and reports |

To add a project, add an entry to `src/home/hub.js`, put a small picture in `public/media/hub/` named after its `id`, and add a row to the table above. Check every number and source against the project itself first.

## Built with

[Astro](https://astro.build), [three.js](https://threejs.org) and the [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) typeface from Google Fonts.
