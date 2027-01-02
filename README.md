# shawnatwsu.github.io

Shawn Preston's personal site: weather, climate and GIS projects. Some of it was thesis work at WSU, some was done with NOAA, and some is just for fun.

https://shawnatwsu.github.io

It is not run or endorsed by NOAA, NASA, USGS or any other agency named here. Nothing on it is an official forecast or warning. For those, use [weather.gov](https://www.weather.gov).

## Pages

| Address | What it is |
| --- | --- |
| `/` | The Storm Train rolling by with the newest events, over a live globe that shows only what is going on now |
| `/#work` | The other half: 16 projects as pictures circling the Earth. Spin the ring, or go straight to one with its name, such as `/#apples` |
| `/storm-train/` | Storm Train, a live globe of the planet's clouds, storms, atmospheric rivers, temperature, wind, rivers, mountain snow and alerts |
| `/storm-train/#week` | The week around the world: that week's events on the globe and on the train, one after the other with "Play the week", and every earlier week of the year |
| `/storm-train/#2026` | The 2026 film, made on 31 December 2026: 15 minutes, one chapter per month, with replays recorded from Storm Train itself next to real footage from the storms. The "Full 2026 film, 15 min" button plays it on the home page. A two-minute version sits in the same window. See [The 2026 movie](#the-2026-movie) |
| `/storm-train/film.html` | Where every number, quote and clip in the film comes from |
| `/atmospheric-symphony/` | Atmospheric Symphony, live weather played as music |
| `/research.html` | An apple's year, 50 climate model runs and 21 cities, from the WSU thesis and the work with NOAA |
| `/portfolio.html` | Clips of the maps that move, and a table of still maps to push around and zoom into |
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
| The train and the glowing rings | The storm watcher's list (below): NOAA, the National Weather Service, GDACS and the weather satellites | What is going on now, then what ended in the last three days (seven in a quiet spell), and El Niño while it lasts |
| Earthquakes, when NEXUS is picked | [USGS](https://earthquake.usgs.gov/earthquakes/feed/) | Magnitude 2.5 and up, last 24 hours |
| Fires, when WildfireIQ is picked | [NASA EONET](https://eonet.gsfc.nasa.gov/) | Open wildfires, last 20 days, planned burns included |
| Borders | [US Census Bureau](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html), [Natural Earth](https://github.com/nvkelso/natural-earth-vector) | Fixed |

Good to know:

- The time shown for the GOES picture is when NOAA posted it, some minutes after it was taken.
- At night, GOES GeoColor shows clouds in infrared over a fixed picture of city lights.
- The line between day and night is worked out from the clock on the visitor's device. The night side of the satellite pictures is dimmed by the same line, because GeoColor draws night clouds bright.
- A page left open looks for a newer GOES picture every 10 minutes.
- Borders are the same set as on Storm Train: thin gray state lines and a full white outline for every country, made with one script.
- **The train.** `public/storm-train/train.js` builds it here and on Storm Train. Each car is one event. The small storm above it is a cut from the event's own satellite clip, heat map, surveyed tornado paths or ocean map, 20 pictures of 176 by 114. "New" means it started in the last day and a half. When a car reaches the front, the globe turns to that event. It stops for reduced motion, under the mouse, and with its own button.
- A dot marks where a project's work took place. Projects that cover the whole country or the whole world have no dot.

## The projects and their data

| Project | When | Data | Code |
| --- | --- | --- | --- |
| Storm Train | December 2026 | NOAA, National Weather Service, USDA, GDACS. Full list under Sources on its page | `public/storm-train/` |
| Emberward | July 2026 | NASA GISTEMP, ERA5 and four more temperature records | [emberward](https://github.com/shawnatwsu/emberward) |
| Atmospheric Symphony | February 2026 | Open-Meteo | `public/atmospheric-symphony/` |
| Cascadia | June 2026 | USGS, NOAA, gridMET, NASA FIRMS, US Census | [cascadia](https://github.com/shawnatwsu/cascadia) |
| WildfireIQ | February 2026 | Open-Meteo, NASA EONET, National Weather Service | [wildfireiq](https://github.com/shawnatwsu/wildfireiq) |
| NEXUS | February 2026 | USGS, NASA EONET | [nexus-hazard](https://github.com/shawnatwsu/nexus-hazard) |
| HazardApp | 2025 | NASA FIRMS, National Weather Service, Open-Meteo | [HazardApp](https://github.com/shawnatwsu/HazardApp) |
| Kerr County flood | July 2025 | gridMET, CoCoRaHS rain gauges through [ACIS](https://www.rcc-acis.org/) | Not online |
| July 2024 heat, US and Oregon | July 2024, redone December 2026 | [NOAA nClimGrid-Daily](https://doi.org/10.25921/c4gt-r169), [NOAA Climate at a Glance](https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/), weather stations through [ACIS](https://www.rcc-acis.org/) | Not online |
| March heat, Pacific Northwest | March 2025 | gridMET | [MarchHeatPNW](https://github.com/shawnatwsu/MarchHeatPNW) |
| South Carolina wildfires | Spring 2025 | Sentinel-2, VIIRS | [airquality](https://github.com/shawnatwsu/airquality) |
| City heat and night lights | 2025 | Landsat 8, VIIRS | [NOAA-PATHWAY-PROJECT-2025_UHI](https://github.com/shawnatwsu/NOAA-PATHWAY-PROJECT-2025_UHI) |
| Climate risk for US apples | 2024 | gridMET | [Changing-Climate-Risks…](https://github.com/shawnatwsu/Changing-Climate-Risks-for-High-Value-Tree-Fruit-Production-across-the-United-States) |
| Fifty hot futures | 2024, redrawn December 2026 | CESM2 Large Ensemble | [Projected-Changes…](https://github.com/shawnatwsu/Projected-Changes-in-Climate-Conditions-Affecting-U.S.-Apple-Production-Using-Large-Ensembles) |
| Texas winter storm | February 2021 | NASA Black Marble (VIIRS). County poverty rates for 2021 from the [USDA Economic Research Service](https://www.ers.usda.gov/data-products/county-level-data-sets), which takes them from the Census Bureau (SAIPE) | [2021_Texas_Storm](https://github.com/shawnatwsu/2021_Texas_Storm) |
| Every Earth Day since 1948 | April 2025 | NCEP/NCAR Reanalysis | [earthday2025](https://github.com/shawnatwsu/earthday2025) |
| Greenhouse Invaders | 2021 | None, it is a game | [Greenhouse-Invaders](https://github.com/shawnatwsu/Greenhouse-Invaders) |

## Storm Train

`public/storm-train/` is plain HTML and JavaScript that runs as it is, with nothing to build. Each view says whether it is observed or from a computer model, and links its source. The atmospheric river levels are the page's own calculation, not an official rating.

- **Atmospheric rivers.** The moisture map is worked out in the browser (`GFS.flow` in `gfs.js`) from GFS humidity and wind at six heights, one map every 12 hours. Tested on 29 December 2026 against 17 heights: usually within 5%. The 14 coast places use eight heights from Open-Meteo.
- **How sure?** Air pressure spread of the 31 GEFS runs, straight from NOAA. Rain and pressure of each run at one place come from Open-Meteo. NOAA's spread matched the 31 separate runs at five test places.
- **Snow.** About 890 USDA SNOTEL stations. On 29 December 2026 the water in the snow matched the USDA's own daily report at all 180 stations compared in Washington, Oregon and California.

 Past winters and their numbers are in `numbers.html`.

## Research page

The findings come from Preston, Rajagopalan, Yourek, Kalcsits and Singh (2024), *Environmental Research Letters* 19, 124092, [doi.org/10.1088/1748-9326/ad90f4](https://doi.org/10.1088/1748-9326/ad90f4). The page has three parts, and `src/research.json` holds their data.

- **An apple's year.** The arcs are the months the study counts for each measure. The maps are its trend maps for 1979 to 2022 in new colors, read from the full-size figure. The county results come from the abstract, and "no clear change" from the study's county charts. No county chart exists for winter chill.
- **50 futures.** The trend in June to August days above 34 °C, 1980 to 2064, in 50 runs of the CESM2 Large Ensemble (SSP3-7.0). It is a model, not a forecast.
- **21 hot cities.** Ground temperature from Landsat 8, compared with green land nearby. The discs are read from the poster, about 12 miles across, summer 2023. A few squares at the edges of color steps can be one step off. The bars are the poster's regional averages for June to September, 2017 to 2023.

An older figure, `CESM2-LE Impacts on Apples.png`, was taken off in December 2026. Its 50 small maps sat up to 4 degrees too far south, two of its charts showed far more growing warmth than a season has, and its count for 2031 to 2060 seems to cover 34 summers instead of 30.

The clips on the Maps and About pages are recordings of the projects themselves, in `public/media/clips/`.

The Earth on the About page is the newest full-disk picture from NOAA's GOES-West satellite.

## Kerr County flood maps

Corrected in December 2026. The first version had rainfall rates in inches per hour that were only the day's total times 0.6 or 0.7, an "above normal" chart that used a typed-in 0.8 inches, a chart of standard deviations, and a "7-day" total that covered six days. The first three are gone and the last is relabeled. The worst rain fell overnight into July 4, and gridMET counts it under July 3.

## South Carolina wildfire map

The text on the first version said the two maps showed "strong agreement". That was never measured in any code that could be found, so the words were taken off in December 2026. The maps are unchanged.

## Earth Day animation

The first version had a "global mean" chart beside the globe. It averaged every grid point equally, which counts the poles too much, so it was taken off in December 2026. The globe is unchanged: each April 22 compared with the 1981 to 2010 average for that date.

## Where the globes start

Both globes open over the visitor's part of the world. `public/storm-train/zones.js` turns the device's time zone into a rough spot (whole degrees, from the public domain [IANA time zone database](https://www.iana.org/time-zones)). There is no IP lookup and no location prompt, and nothing is sent anywhere. Visitors around the northeast Pacific open Storm Train on its storm map instead, and most of North America keeps the home page view with the project pins. "Recenter" goes back to the start with north on top.

## July 2024 heat maps

The first version ran on a temperature file that was too cool: it gave Miami 17 days above 86 °F, and the airport measured 31. A third picture from that file, `July 2024 Heat Exposure Anomaly.png`, was taken off. This version counts the days in NOAA's nClimGrid-Daily, a grid of about 5 km built from weather stations. NOAA ends each day in the early morning, so its July covers the highs of June 30 to July 30. "Usual" is each county's July average for 1991 to 2020. The city counts are station measurements for July 1 to 31.

Checked against NOAA's published July 2024 average highs: Oregon 87.6 °F here and 87.7 °F there, the lower 48 states 88.4 °F here and 88.5 °F there.

## Atmospheric Symphony

`public/atmospheric-symphony/` is one HTML file. It asks [Open-Meteo](https://open-meteo.com/) for the weather now in the chosen city and makes the music in the browser:

- Below 50 °F the chords turn minor
- Low pressure lowers the notes
- Clouds muffle the sound
- Humid air adds hiss
- Wind speeds up the notes in the Ambient and Cinematic modes

If the weather does not load, it says so and nothing plays.

## The storm watcher

`.github/workflows/storms.yml` runs `storms/watch.py` every six hours. It needs no keys and no server.

| Step | What happens |
| --- | --- |
| Look | Cyclones GDACS rated Orange or Red, or that reached Category 4 (113 knots); every Atlantic hurricane, and Atlantic storms that crossed a coast at 34 knots or more; floods rated Red; flash floods in the United States, when the National Weather Service declares a flash flood emergency or has flash flood warnings out inside the Weather Prediction Center's highest risk area (`storms/flash.py`); and winter storms at 960 mb or lower on the West Coast's side of the Pacific (945 mb or lower elsewhere north of the tropics), found on GFS maps by `storms/lows.mjs` |
| Land | `storms/alarms.py`: a wind, rain or snow storm, or a cold wave, when two neighboring states or countries have warnings of the highest level out at the same time, or six have severe ones. "Neighboring" is measured from middle to middle: 700 km for states, 900 km for countries. The United States are read from the Iowa State University archive of blizzard, ice storm, winter storm, high wind and extreme cold warnings, and need two six-hourly checks. Other countries come from the World Meteorological Organization's list of the moment, so they are known only since 31 December 2026, and the largest ones (Russia, China, Canada, Brazil, Australia, India, Kazakhstan, Argentina) get no storm of their own because the list doesn't say where in the country a warning is. `storms/coast.mjs` looks for a low off the East Coast on GFS maps; a winter storm with one for at least half of its time is called a nor'easter |
| Pings | The same file writes `now.json`: every country or US state with severe or extreme warnings at this moment (World Meteorological Organization, India's National Disaster Management Authority, National Weather Service), and GDACS droughts, floods and fires from Orange up. Only the WMO's `/json/` folder is read, because its robots.txt closes the newer one. The page hides a list older than 14 hours and warnings past their end |
| Tornadoes | `storms/twisters.py` reads the Weather Service's surveyed paths (Damage Assessment Toolkit, preliminary) for the last 200 days, because surveys get corrected. A day is listed with 30 or more tornadoes, an EF4 or EF5, three or more killed, or 20 or more injured. All paths of the year go in `twisters.json` |
| Heat waves | `storms/heat.py` reads the Climate Prediction Center's daily maps of the high and how far it was above normal. It lists a week at least 6 °C above normal and 32 °C over an area the size of Alaska, or 4.5 °C above and 40 °C over an area the size of California, where at least 20 stations back it up. Each one becomes one small picture, `heat-….png`: red is degrees above normal, green the day's high, blue marks land |
| US or World | `train.js` decides what belongs to the United States (`us`: warnings, tornadoes and temperatures by state, or a storm at sea that came within 500 miles) and what is recent (`recent`: still going, or over for no more than 30 days, so the list is never empty on the first of a month). The two switches above each list in `storm.js` use them. The list opens with the last 30 days of the whole world; "All" brings back the rest of the year and earlier years. `#warnings-us` opens the warnings with the US switched on |
| The live alert | Not part of the robot. `public/storm-train/alarm.js` runs in the visitor's browser on both globes and asks the National Weather Service every two minutes. A US state gets the red bar for an emergency, a tornado that was seen, more than three tornado warnings, three "considerable" flash flood warnings (or one together with a tornado warning), any flash flood warning inside NOAA's highest flood risk area, or any hurricane, extreme wind, storm surge, tsunami or "destructive" thunderstorm warning. No answer for ten minutes: the bar goes. `src/home/siren.js` is the card with the warnings, what to do, and their outlines on the globe; `/#alert` opens it. Outside the US there is no feed this fast, so the bar only shows what GDACS rated Red at the last six-hourly check |
| Gauges | `storms/gauges.py` writes `gauges.json` in every run: for each place with a dot, the highest readings of its stations, measured values only. US rain, new snow and snow depth from ACIS, mountain snow depth from SNOTEL, river stages from the National Weather Service, wind and temperature from airport reports (NOAA Aviation Weather Center). Other countries: their own SYNOP land station reports from the Weather Service's gateway, decoded in `decode()`. Fewer than eight rain gauges there: NOAA CPC's daily gauge map, only squares with a gauge in them. Left out: US totals that cover several days, readings no gauge nearby backs up (`backed`), temperatures far off from all neighbors (`like`), and stations whose country none of the five nearest airports shares, because the list has some under the wrong country (268 rows were taken out of `stations.tsv` for that, a few of them only close to a border). Checked on 31 December 2026: 94% of the decoded temperatures within 2 °C of an airport next door, and rain close to NOAA's map of the same day (typical ratio 1.06) |
| The card of a dot | `src/home/gauges.js`: tiles in the card and a column on the globe for each gauge (`columns` in `earth.js`). "All places with warnings" opens the list in the same card. Nothing leaves the home page |
| Cold waves | The same file, on the maps of the day's low: a week at least 10 °C below normal and at or below freezing over an area the size of Alaska, or at freezing or colder where the normal low is above it, 4.5 °C below normal, over an area the size of California. Only November to March count north of the equator, and May to September south of it. They have the kind `CS`, and their pictures, `cold-….png`, hold the same numbers with the signs turned around. One that `alarms.py` already listed because of its warnings (kind `CW`) is left out |
| Follow | Tracks, winds and pressures from NOAA's IBTrACS (provisional). Newer positions come from GDACS, without a wind |
| El Niño | `storms/ocean.py` reads the Climate Prediction Center's weekly ocean maps (about 160 KB each) and weekly Niño 3.4 list, the official relative index, NOAA's monthly statement, and the newest run of the North American Multi-Model Ensemble. It checks every map against the list, and writes `ocean.png` (one small map per week and per month ahead) and `ocean.json`. Weeks whose map file is empty at NOAA are left as gaps |
| History | `storms/history/picks.json` is a short list picked by hand. `storms/history.py` turns it into `history.json` from the official records (IBTrACS, the Storm Prediction Center's final list, the Climate Prediction Center, GFS). The watcher adds it to its own list and makes the clips. To add one: a line in `picks.json`, then `python storms/history.py <id>` |
| Cut | `storms/clips.py` cuts the storm out of the satellite with the straightest view, one heat picture every half hour for up to five and a half days, and packs two small videos. Only the needed parts of each file are read and nothing raw is kept. A storm still going on is refreshed about twice a day. Every storm and flood on the list gets a clip: one that fails is tried again on every run, and after three failures once a day. If its best satellite has gaps, the next best is used, and last of all NOAA's hourly worldwide picture |
| Little pictures | `storms/little.py` makes the small moving picture above each car, about 50 KB each, from the finished clip or map. If that fails, the run goes on without them |
| Publish | The newest set replaces the old one on the `storm-clips` branch, and `pages.yml` puts it on the site |

Satellites: Himawari-9 (Japan Meteorological Agency), GOES-18 and GOES-19 (NOAA), GK2A (Korea Meteorological Administration), and Meteosat over Africa and nearby, once an hour. Meteosat's hourly pictures are free to share under CC BY 4.0 ([EUMETSAT Data Policy, January 2026](https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf), articles 4 to 6): contains modified EUMETSAT Meteosat data 2026. They come as grays, turned into temperatures with a table found by laying them over NOAA's worldwide mosaic (GMGSI).

The clips together stay under 450 MB. Past that, the oldest storms keep only their small clip. GitHub can switch off scheduled runs in a repository that has been quiet for 60 days. It sends an email first, and one click on the Actions page turns them back on.

To try it on a computer: `pip install numpy scipy h5py pillow urllib3 certifi`, have `ffmpeg` and Node, then `python storms/watch.py public/storm-train/clips --only champi`.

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
| `src/home/earth.js` | The globe, and the ring of projects around it |
| `src/home/main.js` | Dots, cards, filters and live feeds |
| `src/projects.js` | The Cascadia, WildfireIQ and NEXUS pages |
| `src/layouts/Shell.astro`, `src/site.css` | The menu, footer and look of every other page |
| `src/research.js`, `src/maps.js`, `src/about.js` | The moving parts of the Research, Maps and About pages, each with its own `.css` |
| `src/viewer.js` | The window for zooming into a map |
| `public/assets/` | Full-size maps and reports |

To add a project, add an entry to `src/home/hub.js`, put a small picture in `public/media/hub/` named after its `id`, a large one in `public/media/big/` if it goes on the Maps page (listed in `src/pages/portfolio.astro`), and add a row to the table above. Check every number and source against the project itself first.

## Built with

[Astro](https://astro.build), [three.js](https://threejs.org) and the [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) typeface from Google Fonts.
- **Map lines.** `lines.js` holds thin state lines and one full outline for every country, built from US Census Bureau and Natural Earth files. Coasts outside the US are listed as pieces of the land in `world.js`, so the line sits on the drawn coast.
- **World.** NOAA's hourly worldwide infrared picture (GMGSI, from nowCOAST) becomes 3D clouds in `earth.js`. The map server stretches each picture, so the page asks it for NOAA's own value at seven points and undoes the stretch. Eight hours at three sizes then agreed with each other. Brightness becomes temperature with NOAA's formula, and temperature becomes height with the GFS model's air. Against NOAA's own GOES-18 cloud heights at 17, 20 and 22 UTC on 29 December 2026: tops at 2 to 4 km were 0.3 km low in the middle case, 4 to 7 km 1.4 km low, 7 to 10 km 2.2 km low, above 10 km 4.3 to 4.5 km low. 45 to 49% of clouds below 2 km show, and 10 to 12% of clear spots show some cloud.
- **Disasters.** Cyclones, floods, wildfires and droughts with their alert levels come from GDACS. Its alerts are automatic and don't replace official warnings.
- **On a phone** the globe sits in the clear middle of the screen, sized to fit. The words and lists stay folded behind one button, "List" or "Details", and close when the globe or an event is tapped.
- **The week.** Weeks run from Sunday to Saturday in universal time. An event counts in every week it touched. A new week with fewer than two events still shows the week before. The sentences are filled in from the list, never written by hand. To add your own words to a week, put them in `notes.json` under the Sunday's date, for example `{"2026-12-27": "…"}`.
- **Biggest storms.** The list and the satellite clips are made by the storm watcher (below). The page reads `clips/storms.json`, and `diary.json` if that is missing. A storm's clip is fetched only when someone taps the storm: about 4 MB on a computer, 1 to 2 MB on a phone. If the connection drops, the page tries up to five times and carries on where it stopped. The video wakes up again after the phone was locked, and a page left open reads the list again after 15 minutes. `storm.js` turns each video picture into cloud height, cover and slope on the graphics card and draws 3D clouds from it. Height is an estimate: 6.5 °C per kilometer, counted from 271 + 29 cos² (latitude) kelvin, a usual sea temperature. A cyclone can also be seen on real daily pictures from the NOAA-20 satellite (NOAA-21 where one is missing), read from NASA GIBS, each placed at the pass time of about 1:30 PM local time and moved along the track in between. The pressure map and wind trails use the GFS maps in NOAA's public archive. New Red events since the last list are read from GDACS when the page opens.

## The 2026 movie

**The film** runs 14 minutes 59 seconds. It is cut into twelve files, one per month (1280 by 720, 191 MB together), on their own branch, `film-2026`. `pages.yml` adds them to the site when it is built, so this branch stays small. `public/storm-train/film.js` is the player: one month after another in the same video element, a button for each month, and up to four new tries if the connection drops. Sound is on, unless the browser only allows a silent start. Every source is on [film.html](https://shawnatwsu.github.io/storm-train/film.html).

The scientists in it are short written quotes from NASA and NOAA pages. Nobody quoted or credited has endorsed the film. The captions say that El Niño tilts the odds and is not shown to have caused any single storm.

To play the film on your own computer, build the site and copy the branch's files into `dist/storm-train/film/`.

**The two-minute version** is `public/storm-train/2026.mp4`. The rest of this section is about that one.

The space scenes are Storm Train's own replays, recorded frame by frame. The ground scenes are real footage, cut, steadied and slightly darkened. The small globe shows where each clip was filmed, with that storm's satellite or radar picture from the same day. The clip from the Hoh River has no storm picture beside it, because Storm Train has no replay for that day.

| In the movie | Filmed | Source and licence |
| --- | --- | --- |
| Rota and Saipan after Typhoon Sinlaku | April 16, 2026 | U.S. Coast Guard video, courtesy Air Station Barbers Point: [Rota](https://www.dvidshub.net/video/1002994/us-coast-guard-conducts-overflights-assess-hazards-damage-following-typhoon-sinlaku), [Saipan](https://www.dvidshub.net/video/1002995/us-coast-guard-conducts-overflights-assess-hazards-damage-following-typhoon-sinlaku). Public domain |
| Tornado at Ringle, Wisconsin | April 17, 2026, 4:50 pm | [WI-Photos, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tornado_Sighted_in_Ringle_Wisconsin_on_April_17_2026.webm). CC0. Rating and damage: [National Weather Service, Green Bay](https://www.weather.gov/grb/041726_tornadoes) |
| Tinian and Guam after Typhoon Bavi | July 7, 2026 | U.S. Coast Guard video: [Tinian](https://www.dvidshub.net/video/1014079/us-coast-guard-hc-130j-hercules-crew-overflies-cnmi-ports-post-super-typhoon-bavi), [Guam](https://www.dvidshub.net/video/1014080/us-coast-guard-hc-130j-hercules-crew-overflies-port-guam-post-super-typhoon-bavi). Public domain |
| Flight into Hurricane Isaias | October 9, 2026 | [U.S. Air Force video by Lt. Col. Mark Withee](https://www.dvidshub.net/video/1026047/into-hurricane-isaias). Public domain |
| Clearing a road in the Florida Panhandle | October 10, 2026 | [Florida National Guard video by 1st Lt. Brandon Miles](https://www.dvidshub.net/video/1026090/airmen-with-florida-air-force-national-guard-conduct-route-clearing-operations-during-hurricane-isaias). Public domain |
| Surf at the mouth of the Hoh River, Washington | November 25, 2026 | [U.S. Army Corps of Engineers video by Travis England](https://www.dvidshub.net/video/1031302/usace-supports-hoh-tribe-emergency-revetment-repairs-b-roll). Public domain |

The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.

The sound is a simple score made with a Python script (sine waves and noise). None of it was recorded in the storms.
