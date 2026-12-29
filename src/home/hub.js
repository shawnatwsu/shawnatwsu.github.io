/* Every project on the home page. Each line was checked against the project's own page, figure or code.
   pin: where the work took place (longitude, latitude). Work covering a whole country or the whole Earth has no pin.
   view: longitude, latitude and distance the camera flies to. area: states lit up on the globe. live: feed drawn when picked. */
const gh = 'https://github.com/shawnatwsu/';
export const groups = { air: 'Atmosphere', climate: 'Climate', gis: 'GIS' };

/* Los Angeles to Sioux Falls: the 21 cities in the urban heat project's code. Coordinates: GeoNames. */
export const cities = [[-84.39, 33.75], [-97.74, 30.27], [-116.2, 43.61], [-71.06, 42.36], [-80.84, 35.23], [-87.65, 41.85], [-96.81, 32.78], [-83.05, 42.33], [-95.36, 29.76], [-115.14, 36.17], [-96.67, 40.8], [-118.24, 34.05], [-80.19, 25.77], [-93.26, 44.98], [-74.01, 40.71], [-95.94, 41.26], [-75.16, 39.95], [-112.07, 33.45], [-122.68, 45.52], [-122.33, 47.61], [-96.73, 43.54]];
const us = [-97, 37.5, 3.05], world = [-110, 24, 4.6];

export const projects = [
  { id: 'storm-train', group: 'air', name: 'Storm Train', when: 'December 2026', say: 'The weather on one live globe: storms, temperature, wind, rivers and alerts.', pin: [-140, 46], view: [-138, 44, 2.6],
    links: [['Open the live globe', '/storm-train/'], ['The numbers', '/storm-train/numbers.html']], data: 'NOAA, National Weather Service' },
  { id: 'emberward', group: 'climate', name: 'Emberward', when: 'July 2026', say: '175 years of global temperature, drawn as a planet leaving its orbit.', view: world,
    links: [['Open Emberward', 'https://shawnatwsu.github.io/emberward/'], ['Code', gh + 'emberward']], data: 'NASA GISTEMP, ERA5 and four more temperature records' },
  { id: 'cascadia', group: 'gis', name: 'Cascadia', when: 'June 2026', say: 'Six hazards on one US map, and how well the scores hold up when tested.', view: us, area: 'US',
    links: [['See the project', '/projects/cascadia.html'], ['Test results', '/validation.html'], ['Code', gh + 'cascadia']], data: 'USGS, NOAA, gridMET, NASA FIRMS, US Census' },
  { id: 'wildfireiq', group: 'gis', name: 'WildfireIQ', when: 'February 2026', say: 'Fire weather, smoke and active fires for any place you search. It opens on Los Angeles.', pin: [-118.24, 34.05], view: [-112, 37, 2.5], live: 'fires',
    links: [['See the project', '/projects/wildfireiq.html'], ['Open WildfireIQ', 'https://shawnatwsu.github.io/wildfireiq/'], ['Code', gh + 'wildfireiq']], data: 'Open-Meteo, NASA EONET, National Weather Service' },
  { id: 'nexus', group: 'gis', name: 'NEXUS', when: 'February 2026', say: 'Earthquakes, fires, storms and volcanoes around the world on one globe.', view: [-150, 20, 4.6], live: 'quakes',
    links: [['Open NEXUS', 'https://shawnatwsu.github.io/nexus-hazard/'], ['About it', '/projects/nexus.html'], ['Code', gh + 'nexus-hazard']], data: 'USGS, NASA EONET' },
  { id: 'hazardapp', group: 'gis', name: 'HazardApp', when: '2025', say: 'Wildfires, weather alerts and local conditions on a US map you can click.', view: us, area: 'US',
    links: [['Open HazardApp', 'https://shawnatwsu.github.io/HazardApp/'], ['Code', gh + 'HazardApp']], data: 'NASA FIRMS, National Weather Service, Open-Meteo' },
  { id: 'kerr', group: 'air', name: 'Kerr County flood', when: 'July 2025', say: 'The rain of 3 July 2025 in Kerr County, Texas, beside the years 1979 to 2024.', pin: [-99.35, 30.06], view: [-98, 31.5, 1.95], area: 'TX',
    links: [['See the maps', '/assets/Kerr%20County%20Flood%202025.png'], ['Day by day', '/assets/Kerr%20County%20Flood%202025%20Stats.png']], data: 'gridMET' },
  { id: 'march-heat', group: 'air', name: 'March heat, Pacific Northwest', short: 'March heat', when: 'March 2025', say: 'Two warm days, 25 and 26 March 2025, beside the 1991 to 2020 average.', pin: [-122.68, 45.52], view: [-119.5, 45, 1.95], area: 'WA OR',
    links: [['See the maps', '/assets/marchpnw.png'], ['Code', gh + 'MarchHeatPNW']], data: 'gridMET' },
  { id: 'sc-fires', group: 'gis', name: 'South Carolina wildfires', short: 'South Carolina fires', when: 'Spring 2025', say: 'Burn severity and plant loss mapped from satellites, February to April 2025.', pin: [-80.9, 33.9], view: [-80.9, 33.6, 1.8], area: 'SC',
    links: [['Read the map (PDF)', '/assets/map1.pdf'], ['Code', gh + 'airquality']], data: 'Sentinel-2, VIIRS' },
  { id: 'urban-heat', group: 'climate', name: 'City heat and night lights', short: 'City heat', when: '2025', say: 'How much hotter 21 US cities get than the land around them, summers 2017 to 2023. A student trainee project at NOAA.', pin: [-87.65, 41.85], view: us, dots: cities,
    links: [['Read the poster (PDF)', '/assets/UHI_VIIRS.pdf'], ['Code', gh + 'NOAA-PATHWAY-PROJECT-2025_UHI']], data: 'Landsat 8, VIIRS' },
  { id: 'apples', group: 'climate', name: 'Climate risk for US apples', short: 'Apple climate', when: '2024', say: 'Winter chill, frost and heat in US apple country, 1979 to 2022, with a close look at three counties.', pin: [-120.74, 46.46], view: [-98, 39.5, 3], dots: [[-120.74, 46.46, 'Yakima, WA'], [-85.55, 43.03, 'Kent, MI'], [-77.05, 43.22, 'Wayne, NY']],
    links: [['Read the study', 'https://www.researchgate.net/publication/385719286_Changing_climate_risks_for_high-value_tree_fruit_production_across_the_United_States'], ['About the research', '/research.html'], ['Code', gh + 'Changing-Climate-Risks-for-High-Value-Tree-Fruit-Production-across-the-United-States']], data: 'gridMET' },
  { id: 'apples-future', group: 'climate', name: 'US apples, 2031 to 2060', when: '2024', say: 'Fifty runs of the CESM2 climate model, 2031 to 2060 beside 1991 to 2020.', view: us, area: 'US',
    links: [['About the research', '/research.html'], ['See the figures', '/assets/CESM2-LE%20Impacts%20on%20Apples.png'], ['Code', gh + 'Projected-Changes-in-Climate-Conditions-Affecting-U.S.-Apple-Production-Using-Large-Ensembles']], data: 'CESM2 Large Ensemble, gridMET' },
  { id: 'july-heat', group: 'air', name: 'July 2024 heat', when: 'July 2024', say: 'Days above 86 °F across the lower 48 states. Phoenix and Las Vegas had all 31.', pin: [-112.07, 33.45], view: [-99, 37.5, 3], area: 'US',
    links: [['See the maps', '/assets/July%202024%20Heat%20Exposure.png'], ['Beside normal', '/assets/July%202024%20Heat%20Exposure%20Anomaly.png']], data: 'not named on the maps' },
  { id: 'texas', group: 'air', name: 'Texas winter storm', when: 'February 2021', say: 'Night lights from space before and during the storm, beside county poverty rates.', pin: [-96.81, 32.78], view: [-98.5, 31.5, 1.95], area: 'TX',
    links: [['See the maps', '/assets/texas_storm_panel.png'], ['Code', gh + '2021_Texas_Storm']], data: 'NASA Black Marble (VIIRS), county poverty rates for 2021' },
  { id: 'earth-day', group: 'climate', name: 'Every Earth Day since 1948', short: 'Every Earth Day', when: 'April 2025', say: 'Air temperature around the world each 22 April, 1948 to 2023.', view: world,
    links: [['Watch it', '/assets/Earth%20Day%202025%20Anomaly.gif'], ['Code', gh + 'earthday2025']], data: 'NCEP/NCAR Reanalysis' },
  { id: 'invaders', group: 'climate', name: 'Greenhouse Invaders', when: '2021', say: 'A small arcade game about greenhouse gases, made at the OSU Hackathon.', view: world,
    links: [['See it played', '/assets/greenhouse_invaders.gif'], ['Code', gh + 'Greenhouse-Invaders']] }
];
