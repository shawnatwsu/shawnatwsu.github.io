/* The three project pages. Numbers come from each project's own tests and code. */
export const projects = [
  { slug: 'cascadia', name: 'Cascadia', hue: 'gis', tag: 'Hazards', big: 'cascadia', dark: false, alt: 'Six hazard maps of the lower 48 states', summary: 'Six hazards on one US map: flood, earthquake, wildfire, landslide, heat and smoke.',
    how: ['Cascadia lines up public weather, earthquake, fire and population data on the same grid. That makes it easy to see where hazards overlap, and where a lot of people live in the way.', 'It also links hazards that can set each other off, like heat and fire, or fire and smoke.'],
    found: 'I tested the scores on past events, where 0.5 is a coin flip and 1 is perfect. The flood score got 0.715 on 100 floods recorded by the National Weather Service. The wildfire score got 0.71 on 80 fires seen by satellite.',
    limit: 'Daily data can miss flash floods. The tests also don\'t prove that linking the hazards makes the scores better. It\'s an experiment, so use official warnings for real decisions.', data: 'USGS, NOAA, gridMET, NASA FIRMS, US Census', repo: 'cascadia', main: ['See how it was tested', '/validation.html'] },
  { slug: 'wildfireiq', name: 'WildfireIQ', hue: 'gis', tag: 'Fire weather', big: 'wildfireiq', dark: true, alt: 'WildfireIQ showing a fire danger map', summary: 'Type in a place and see its fire weather, smoke and active fires.',
    how: ['WildfireIQ pulls in live weather, air quality, fires and red flag warnings, all in your browser. A small neural network turns the weather into one danger score.'],
    found: 'Search for a place to see its danger map, what is driving the score, and the weather for the next seven days.',
    limit: 'The score compares conditions. It isn\'t the chance of a fire starting, and it doesn\'t replace official warnings.', data: 'Open-Meteo, NASA EONET, National Weather Service', repo: 'wildfireiq', main: ['Open WildfireIQ', 'https://shawnatwsu.github.io/wildfireiq/'] },
  { slug: 'nexus', name: 'NEXUS', hue: 'gis', tag: 'World hazards', big: 'nexus', dark: true, alt: 'NEXUS globe with hazards around the Pacific', summary: 'Spin the world and see its earthquakes, fires, storms and volcanoes.',
    how: ['NEXUS puts USGS earthquakes and NASA\'s list of natural events on one globe, and checks for new ones every five minutes.'],
    found: 'Turn the globe and filter by hazard. Each point shows where it came from and when it happened.',
    limit: 'It only shows what USGS and NASA have listed so far, so some events are late or missing.', data: 'USGS, NASA EONET', repo: 'nexus-hazard', main: ['Open NEXUS', 'https://shawnatwsu.github.io/nexus-hazard/'] }
];
