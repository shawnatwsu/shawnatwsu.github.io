/* Every project on the home page. Each line was checked against the project's own page, figure or code.
   pin: where the work took place (longitude, latitude). Work covering a whole country or the whole Earth has no pin. Kept as a record: since 31 December 2026 past work is not marked on the live globe.
   view: longitude, latitude and distance the camera flies to. area: states lit up on the globe. live: feed drawn when picked. */
const gh = 'https://github.com/shawnatwsu/';
export const groups = { air: 'Atmosphere', climate: 'Climate', gis: 'GIS' };

/* Los Angeles to Sioux Falls: the 21 cities in the urban heat project's code. Coordinates: GeoNames. */
export const cities = [[-84.39, 33.75], [-97.74, 30.27], [-116.2, 43.61], [-71.06, 42.36], [-80.84, 35.23], [-87.65, 41.85], [-96.81, 32.78], [-83.05, 42.33], [-95.36, 29.76], [-115.14, 36.17], [-96.67, 40.8], [-118.24, 34.05], [-80.19, 25.77], [-93.26, 44.98], [-74.01, 40.71], [-95.94, 41.26], [-75.16, 39.95], [-112.07, 33.45], [-122.68, 45.52], [-122.33, 47.61], [-96.73, 43.54]];
const us = [-97, 37.5, 3.05], world = [-110, 24, 4.6];

export const projects = [
  { id: 'storm-train', own: true, /* it has its own place on the home page: the train */ group: 'air', name: 'Storm Train', when: 'December 2026', say: 'Watch storms roll in on a live globe, then poke around the wind, temperature, rivers and alerts.', pin: [-140, 46], view: [-138, 44, 2.6],
    links: [['Open the live globe', '/storm-train/'], ['The numbers', '/storm-train/numbers.html']], data: 'NOAA, National Weather Service' },
  { id: 'emberward', group: 'climate', name: 'Emberward', when: 'July 2026', say: '175 years of global temperature, told as a planet slipping out of its orbit.', view: world,
    links: [['Open Emberward', 'https://shawnatwsu.github.io/emberward/'], ['Code', gh + 'emberward']], data: 'NASA GISTEMP, ERA5 and four more temperature records' },
  { id: 'symphony', group: 'air', name: 'Atmospheric Symphony', short: 'Weather as music', when: 'February 2026', say: 'Weather you can hear. Pick a city and its live weather plays as music.', view: world,
    links: [['Listen', '/atmospheric-symphony/']], data: 'Open-Meteo' },
  { id: 'cascadia', group: 'gis', name: 'Cascadia', when: 'June 2026', say: 'Six hazards on one US map, then put to the test to see how well the scores hold up.', view: us, area: 'US',
    links: [['See the project', '/projects/cascadia.html'], ['Test results', '/validation.html'], ['Code', gh + 'cascadia']], data: 'USGS, NOAA, gridMET, NASA FIRMS, US Census' },
  { id: 'wildfireiq', group: 'gis', name: 'WildfireIQ', when: 'February 2026', say: 'Type in any place and see its fire weather, smoke and active fires. It starts in Los Angeles.', pin: [-118.24, 34.05], view: [-112, 37, 2.5], live: 'fires',
    links: [['See the project', '/projects/wildfireiq.html'], ['Open WildfireIQ', 'https://shawnatwsu.github.io/wildfireiq/'], ['Code', gh + 'wildfireiq']], data: 'Open-Meteo, NASA EONET, National Weather Service' },
  { id: 'nexus', group: 'gis', name: 'NEXUS', when: 'February 2026', say: 'Spin the world and see where the ground is shaking, burning, storming or erupting.', view: [-150, 20, 4.6], live: 'quakes',
    links: [['Open NEXUS', 'https://shawnatwsu.github.io/nexus-hazard/'], ['About it', '/projects/nexus.html'], ['Code', gh + 'nexus-hazard']], data: 'USGS, NASA EONET' },
  { id: 'hazardapp', group: 'gis', name: 'HazardApp', when: '2025', say: 'Click anywhere on a US map for wildfires, weather alerts and local conditions.', view: us, area: 'US',
    links: [['Open HazardApp', 'https://shawnatwsu.github.io/HazardApp/'], ['Code', gh + 'HazardApp']], data: 'NASA FIRMS, National Weather Service, Open-Meteo' },
  { id: 'july-heat', group: 'air', name: 'July 2024 heat', when: 'July 2024', say: 'Where it got above 86 °F, and how often. Phoenix, Las Vegas and Miami did it every single day.', pin: [-112.07, 33.45], view: [-99, 37.5, 3], area: 'US',
    links: [['See the US map', '/assets/July%202024%20Heat%20Exposure.png'], ['See Oregon', '/assets/July%202024%20Oregon%20Heat%20Exposure%20Analysis.png']], data: 'NOAA nClimGrid-Daily and weather stations' },
  { id: 'kerr', group: 'air', name: 'Kerr County flood', when: 'July 2025', say: 'The rain behind the July 2025 flood in Kerr County, Texas, beside other years back to 1979.', pin: [-99.35, 30.06], view: [-98, 31.5, 1.95], area: 'TX',
    links: [['See the maps', '/assets/Kerr%20County%20Flood%202025.png'], ['Day by day', '/assets/Kerr%20County%20Flood%202025%20Stats.png']], data: 'gridMET, CoCoRaHS rain gauges' },
  { id: 'march-heat', group: 'air', name: 'March heat, Pacific Northwest', short: 'March heat', when: 'March 2025', say: 'Two very warm March days, the 25th and 26th, beside the 1991 to 2020 average.', pin: [-122.68, 45.52], view: [-119.5, 45, 1.95], area: 'WA OR',
    links: [['See the maps', '/assets/marchpnw.png'], ['Code', gh + 'MarchHeatPNW']], data: 'gridMET' },
  { id: 'sc-fires', group: 'gis', name: 'South Carolina wildfires', short: 'South Carolina fires', when: 'Spring 2025', say: 'Burn severity and plant loss mapped from satellites, February to April 2025.', pin: [-80.9, 33.9], view: [-80.9, 33.6, 1.8], area: 'SC',
    links: [['Read the map (PDF)', '/assets/map1.pdf'], ['Code', gh + 'airquality']], data: 'Sentinel-2, VIIRS' },
  { id: 'urban-heat', group: 'climate', name: 'City heat and night lights', short: 'City heat', when: '2025', from: 'With NOAA', say: 'Cities run hot. This one maps how much hotter the built-up ground in 21 of them gets than green land nearby, summers 2017 to 2023. Made as a student trainee at NOAA.', pin: [-87.65, 41.85], view: us, dots: cities,
    links: [['Look down on them', '/research.html#hot-cities'], ['Read the poster (PDF)', '/assets/UHI_VIIRS.pdf'], ['Code', gh + 'NOAA-PATHWAY-PROJECT-2025_UHI']], data: 'Landsat 8, VIIRS' },
  { id: 'apples', group: 'climate', name: 'Climate risk for US apples', short: 'Apple climate', when: '2024', from: 'WSU thesis', say: 'How winter chill, frost and heat have changed in US apple country, 1979 to 2022, with a close look at three counties.', pin: [-120.74, 46.46], view: [-98, 39.5, 3], dots: [[-120.74, 46.46, 'Yakima, WA'], [-85.55, 43.03, 'Kent, MI'], [-77.05, 43.22, 'Wayne, NY']],
    links: [['Read the study', 'https://doi.org/10.1088/1748-9326/ad90f4'], ['About the research', '/research.html'], ['Code', gh + 'Changing-Climate-Risks-for-High-Value-Tree-Fruit-Production-across-the-United-States']], data: 'gridMET' },
  { id: 'apples-future', group: 'climate', name: 'Fifty hot futures', when: '2024', from: 'WSU thesis', say: 'One climate model, run 50 times. See how fast days above 93 °F pile up in each one. Apples can get sunburned.', view: us, area: 'US',
    links: [['Flip through them', '/research.html#50-futures'], ['See all 50', '/assets/50%20futures%20for%20hot%20days.png'], ['Code', gh + 'Projected-Changes-in-Climate-Conditions-Affecting-U.S.-Apple-Production-Using-Large-Ensembles']], data: 'CESM2 Large Ensemble' },
  { id: 'texas', group: 'air', name: 'Texas winter storm', when: 'February 2021', say: 'Night lights from space before and during the storm, beside county poverty rates.', pin: [-96.81, 32.78], view: [-98.5, 31.5, 1.95], area: 'TX',
    links: [['See the maps', '/assets/texas_storm_panel.png'], ['Code', gh + '2021_Texas_Storm']], data: 'NASA Black Marble (VIIRS), USDA and Census Bureau county poverty rates for 2021' },
  { id: 'earth-day', group: 'climate', name: 'Every Earth Day since 1948', short: 'Every Earth Day', when: 'April 2025', say: 'Press play and watch April 22 run warm and cold, every year from 1948 to 2023.', view: world,
    links: [['Watch it', '/assets/Earth%20Day%202025%20Anomaly.gif'], ['Code', gh + 'earthday2025']], data: 'NCEP/NCAR Reanalysis' },
  { id: 'invaders', group: 'climate', name: 'Greenhouse Invaders', when: '2021', from: 'OSU Hackathon', say: 'Yes, there is a game. A little arcade game about greenhouse gases, made at the OSU Hackathon.', view: world,
    links: [['See it played', '/assets/greenhouse_invaders.gif'], ['Code', gh + 'Greenhouse-Invaders']] }
];
