// ---------------------------------------------------------------- Galleria: the easter-egg game
// The ⚙ button opens the Galleria. Every easter egg starts as a black silhouette with a question mark,
// its name blanked out and a clue underneath; typing the right name in the search bar finds it: the
// drawing glows, a pop-up appears in the corner, and its card in the Galleria shows the pixel art next
// to the real thing (web/gallery/, credits in data/gallery.js) with its story. Achievements reward
// exploring the rest of the page. Progress lives only in this browser (localStorage).
const EGGS = [
  { id: 'sun', name: 'Solar System', kind: 'sun', ref: 'solar-system-montage', query: 'Solar System', toast: 'HOME SWEET HOME',
    clue: 'Eight worlds circle me, and on one of them, someone is reading this.',
    story: 'The Sun and its planets formed about 4.6 billion years ago from a collapsing cloud of gas and dust. It is the only system we know of with life, and the only one Kepler could never see: its view looked away from home.' },
  { id: 'pluto', name: 'Pluto', kind: 'dwarf', ref: 'pluto', query: 'Pluto', toast: 'DWARF PLANET DISCOVERED',
    clue: 'A planet for 76 years, then demoted. I still wear a heart.',
    story: 'Clyde Tombaugh found Pluto in 1930 at Lowell Observatory by comparing photographs night after night. In 2006 the IAU made it a dwarf planet. In July 2015 New Horizons flew past and found mountains of water ice and a heart-shaped plain of nitrogen ice, Tombaugh Regio.' },
  { id: 'ceres', name: 'Ceres', kind: 'dwarf', ref: 'ceres', query: 'Ceres', toast: 'QUEEN OF THE BELT',
    clue: 'Found on New Year\'s Day 1801 and called a planet, then an asteroid, now something in between. I live among the rocks between Mars and Jupiter.',
    story: 'Giuseppe Piazzi found Ceres on 1 January 1801. About 940 km across, it is the largest object in the asteroid belt. NASA\'s Dawn orbited it from 2015 to 2018 and found that the bright spots in Occator crater are salts left by briny water seeping up from below.' },
  { id: 'haumea', name: 'Haumea', kind: 'dwarf', ref: null, query: 'Haumea', toast: 'SPINNING EGG',
    clue: 'I spin so fast that I\'ve been stretched into an egg, and I wear a ring.',
    story: 'Haumea turns once every 3.9 hours, so fast that it has stretched into an egg about 2,300 km long. A ring was found around it in 2017, the first around a dwarf planet. Its two moons are named after daughters of the Hawaiian goddess Haumea.',
    link: 'https://science.nasa.gov/dwarf-planets/haumea/', linkLabel: "see NASA's Haumea page" },
  { id: 'makemake', name: 'Makemake', kind: 'dwarf', ref: null, query: 'Makemake', toast: 'EASTER DISCOVERY',
    clue: 'Found just after Easter, I\'m named after a god of the island famous for its giant stone heads.',
    story: 'Mike Brown\'s team found Makemake in 2005, just after Easter, and named it after the creator god of Rapa Nui (Easter Island). Reddish-brown and coated in frozen methane, it is about 1,430 km across. Hubble spotted a small dark moon around it in 2016.',
    link: 'https://science.nasa.gov/dwarf-planets/makemake/', linkLabel: "see NASA's Makemake page" },
  { id: 'eris', name: 'Eris', kind: 'dwarf', ref: 'eris', query: 'Eris', toast: 'GODDESS OF DISCORD',
    clue: 'When I was found, astronomers had to decide what a planet is, and Pluto lost its title.',
    story: 'Found in 2005, Eris is about Pluto\'s size but more massive. A tenth "planet" forced the question, and in 2006 the IAU defined planets for the first time: Pluto, Eris and Ceres became dwarf planets. Its moon Dysnomia is named after the daughter of Eris, the Greek goddess of strife.' },
  { id: 'martian', name: 'Martian Man', kind: 'martian', ref: 'mars-habitat', query: 'Martian Man', toast: 'BOTANIST OF MARS',
    refs: [['martian-gardens', 'MARS SOIL CROPS'], ['acidalia', 'ACIDALIA'], ['pathfinder', 'PATHFINDER'], ['veggie', 'SPACE GARDEN']],
    film: ['https://www.20thcenturystudios.com/movies/the-martian', "the film's Hab and greenhouse: The Martian (20th Century Studios)"],
    clue: 'Left behind on the red planet, I grew potatoes to stay alive. What do you call a man who lives on Mars?',
    story: 'A nod to Andy Weir\'s 2011 novel and the 2015 film. The real science: Martian soil holds toxic perchlorates that a farm would have to wash out, NASA has grown crops in simulated Martian soil, and astronauts first ate space-grown lettuce on the ISS in August 2015. The pictures are NASA\'s, used as references for the pixel farm.' },
  { id: 'kepler', name: 'Kepler', kind: 'kepler', ref: 'kepler', query: 'Kepler', toast: 'PLANET HUNTER AWAKENED',
    clue: 'I stared at one patch of sky for four years. Every pixel on this map is a star I watched. (I may be hiding on the map.)',
    story: 'Launched in March 2009, Kepler watched about 150,000 stars in Cygnus and Lyra for the tiny dips of passing planets. When two of its four reaction wheels failed, engineers balanced it against sunlight for the K2 mission. It ran out of fuel in 2018; its last command, on 15 November, was a "goodnight".' },
  { id: 'iss', name: 'International Space Station', kind: 'craft', art: 'iss', ref: 'iss', query: 'ISS', toast: 'CREW ABOARD',
    clue: 'Sixteen sunrises a day, and people have lived inside me since the year 2000.',
    story: 'Built in orbit from 1998 by the space agencies of the United States, Russia, Europe, Japan and Canada, piece by piece over dozens of launches. Crews have lived aboard without a break since November 2000, and it is big enough to see from the ground with your own eyes.' },
  { id: 'hubble', name: 'Hubble Space Telescope', kind: 'craft', art: 'hubble', ref: 'hubble', query: 'Hubble', toast: 'DEEP FIELD',
    clue: 'Above the air since 1990, I was launched with a blurry mirror, fixed by astronauts, and showed us the age of the universe.',
    story: 'NASA and ESA\'s Hubble Space Telescope was carried up by Space Shuttle Discovery on 24 April 1990. Its mirror turned out to be slightly the wrong shape, and in 1993 astronauts fitted it with corrective optics in orbit. Five servicing missions later, it has taken more than a million observations, from the Hubble Deep Field to the expanding universe.' },
  { id: 'hailmary', name: 'Hail Mary', kind: 'fiction', art: 'hailmary', ref: null, query: 'Hail Mary', toast: 'AMAZE AMAZE AMAZE',
    clue: 'A ship from a story by the author of The Martian, sent to the one nearby star that isn\'t fading. Look near Tau Ceti.',
    story: 'A nod to Andy Weir\'s 2021 novel Project Hail Mary and its 2026 film: a lone astronaut wakes up on the ship Hail Mary at Tau Ceti, sent to learn why the Sun and the nearby stars are dimming, all but this one. The dimming is the thing Kepler measured, star by star. Tau Ceti and its four planet candidates are real; the story\'s planet, Adrian, is not.',
    link: 'https://exoplanetarchive.ipac.caltech.edu/overview/tau%20Cet', linkLabel: "see Tau Ceti in NASA's Exoplanet Archive" },
  { id: 'voyager', name: 'Voyager 1', kind: 'craft', art: 'voyager', ref: 'voyager', query: 'Voyager 1', toast: 'INTERSTELLAR SIGNAL',
    clue: 'The farthest human-made object. I took the Pale Blue Dot, and in 2012 I was first to leave the Sun\'s bubble.',
    story: 'Launched on 5 September 1977, Voyager 1 flew past Jupiter (1979) and Saturn (1980), then headed up out of the planets\' plane. On 14 February 1990 it turned round and took the Pale Blue Dot, Earth from 6 billion km. In August 2012 it became the first spacecraft in interstellar space. It carries a Golden Record of sounds and pictures of Earth, and its signal takes most of a day to reach us.' },
  { id: 'voyager2', name: 'Voyager 2', kind: 'craft', art: 'voyager', ref: 'voyager', query: 'Voyager 2', toast: 'ICE GIANTS VISITED',
    clue: 'Launched first, but numbered second. I\'m still the only visitor Uranus and Neptune have ever had.',
    story: 'Launched on 20 August 1977, two weeks before its twin, Voyager 2 rode a line-up of the outer planets that happens once every 175 years: Jupiter (1979), Saturn (1981), Uranus (1986) and Neptune (1989), the Grand Tour. It found Neptune\'s Great Dark Spot and Triton\'s geysers, and crossed into interstellar space in November 2018. It carries its own Golden Record.' },
  { id: 'newHorizons', name: 'New Horizons', kind: 'craft', art: 'newHorizons', ref: 'new-horizons', query: 'New Horizons', toast: 'KUIPER BELT REACHED',
    clue: 'I flew past a heart in 2015 and a snowman on New Year\'s Day 2019.',
    story: 'Launched in January 2006, the fastest launch of any spacecraft at the time, New Horizons reached Pluto in July 2015 after nine and a half years. On 1 January 2019 it flew past Arrokoth, a two-lobed "snowman" in the Kuiper Belt. It carries some of the ashes of Clyde Tombaugh, who discovered Pluto.' },
  { id: 'jwst', name: 'James Webb Space Telescope', kind: 'craft', art: 'jwst', ref: 'jwst', query: 'JWST', toast: 'PARKED AT L2',
    clue: 'Eighteen golden eyes behind a parasol the size of a tennis court, a million and a half kilometres from home.',
    story: 'Launched on Christmas Day 2021 by NASA, ESA and the Canadian Space Agency, Webb unfolded its 6.5 m mirror of 18 gold-coated hexagons and its five-layer sunshield on the way to Sun-Earth L2. It sees infrared light: the first galaxies, newborn stars and the air of exoplanets.' },
  { id: 'euclid', name: 'Euclid', kind: 'craft', art: 'euclid', ref: 'euclid', query: 'Euclid', toast: 'DARK UNIVERSE MAPPED',
    clue: 'Named after the father of geometry, I measure the shape of the dark universe.',
    story: 'ESA\'s Euclid launched in July 2023 to Sun-Earth L2. It is mapping billions of galaxies across a third of the sky to learn how dark matter and dark energy shaped the universe.' },
  { id: 'soho', name: 'SOHO', kind: 'craft', art: 'soho', ref: 'soho', query: 'SOHO', toast: 'SUN WATCHER ONLINE',
    clue: 'Built to watch the Sun for two years, I\'m still at it, and I have found thousands of comets by accident.',
    story: 'The Solar and Heliospheric Observatory (ESA and NASA) launched in December 1995 to Sun-Earth L1. Planned for two years, it has watched the Sun for decades, and its pictures have revealed more than 5,000 comets, most of them spotted by volunteers.' },
  { id: 'parker', name: 'Parker Solar Probe', kind: 'craft', art: 'parker', ref: 'parker-solar-probe', query: 'Parker Solar Probe', toast: 'TOUCHED THE SUN',
    clue: 'The first spacecraft named after a living person. I fly through the Sun\'s atmosphere.',
    story: 'Launched in 2018 and named after solar physicist Eugene Parker, who came to watch. On 24 December 2024 it passed about 6.1 million km from the Sun\'s surface at around 690,000 km/h, the fastest any human-made object has ever gone, protected by its carbon heat shield.' },
  { id: 'solarOrbiter', name: 'Solar Orbiter', kind: 'craft', art: 'solarOrbiter', ref: 'solar-orbiter', query: 'Solar Orbiter', toast: 'OVER THE POLES',
    clue: 'Venus keeps pushing me higher, so I can see the Sun\'s poles.',
    story: 'ESA and NASA\'s Solar Orbiter launched in 2020. Flybys of Venus tilt its orbit out of the planets\' plane, and in 2025 it sent back the first pictures ever taken of the Sun\'s poles.' },
  { id: 'bepi', name: 'BepiColombo', kind: 'craft', art: 'bepi', ref: null, query: 'BepiColombo', toast: 'MERCURY BOUND',
    clue: 'Two orbiters, one ride, heading for the smallest planet.',
    story: 'ESA and Japan\'s JAXA launched BepiColombo in 2018 with two orbiters stacked together, using flybys of Earth, Venus and Mercury itself to slow down enough to stay at Mercury. It is named after Giuseppe "Bepi" Colombo, who worked out how Mariner 10 could fly past Mercury three times.',
    link: 'https://www.esa.int/missions/about-us/directorates/science/bepicolombo' },
  { id: 'juno', name: 'Juno', kind: 'craft', art: 'juno', ref: 'juno', query: 'Juno', toast: 'JOVIAN ORBIT',
    clue: 'Named after a goddess who could see through clouds, I circle the king of the planets.',
    story: 'Launched in 2011, Juno reached Jupiter in July 2016 and swoops over its poles, peering under the clouds, mapping giant polar cyclones and, later, the volcanoes of Io. It was the first solar-powered spacecraft to work at Jupiter.' },
  { id: 'clipper', name: 'Europa Clipper', kind: 'craft', art: 'clipper', ref: 'europa-clipper', query: 'Europa Clipper', toast: 'OCEAN WORLD BOUND',
    clue: 'NASA\'s biggest planetary explorer, off to study an ocean hidden under ice.',
    story: 'Launched in October 2024, Europa Clipper spans more than 30 m with its solar arrays, the largest NASA has built for a planetary mission. From 2030 it will fly past Jupiter\'s moon Europa dozens of times to find out whether the ocean under its ice could support life.' },
  { id: 'juice', name: 'JUICE', kind: 'craft', art: 'juice', ref: null, query: 'JUICE', toast: 'ICY MOONS AHEAD',
    clue: 'Three icy moons are on my list, and I plan to settle around the biggest.',
    story: 'ESA\'s Jupiter Icy Moons Explorer launched in April 2023. After reaching Jupiter in 2031 it will study Europa, Callisto and Ganymede, then become the first spacecraft to orbit a moon of another planet: Ganymede.',
    link: 'https://www.esa.int/missions/about-us/directorates/science/juice' },
  { id: 'lucy', name: 'Lucy', kind: 'craft', art: 'lucy', ref: 'lucy', query: 'Lucy', toast: 'TROJAN TOUR',
    clue: 'Named after a famous fossil (itself named after a Beatles song), I visit the asteroids that share Jupiter\'s orbit.',
    story: 'Launched in October 2021, Lucy is touring the Trojan asteroids, fossils of planet formation that lead and trail Jupiter around the Sun; that is why it shares its name with the Lucy fossil. Its two round solar arrays are each about 7 m across.' },
  { id: 'psyche', name: 'Psyche', kind: 'craft', art: 'psyche', ref: 'psyche', query: 'Psyche', toast: 'METAL WORLD BOUND',
    clue: 'My engines glow blue, and my destination may be the metal heart of a broken planet.',
    story: 'Launched in October 2023 on a Falcon Heavy, Psyche pushes itself with electric Hall thrusters that glow blue. It is on its way to asteroid 16 Psyche, which may be the exposed metal core of an early planet, arriving in 2029.' },
  { id: 'apex', name: 'OSIRIS-APEX', kind: 'craft', art: 'apex', ref: 'osiris-apex', query: 'OSIRIS-APEX', toast: 'SAMPLE RETURNED',
    clue: 'I brought a piece of an asteroid home, then changed my name and chased another.',
    story: 'As OSIRIS-REx it touched asteroid Bennu in 2020 and dropped its sample in the Utah desert on 24 September 2023. Renamed OSIRIS-APEX, it is heading for asteroid Apophis, arriving in 2029 just after Apophis passes very close to Earth.' },
  { id: 'mro', name: 'Mars Reconnaissance Orbiter', kind: 'craft', art: 'mro', ref: 'mars-reconnaissance-orbiter', query: 'MRO', toast: 'IN MARS ORBIT',
    clue: 'From orbit, I photographed a rover\'s parachute on its way down.',
    story: 'Mars Reconnaissance Orbiter has circled Mars since 2006. Its HiRISE camera sees details the size of a desk; it photographed Curiosity hanging from its parachute in 2012, and it relays much of the rovers\' data to Earth.' },
  { id: 'odyssey', name: 'Mars Odyssey', kind: 'craft', art: 'odyssey', ref: 'mars-odyssey', query: 'Mars Odyssey', toast: 'LONG ODYSSEY',
    clue: 'Named after a science-fiction film, I became the longest-working spacecraft at another planet.',
    story: '2001 Mars Odyssey, named after Arthur C. Clarke\'s "2001: A Space Odyssey", reached Mars in October 2001. It found signs of water ice just under the surface and relayed messages for rovers and landers for over two decades.' },
  { id: 'mex', name: 'Mars Express', kind: 'craft', art: 'mex', ref: 'mars-express', query: 'Mars Express', toast: 'EUROPE AT MARS',
    clue: 'Europe\'s first mission to another planet. I lost my lander, and found it again 11 years later.',
    story: 'ESA\'s Mars Express arrived in December 2003. It has mapped Mars in 3D, and its radar found signs of liquid water under the south polar ice. Its lander, Beagle 2, went silent; in 2015 it was spotted on the surface, almost fully unfolded.' },
  { id: 'tgo', name: 'ExoMars', kind: 'craft', art: 'tgo', ref: 'trace-gas-orbiter', query: 'ExoMars', toast: 'SNIFFING MARS',
    clue: 'I sniff the Martian air for traces of methane.',
    story: 'The ExoMars Trace Gas Orbiter, built by ESA and Roscosmos, arrived in 2016 to measure rare gases such as methane in Mars\'s atmosphere, and relays data from NASA\'s rovers.' },
  { id: 'curiosity', name: 'Curiosity', kind: 'craft', art: 'curiosity', ref: 'curiosity', query: 'Curiosity', toast: 'WHEELS ON MARS',
    clue: 'A car-sized laboratory that played "Happy Birthday" to itself on another planet.',
    story: 'Lowered into Gale Crater by a rocket-powered "sky crane" on 6 August 2012, Curiosity showed that the crater once held a lake that could have supported microbes, and has been climbing Mount Sharp ever since. On its first anniversary it hummed "Happy Birthday" with its sample instrument.' },
  { id: 'perseverance', name: 'Perseverance', kind: 'craft', art: 'perseverance', ref: 'perseverance', query: 'Perseverance', toast: 'LIFTOFF ON MARS',
    clue: 'I collect rock samples in tubes, and I brought a little helicopter along.',
    story: 'Perseverance landed in Jezero Crater, an ancient river delta, on 18 February 2021. It seals rock samples in tubes for a future trip to Earth, and it carried Ingenuity, the first aircraft to fly on another planet: 72 flights instead of the planned five.' },
  { id: 'zhurong', name: 'Zhurong', kind: 'craft', art: 'zhurong', ref: 'zhurong', query: 'Zhurong', toast: 'FIRE STAR ROVER',
    clue: 'Named after a god of fire, I drove across a northern plain on Mars and took a selfie with a camera I left on the ground.',
    story: 'China\'s Tianwen-1 mission put its lander and the rover Zhurong on Utopia Planitia on 14 May 2021. Zhurong drove about 1.9 km, scanned the ground beneath it with radar, and photographed itself with its lander using a small camera it had dropped. It went to sleep for the Martian winter in May 2022 and has not woken up.' },
  { id: 'lunokhod', name: 'Lunokhod 1', kind: 'craft', art: 'lunokhod', ref: 'lunokhod', query: 'Lunokhod', toast: 'FIRST WHEELS ON THE MOON',
    refs: [['earthrise-lro', 'EARTH FROM LRO'], ['earthrise-apollo17', 'APOLLO 17'], ['earthrise-apollo16', 'APOLLO 16']],
    clue: 'Steered by television from a quarter of a million miles away, I was the first rover on another world, in 1970. I shut my lid every night.',
    story: "The Soviet Luna 17 landed on Mare Imbrium on 17 November 1970, and Lunokhod 1 rolled down its ramp: the first rover to drive on another world. Drivers on Earth steered it by its TV pictures for eleven lunar days, about 10.5 km, closing its solar lid each lunar night. In 2010 NASA's Lunar Reconnaissance Orbiter photographed it where it stopped." },
  { id: 'yutu2', name: 'Yutu-2', kind: 'craft', art: 'yutu2', ref: 'change-4', query: 'Yutu 2', toast: 'RABBIT ON THE FAR SIDE',
    clue: 'A jade rabbit on the side of the Moon that never faces Earth. A magpie bridge carries my messages home.',
    story: "China's Chang'e 4 made the first landing on the Moon's far side on 3 January 2019, in Von Karman crater, and its rover Yutu-2 (\"Jade Rabbit 2\") drove off to explore. Since Earth is never in the sky there, the relay satellite Queqiao passes its signals along. It sleeps through every lunar night and became the longest-working rover on the Moon." },
  { id: 'spirit', name: 'Spirit', kind: 'craft', art: 'spirit', ref: 'mer-rover', query: 'Spirit', toast: 'TWIN ON THE HILLS',
    clue: 'One of twins sent in 2004. I climbed a hill named after an astronaut, and kept driving backwards on a broken wheel.',
    story: 'Spirit landed in Gusev Crater on 4 January 2004, the first of NASA\'s twin Mars Exploration Rovers. Built to last 90 sols, it explored for six years, climbed Husband Hill, and even its broken wheel made a discovery: dragging through the soil, it uncovered silica left by ancient hot springs.' },
  { id: 'opportunity', name: 'Opportunity', kind: 'craft', art: 'opportunity', ref: 'opportunity-rover', query: 'Opportunity', toast: 'MARATHON ON MARS',
    clue: 'The other twin of 2004. Built for 90 days, I lasted over 14 years and drove more than a marathon. My friends called me Oppy.',
    story: 'Opportunity landed on Meridiani Planum on 25 January 2004 and found blueberry-sized balls of hematite that formed in water. It drove 45.16 km, crossed crater after crater, and worked for 5,111 sols until a planet-wide dust storm darkened its solar panels in June 2018.' },
  { id: 'sojourner', name: 'Sojourner', kind: 'craft', art: 'sojourner', ref: 'pathfinder', query: 'Sojourner', toast: 'FIRST WHEELS ON MARS',
    clue: 'The first wheels on another planet: I rolled off my lander on 4 July 1997, no bigger than a microwave oven.',
    story: 'Mars Pathfinder landed in Ares Vallis on 4 July 1997, bouncing in on airbags, and its little rover Sojourner became the first to drive on another planet. Planned for a week, it worked for 83 sols, studying rocks named after cartoon characters. In The Martian, the stranded astronaut digs up Pathfinder and uses it to talk to Earth.' },
  { id: 'roadster', name: 'Roadster', kind: 'roadster', art: 'roadster', ref: null, query: 'Roadster', toast: 'DONT PANIC',
    clue: 'A red car with a dummy at the wheel, going round the Sun since 2018. Nobody has seen me since that March.',
    story: 'The first Falcon Heavy, on 6 February 2018, carried a Tesla Roadster with a mannequin called Starman into an orbit around the Sun that crosses the orbit of Mars. Telescopes followed it for six weeks; since then NASA JPL has calculated where it is, and the map draws it there.' },
  // The launch sites through the window (47j-launch-sites.js): search a space programme by name.
  { id: 'site-nasa', name: 'NASA', kind: 'site', site: 'nasa', ref: null, query: 'NASA', toast: 'WE CHOOSE TO GO',
    clue: 'Search the American space agency to look out over the pad where Apollo 11 left for the Moon.',
    story: 'NASA, the United States\' space agency since 1958, launches from the Kennedy Space Center in Florida. Its astronauts walked on the Moon from 1969 to 1972, its Space Shuttles flew from 1981 to 2011, and its probes have visited every planet. Through the window: the Vehicle Assembly Building, the crawler-transporter, and the Space Launch System on its pad.' },
  { id: 'site-russia', name: 'Roscosmos', kind: 'site', site: 'russia', ref: null, query: 'Roscosmos', toast: 'POYEKHALI',
    clue: 'Search the agency of the country that launched the first satellite and the first person into space.',
    story: 'The Soviet Union launched Sputnik 1, the first satellite, in 1957 and Yuri Gagarin, the first person in space, in 1961, both from Baikonur in Kazakhstan. Roscosmos, Russia\'s space agency today, still flies crews from the same cosmodrome on Soyuz rockets, which reach the pad lying down on a train.' },
  { id: 'site-china', name: 'CNSA', kind: 'site', site: 'china', ref: null, query: 'CNSA', toast: 'FAR SIDE PIONEERS',
    clue: 'Search the space agency of the country that first landed on the far side of the Moon.',
    story: 'China launched its first satellite in 1970 and its first astronaut, Yang Liwei, in 2003, both from Jiuquan in the Gobi desert. Its Chang\'e probes made the first landing on the Moon\'s far side in 2019 and brought back the first samples from there in 2024, and its crews live aboard their own space station, Tiangong.' },
  { id: 'site-esa', name: 'ESA', kind: 'site', site: 'esa', ref: null, query: 'ESA', toast: 'BONNE CHANCE',
    clue: 'Search Europe\'s space agency to visit its spaceport near the equator, in South America.',
    story: 'ESA, the European Space Agency, joins more than twenty countries. It launches from Europe\'s Spaceport in Kourou, French Guiana, close to the equator: the James Webb Space Telescope, Rosetta and JUICE all left from there. Through the window stands Ariane 6, Europe\'s newest rocket.' },
  { id: 'site-india', name: 'ISRO', kind: 'site', site: 'india', ref: null, query: 'ISRO', toast: 'TOUCHDOWN NEAR THE POLE',
    clue: 'Search the space agency that first landed near the Moon\'s south pole, and reached Mars on its first try.',
    story: 'ISRO, the Indian Space Research Organisation, launches from Sriharikota, an island on India\'s east coast. Its Mars Orbiter Mission reached Mars on the first try in 2014, and in 2023 Chandrayaan-3 landed near the Moon\'s south pole, the first craft to land in that region.' },
  { id: 'site-japan', name: 'JAXA', kind: 'site', site: 'japan', ref: null, query: 'JAXA', toast: 'SAMPLES FROM AN ASTEROID',
    clue: 'Search the space agency that twice brought pieces of an asteroid back to Earth.',
    story: 'JAXA, the Japan Aerospace Exploration Agency, launches from Tanegashima, an island in the far south of Japan. Its Hayabusa probes brought back samples of two asteroids, Itokawa and Ryugu, and in 2024 its SLIM lander set down on the Moon within about 100 metres of its target.' },
  { id: 'site-spacex', name: 'SpaceX', kind: 'site', site: 'spacex', ref: null, query: 'SpaceX', toast: 'THE BOOSTER CAME BACK',
    clue: 'Search the company whose rocket boosters fly back and land, and whose crews ride to the pad in electric cars.',
    story: 'SpaceX, an American company founded in 2002, builds the Falcon 9, whose first stages land and fly again, and the Crew Dragon, which has carried astronauts to the International Space Station since 2020. In 2018 its first Falcon Heavy sent a red electric sports car past the Moon and into an orbit around the Sun.' },
  // The round moons (47m-moon-eggs.js): searching one opens its page. Hidden until found, like the dwarf planets.
  { id: 'moon', name: 'The Moon', kind: 'moon', ref: 'moon', query: 'Moon', toast: "EARTH'S COMPANION",
    clue: 'The only world beyond Earth where people have left footprints.',
    story: 'The Moon likely formed after a Mars-sized body collided with Earth several billion years ago. Its dark seas, the maria, are impact basins that filled with lava between 4.2 and 1.2 billion years ago. Twelve people walked on it, from Apollo 11 in 1969 to Apollo 17 in 1972.' },
  { id: 'io', name: 'Io', kind: 'moon', ref: null, query: 'Io', toast: 'VOLCANO WORLD',
    link: 'https://images.nasa.gov/details/PIA02308', linkLabel: "see NASA's photo of it (Galileo)",
    clue: 'Hundreds of volcanoes, and a giant planet squeezing me so hard my ground rises and falls by 100 metres.',
    story: "Galileo Galilei found it in January 1610, with Jupiter's other three big moons. Jupiter's pull squeezes it, so its rocky surface bulges up and down by as much as 100 metres. It is the most volcanically active world in the Solar System, with hundreds of volcanoes and lava fountains dozens of kilometres high." },
  { id: 'europa', name: 'Europa', kind: 'moon', ref: null, query: 'Europa', toast: 'OCEAN UNDER THE ICE',
    link: 'https://images.nasa.gov/details/PIA01295', linkLabel: "see NASA's photo of it (Galileo)",
    clue: "A shell of ice over an ocean that may hold twice as much water as all of Earth's.",
    story: "Galileo Galilei found it in 1610. Its ice shell, 15 to 25 km thick, floats on an ocean 60 to 150 km deep: a quarter of Earth's width, it may hold twice as much water as Earth's ocean. Europa Clipper, launched in 2024, is on its way to study it." },
  { id: 'ganymede', name: 'Ganymede', kind: 'moon', ref: null, query: 'Ganymede', toast: 'THE LARGEST MOON',
    link: 'https://images.nasa.gov/details/PIA00716', linkLabel: "see NASA's photo of it (Galileo)",
    clue: 'Bigger than the planet Mercury: no moon in the Solar System is larger.',
    story: "Galileo Galilei found it in 1610. The largest moon in the Solar System, bigger than Mercury and Pluto, it is the only moon known to make its own magnetic field, which lights auroras around its poles. Hubble found the best evidence yet of a saltwater ocean under its ice." },
  { id: 'callisto', name: 'Callisto', kind: 'moon', ref: null, query: 'Callisto', toast: 'FOUR BILLION YEARS OF CRATERS',
    link: 'https://images.nasa.gov/details/PIA03456', linkLabel: "see NASA's photo of it (Galileo)",
    clue: 'My surface is the oldest and most heavily cratered in the Solar System.',
    story: "Galileo Galilei found it in 1610. Jupiter's second largest moon and the third largest in the Solar System, it has a rocky, icy surface about 4 billion years old, pummelled by comets and asteroids. The Galileo spacecraft's data hint at an ocean about 250 km below the surface." },
  { id: 'mimas', name: 'Mimas', kind: 'moon', ref: null, query: 'Mimas', toast: 'ONE BIG CRATER',
    link: 'https://images.nasa.gov/details/PIA12570', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'One crater, a third as wide as I am, makes me look like a battle station from the films.',
    story: 'William Herschel found it on 17 September 1789 with his 40-foot telescope. It is not quite big enough to be perfectly round, and craters cover it; the largest, Herschel, is about 130 km wide. It circles Saturn in only 22 hours and 36 minutes.' },
  { id: 'enceladus', name: 'Enceladus', kind: 'moon', ref: null, query: 'Enceladus', toast: 'GEYSERS OF ICE',
    link: 'https://images.nasa.gov/details/PIA07800', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'Jets of water spray into space from warm cracks near my south pole.',
    story: "William Herschel found it in 1789. Geyser-like jets of water vapour and ice spray into space from warm cracks near its south pole, the tiger stripes, and feed Saturn's E ring. With its global ocean, chemistry and inner heat, it is one of the most promising places to look for life." },
  { id: 'tethys', name: 'Tethys', kind: 'moon', ref: null, query: 'Tethys', toast: 'A MOON OF ICE',
    link: 'https://images.nasa.gov/details/PIA07738', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'Almost pure water ice, with a crater 400 km wide and a valley from pole to pole.',
    story: 'Giovanni Cassini found it on 21 March 1684. Its density is 0.97 times that of water, so it is almost entirely water ice. Odysseus crater is 400 km across, and the valley Ithaca Chasma runs roughly from its north pole to its south pole.' },
  { id: 'dione', name: 'Dione', kind: 'moon', ref: null, query: 'Dione', toast: 'TWO SMALL COMPANIONS',
    link: 'https://images.nasa.gov/details/PIA07746', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'Two tiny moons share my orbit, one always ahead of me and one always behind.',
    story: "Giovanni Cassini found it on 21 March 1684, the same day as Tethys. About a third of it is a rocky core, the rest ice. It circles Saturn every 2.7 days at about the distance of our Moon from Earth, with Helene 60 degrees ahead of it and Polydeuces 60 degrees behind." },
  { id: 'rhea', name: 'Rhea', kind: 'moon', ref: null, query: 'Rhea', toast: 'A BREATH OF OXYGEN',
    link: 'https://images.nasa.gov/details/PIA06578', linkLabel: "see NASA's photo of it (Cassini)",
    clue: "Saturn's second largest moon, wrapped in a whisper of oxygen.",
    story: "Giovanni Cassini found it on 23 December 1672. Saturn's second largest moon, it is three quarters ice and one quarter rock, much like its sisters Dione and Tethys. In 2010 the Cassini spacecraft found a very thin exosphere of oxygen and carbon dioxide around it." },
  { id: 'titan', name: 'Titan', kind: 'moon', ref: null, query: 'Titan', toast: 'WORLD UNDER THE HAZE',
    link: 'https://images.nasa.gov/details/PIA14602', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'The only moon with thick air, and under it rain, rivers and seas that are not water.',
    story: "Christiaan Huygens found it on 25 March 1655. Saturn's largest moon is the only moon known to have a substantial atmosphere. Under its golden haze are clouds, rain, rivers, lakes and seas of liquid methane and ethane, and deep down an ocean of water." },
  { id: 'iapetus', name: 'Iapetus', kind: 'moon', ref: null, query: 'Iapetus', toast: 'TWO FACES',
    link: 'https://images.nasa.gov/details/PIA08384', linkLabel: "see NASA's photo of it (Cassini)",
    clue: 'One side of me is as dark as coal, the other as bright as snow.',
    story: 'Giovanni Cassini found it on 25 October 1671. One hemisphere is as dark as coal and the other far brighter, so it has been called the yin and yang of Saturn\'s moons. A ridge of mountains 10 km high runs around its equator.' },
  { id: 'miranda', name: 'Miranda', kind: 'moon', ref: null, query: 'Miranda', toast: 'PATCHWORK MOON',
    link: 'https://images.nasa.gov/details/PIA18185', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: 'Pieced together like a patchwork, with canyons twelve times as deep as the Grand Canyon.',
    story: 'Gerard Kuiper found it in photographs on 16 February 1948, the last of Uranus\'s moons found before Voyager 2. Only about 470 km across, it has one of the strangest landscapes in the Solar System: three huge "coronae" of ridges and valleys, and cliffs so tall that a dropped rock would take about 10 minutes to fall.' },
  { id: 'ariel', name: 'Ariel', kind: 'moon', ref: null, query: 'Ariel', toast: 'THE YOUNGEST FACE',
    link: 'https://images.nasa.gov/details/ARC-1986-A86-7036', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: "The brightest of a giant's five big moons, with the youngest face among them.",
    story: "William Lassell, an English brewer who built his own telescopes, found it on 24 October 1851. Its surface looks the youngest of Uranus's moons, with few large craters, and is crossed by fault-bounded valleys. It is named after a spirit in Shakespeare's The Tempest." },
  { id: 'umbriel', name: 'Umbriel', kind: 'moon', ref: null, query: 'Umbriel', toast: 'THE DARK ONE',
    link: 'https://images.nasa.gov/details/PIA00040', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: 'The darkest of five, with a strange bright ring on my face.',
    story: "William Lassell found it on 24 October 1851, the same night as Ariel. The darkest of Uranus's large moons, it reflects only 16 percent of the light that reaches it, and nobody knows what darkened it. Voyager 2 saw a bright ring about 140 km across on its surface." },
  { id: 'titania', name: 'Titania', kind: 'moon', ref: null, query: 'Titania', toast: 'QUEEN OF THE FAIRIES',
    link: 'https://images.nasa.gov/details/PIA00036', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: 'The largest moon of the tilted planet, named after a fairy queen.',
    story: "William Herschel found it on 11 January 1787, six years after he found Uranus itself. Uranus's largest moon, about 1,600 km across, it has fault valleys up to about 1,600 km long, signs that its crust was once pulled apart. It is named after the queen of the fairies in A Midsummer Night's Dream." },
  { id: 'oberon', name: 'Oberon', kind: 'moon', ref: null, query: 'Oberon', toast: 'KING OF THE FAIRIES',
    link: 'https://images.nasa.gov/details/PIA00034', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: 'Named after a fairy king, the farthest of five, with a mountain about 6 km tall.',
    story: "William Herschel found it on 11 January 1787, the same night as Titania. Uranus's second largest and outermost big moon is heavily cratered and made of roughly half ice and half rock, and at least one mountain rises about 6 km from its surface. Voyager 2 is the only spacecraft to have seen it up close, in January 1986." },
  { id: 'triton', name: 'Triton', kind: 'moon', ref: null, query: 'Triton', toast: 'THE BACKWARDS MOON',
    link: 'https://images.nasa.gov/details/PIA02212', linkLabel: "see NASA's photo of it (Voyager 2)",
    clue: 'I circle my planet the wrong way round, and geysers of nitrogen erupt from my frost.',
    story: "William Lassell found it on 10 October 1846, just 17 days after Neptune itself was found. The only large moon that orbits backwards, against its planet's spin, it is probably a Kuiper Belt world that Neptune captured. Voyager 2 flew past in 1989 and saw active geysers on its frozen nitrogen surface." },
  { id: 'charon', name: 'Charon', kind: 'moon', ref: null, query: 'Charon', toast: 'HALF A DOUBLE',
    link: 'https://images.nasa.gov/details/PIA19968', linkLabel: "see NASA's photo of it (New Horizons)",
    clue: 'Half the size of the world I circle, so we are called a double.',
    story: "James Christy and Robert Harrington found it in June 1978, when Pluto's images looked strangely stretched. At half Pluto's size it is the largest moon compared with its parent, and the two always show each other the same face. New Horizons flew past in July 2015 and saw its red north pole." },
];
const EGG = new Map(EGGS.map(e => [e.id, e]));
const CRAFT_EGGS = EGGS.filter(e => e.kind === 'craft' && e.id !== 'iss').length;

// Achievements, by group (the Achievements tab shows them in this order). Secret ones show "???" until earned.
const ACHIEVEMENTS = [
  { g: 'EXPLORER', id: 'first-light', title: 'FIRST LIGHT', how: 'Open your first star system.' },
  { g: 'EXPLORER', id: 'star-hopper', title: 'STAR HOPPER', how: 'Open 10 different star systems.' },
  { g: 'EXPLORER', id: 'census', title: 'GALACTIC CENSUS', how: 'Open 50 different star systems.' },
  { g: 'EXPLORER', id: 'dice', title: 'ROLL OF THE DICE', how: 'Let the 🎲 pick a system for you.' },
  { g: 'EXPLORER', id: 'ghost', title: 'GHOST HUNTER', how: 'Visit a system that has only unconfirmed planets.' },
  { g: 'EXPLORER', id: 'oracle', title: 'FORTUNE TELLER', how: 'Open the 🏆 next-planets list.' },
  { g: 'EXPLORER', id: 'link', title: 'SIGNAL RECEIVED', how: 'Open a shared view link.' },
  { g: 'FAMOUS WORLDS', id: 'first-rock', title: 'FIRST ROCK', how: 'Visit Kepler-10, home of the first rocky planet Kepler found.' },
  { g: 'FAMOUS WORLDS', id: 'eight-worlds', title: 'EIGHT WORLDS', how: 'Visit Kepler-90: eight planets, as many as our Solar System.' },
  { g: 'FAMOUS WORLDS', id: 'cousin', title: "EARTH'S COUSIN", how: 'Visit Kepler-452, a Sun-like star with a world on a 385-day orbit.' },
  { g: 'FAMOUS WORLDS', id: 'eden', title: 'FIRST EDEN', how: 'Visit Kepler-186, where the first Earth-size planet in a habitable zone was found.' },
  { g: 'FAMOUS WORLDS', id: 'puff', title: 'SUPER PUFF', how: 'Visit Kepler-51, whose planets are about as dense as cotton candy.' },
  { g: 'FAMOUS WORLDS', id: 'tiny', title: 'TINY WORLD', how: 'Visit Kepler-37, home of a planet smaller than Mercury.' },
  { g: 'FAMOUS WORLDS', id: 'ocean-world', title: 'OCEAN WORLD', how: 'Visit Kepler-138, where two planets are likely water worlds.' },
  { g: 'FAMOUS WORLDS', id: 'moon-hunter', title: 'MOON HUNTER', how: 'Visit both giant planets that may have a moon: Kepler-1625 and Kepler-1708.' },
  { g: 'SCIENCE', id: 'goldilocks', title: 'GOLDILOCKS', how: 'Light up the habitable-zone systems on the map.' },
  { g: 'SCIENCE', id: 'double', title: 'DOUBLE TROUBLE', how: 'Visit a system with more than one star.' },
  { g: 'SCIENCE', id: 'lava', title: 'LAVA WORLD', how: 'Visit a planet hotter than 1,500 K.' },
  { g: 'SCIENCE', id: 'ancient', title: 'ANCIENT LIGHT', how: 'Open a star so far away its light left before the Great Pyramid was built.' },
  { g: 'SCIENCE', id: 'flare', title: 'FLARE WATCHER', how: 'Catch a red dwarf flaring.' },
  { g: 'SCIENCE', id: 'transit', title: 'TRANSIT WITNESS', how: "Watch a system edge-on with KEPLER'S VIEW." },
  { g: 'SCIENCE', id: 'scale', title: 'MIND THE GAP', how: 'Switch a system to TRUE SCALE.' },
  { g: "STAR GAZER'S GUESSES", id: 'believer', title: 'BELIEVER', how: 'Open a candidate Star Gazer rates 90% likely or more.' },
  { g: "STAR GAZER'S GUESSES", id: 'skeptic', title: 'SKEPTIC', how: 'Open a candidate Star Gazer rates 10% or less.' },
  { g: "STAR GAZER'S GUESSES", id: 'meet-star-gazer', title: 'MEET STAR GAZER', how: 'Search for the AI that scored every candidate on the map.' },
  { g: "STAR GAZER'S GUESSES", id: 'meet-colossus', title: 'THE EXPERIMENT', how: "Search for Star Gazer's experimental rival, the giant-planet specialist." },
  { g: "STAR GAZER'S GUESSES", id: 'coin', title: 'COIN FLIP', how: "Open a candidate Star Gazer can't decide on (40 to 60%)." },
  { g: 'MAP AND TOOLS', id: 'depth', title: 'DEPTH PERCEPTION', how: 'Turn the map sideways with DEPTH.' },
  { g: 'MAP AND TOOLS', id: 'chips', title: 'CHIP CHECK', how: "Switch Kepler's camera chips (CCDS) off or on." },
  { g: 'MAP AND TOOLS', id: 'eagle', title: 'EAGLE EYE', how: 'Zoom the map all the way in.' },
  { g: 'MAP AND TOOLS', id: 'cartographer', title: 'CARTOGRAPHER', how: 'Hop across 25 stars in a row with the arrow keys.' },
  { g: 'MAP AND TOOLS', id: 'highlighter', title: 'HIGHLIGHTER', how: 'Try every highlight filter under the map in one visit.' },
  { g: 'MAP AND TOOLS', id: 'sky', title: 'SKY PHOTOGRAPHER', how: 'Open the real sky photo of a star.' },
  { g: 'MAP AND TOOLS', id: 'cosmic-zoom', title: 'COSMIC ZOOM', how: 'Step through every sector of the universe, from Kepler\'s field to the oldest light.' },
  { g: 'MAP AND TOOLS', id: 'space-farmer', title: 'SPACE FARMER', how: 'Watch the farm on Mars bring in a whole crop.' },
  { g: 'MAP AND TOOLS', id: 'eco', title: 'ECO MODE', how: 'Switch the animation to battery saver.' },
  { g: 'EASTER EGGS', id: 'curious', title: 'CURIOUS MIND', how: 'Find your first easter egg.' },
  { g: 'EASTER EGGS', id: 'mission-control', title: 'MISSION CONTROL', how: 'Find five spacecraft.' },
  { g: 'EASTER EGGS', id: 'red-fleet', title: 'RED PLANET FLEET', how: 'Find every mission at Mars: four orbiters and two rovers.' },
  { g: 'EASTER EGGS', id: 'lunar-drivers', title: 'LUNAR DRIVERS', how: 'Find both rovers that drove on the Moon.' },
  { g: 'EASTER EGGS', id: 'rover-roster', title: 'ROVER ROSTER', how: 'Find every rover, on Mars and on the Moon.' },
  { g: 'EASTER EGGS', id: 'jupiter-crew', title: "JUPITER'S ENTOURAGE", how: 'Find Juno, Europa Clipper, JUICE and Lucy.' },
  { g: 'EASTER EGGS', id: 'sun-chasers', title: 'SUN CHASERS', how: 'Find the three spacecraft that study the Sun.' },
  { g: 'EASTER EGGS', id: 'l2', title: 'L2 NEIGHBOURS', how: 'Find both telescopes parked at Sun-Earth L2.' },
  { g: 'EASTER EGGS', id: 'dwarf-king', title: 'DWARF KING', how: 'Find all five dwarf planets.' },
  { g: 'EASTER EGGS', id: 'interstellar', title: 'ROAD TO INTERSTELLAR', how: 'Find Voyager 1, Voyager 2 and New Horizons, heading out of the Solar System.' },
  { g: 'EASTER EGGS', id: 'photo-finish', title: 'PHOTO FINISH', how: 'Slide a Galleria photo all the way into pixel art.' },
  { g: 'EASTER EGGS', id: 'curator', title: 'CURATOR', how: 'Open ten found cards in the Galleria in one visit.' },
  { g: 'EASTER EGGS', id: 'grand-tour', title: 'GRAND TOUR', how: "Find every easter egg, like the Voyagers' tour of the planets." },
  { g: 'WARDROBE', id: 'first-outfit', title: 'DRESS-UP DAY', how: 'Visit the lost astronaut again and see them in their first outfit.' },
  { g: 'WARDROBE', id: 'visiting-hours', title: 'VISITING HOURS', how: 'Visit the lost astronaut on three different days.' },
  { g: 'WARDROBE', id: 'rare-threads', title: 'RARE THREADS', how: 'Find a rare outfit in the astronaut\'s wardrobe.' },
  { g: 'WARDROBE', id: 'runway', title: 'STAR OF THE RUNWAY', how: 'Find an epic outfit in the astronaut\'s wardrobe.' },
  { g: 'WARDROBE', id: 'walk-in-closet', title: 'WALK-IN CLOSET', how: 'Collect seven outfits.' },
  { g: 'WARDROBE', id: 'space-wardrobe', title: 'SPACE WARDROBE', how: 'Collect all fifteen outfits.' },
  { g: 'WARDROBE', id: 'houston', title: 'HOUSTON, WE HAVE A PROBLEM', how: 'Find the legendary Texas cowboy hat, the rarest outfit of all.', secret: true },
  { g: 'SKY WATCH', id: 'comet-catcher', title: 'COMET CATCHER', how: 'Catch a comet passing over the map.' },
  { g: 'SKY WATCH', id: 'rock-hound', title: 'ROCK HOUND', how: 'Catch an asteroid tumbling across the map.' },
  { g: 'SKY WATCH', id: 'tail-chaser', title: 'TAIL CHASER', how: 'Catch five comets.' },
  { g: 'SKY WATCH', id: 'asteroid-catcher', title: 'ASTEROID CATCHER', how: 'Catch ten asteroids.' },
  { g: 'SKY WATCH', id: 'shooting-star', title: 'SHOOTING STAR', how: 'Catch a meteor burning up over the Earth, seen from the space station.' },
  { g: 'SKY WATCH', id: 'meteor-catcher', title: 'METEOR CATCHER', how: 'Catch ten meteors from the space station.' },
  { g: 'SKY WATCH', id: 'ufo-spotter', title: 'UFO SPOTTER', how: 'Catch the flying saucer. It rarely shows up.' },
  { g: 'SKY WATCH', id: 'what-was-that', title: 'WHAT WAS THAT?', how: 'See the asteroid that sometimes follows the flying saucer.', secret: true },
  { g: 'TWO SUNS', id: 'tatooine', title: 'TATOOINE', how: 'Visit a planet with two suns.' },
  { g: 'TWO SUNS', id: 'double-sunset', title: 'DOUBLE SUNSET', how: 'Visit every system on the map whose planets circle two stars.' },
  { g: 'PREDICTIONS', id: 'first-call', title: 'FIRST CALL', how: 'Make your own call on a candidate: planet or not?' },
  { g: 'PREDICTIONS', id: 'prophet', title: 'PROPHET', how: 'Be proven right by NASA for the first time.' },
  { g: 'PREDICTIONS', id: 'seer', title: 'ORACLE', how: 'Be proven right by NASA five times.' },
  { g: 'PREDICTIONS', id: 'cassandra', title: 'CASSANDRA', how: 'Call a false positive that Star Gazer believed in, and be proven right.' },
  { g: 'PREDICTIONS', id: 'contrarian', title: 'CONTRARIAN', how: 'Be right three times when Star Gazer was wrong.' },
  { g: 'PREDICTIONS', id: 'patience', title: 'PATIENCE OF A STAR', how: 'Have a call settled a year or more after you made it.' },
  { g: 'DAILY SKY', id: 'daily', title: 'MYSTERY SOLVED', how: 'Find the mystery star of the day (in the Galleria).' },
  { g: 'DAILY SKY', id: 'streak', title: 'WEEK OF WONDERS', how: 'Solve the daily mystery seven days in a row.' },
  { g: 'TOURS', id: 'first-tour', title: 'FIRST TOUR', how: "Complete a guided tour (in the Galleria's TOURS tab)." },
  { g: 'TOURS', id: 'historic-tour', title: 'HISTORIC DISCOVERIES', how: 'Complete the Worlds That Changed Astronomy tour.' },
  { g: 'TOURS', id: 'cousins-tour', title: 'EARTH ANALOG TOUR', how: "Complete the Earth's Distant Cousins tour." },
  { g: 'TOURS', id: 'ten-expeditions', title: 'TEN EXPEDITIONS', how: 'Complete ten daily expeditions.' },
  { g: 'SOLAR SYSTEM', id: 'where-people-walked', title: 'WHERE PEOPLE WALKED', how: "Open the Moon's page (from Earth's moons): the only other world people have walked on." },
  { g: 'SOLAR SYSTEM', id: 'hidden-oceans', title: 'HIDDEN OCEANS', how: "Open the pages of Europa, Ganymede, Enceladus and Titan: the moons NASA's pages say hide oceans under their ice." },
  { g: 'SOLAR SYSTEM', id: 'galilean', title: 'GALILEAN MOONS', how: "Find Jupiter's four big moons, the ones Galileo Galilei saw in 1610." },
  { g: 'SOLAR SYSTEM', id: 'saturn-seven', title: "SATURN'S SEVEN", how: "Find Saturn's seven round moons." },
  { g: 'SOLAR SYSTEM', id: 'uranus-five', title: "URANUS'S FIVE", how: "Find Uranus's five round moons, named after characters of Shakespeare and Pope." },
  { g: 'SOLAR SYSTEM', id: 'round-moons', title: 'ROUND MOONS', how: 'Open the profiles of all 19 round moons.' },
  { g: 'SOLAR SYSTEM', id: 'edge-of-the-sun', title: 'EDGE OF THE SUN', how: 'Open the outer Solar System: the Kuiper Belt, the scattered disk and the detached objects.' },
  { g: 'SOLAR SYSTEM', id: 'flight-log', title: 'FLIGHT LOG', how: "From a world's flight log, open a craft on the SPACECRAFT map." },
  { g: 'SECRET', id: 'patient', title: 'PATIENT OBSERVER', how: 'Watch one system for two minutes. Kepler watched for four years.', secret: true },
  { g: 'SECRET', id: 'night', title: 'NIGHT SHIFT', how: 'Go stargazing after midnight.', secret: true },
  { g: 'SECRET', id: 'hollow', title: 'NO SIGNAL', how: "Search for things that aren't there five times in one visit.", secret: true },
  { g: 'SECRET', id: 'so-close', title: 'SO CLOSE', how: 'Search a hidden name with a letter or two wrong.', secret: true },
  { g: 'SECRET', id: 'lost-in-orbit', title: 'LOST IN ORBIT', how: 'Catch the flare drifting across the universe.', secret: true },
  { g: 'SECRET', id: 'speedrun', title: 'WARP SPEED', how: 'Find three new easter eggs within one minute.', secret: true },
  { g: 'SECRET', id: 'goodnight', title: 'GOODNIGHT KEPLER', how: 'Visit on 15 November, the day Kepler was switched off in 2018.', secret: true },
  { g: 'SECRET', id: 'launch-day', title: 'LAUNCH DAY', how: 'Visit on 7 March, the day Kepler launched in 2009.', secret: true },
  { g: 'THE FINAL MISSION', id: 'star-gazer', title: 'TRUE STAR GAZER', how: 'Open every star system on the map.' },   // visible from day 1 (ACHIEVEMENTS_V2.md section 7)
];
// Difficulty, shown by the trophy (49-ranks.js): bronze, silver, gold; secret ones get the galaxy cup.
const TIER_OF = {
  rare: ['star-hopper', 'first-rock', 'eight-worlds', 'cousin', 'eden', 'puff', 'tiny', 'ocean-world', 'moon-hunter', 'hidden-oceans', 'galilean', 'uranus-five', 'edge-of-the-sun', 'double', 'lava', 'ancient', 'flare',
         'believer', 'skeptic', 'coin', 'highlighter', 'l2', 'interstellar', 'photo-finish', 'tatooine', 'prophet', 'patience', 'daily', 'cosmic-zoom', 'rare-threads', 'walk-in-closet',
         'tail-chaser', 'ufo-spotter', 'lunar-drivers', 'meet-colossus', 'historic-tour', 'cousins-tour'],
  epic: ['census', 'cartographer', 'dwarf-king', 'asteroid-catcher', 'meteor-catcher', 'runway', 'space-wardrobe', 'mission-control', 'red-fleet', 'rover-roster', 'jupiter-crew', 'sun-chasers', 'curator', 'grand-tour',
         'double-sunset', 'seer', 'cassandra', 'contrarian', 'streak', 'ten-expeditions', 'saturn-seven', 'round-moons'],
};
for (const a of ACHIEVEMENTS) {
  a.tier = a.id === 'star-gazer' ? 'legend' : a.secret ? 'secret' : TIER_OF.rare.includes(a.id) ? 'rare' : TIER_OF.epic.includes(a.id) ? 'epic' : 'common';
}
// Visiting these systems earns a famous-world achievement.
const FAMOUS = { 'Kepler-10': 'first-rock', 'Kepler-90': 'eight-worlds', 'Kepler-452': 'cousin', 'Kepler-186': 'eden',
                 'Kepler-51': 'puff', 'Kepler-37': 'tiny', 'Kepler-138': 'ocean-world' };
const MOON_HOSTS = ['Kepler-1625', 'Kepler-1708'];   // their giants' candidate moons (30d-water-moons.js): MOON HUNTER
// Finding every easter egg in a set earns a collection.
const EGG_SETS = {
  'red-fleet': ['mro', 'odyssey', 'mex', 'tgo', 'curiosity', 'perseverance'],
  'lunar-drivers': ['lunokhod', 'yutu2'],
  'rover-roster': ['sojourner', 'spirit', 'opportunity', 'curiosity', 'perseverance', 'zhurong', 'lunokhod', 'yutu2'],
  'jupiter-crew': ['juno', 'clipper', 'juice', 'lucy'],
  'sun-chasers': ['parker', 'soho', 'solarOrbiter'],
  l2: ['jwst', 'euclid'],
  interstellar: ['voyager', 'voyager2', 'newHorizons'],
  'dwarf-king': ['pluto', 'ceres', 'haumea', 'makemake', 'eris'],
  galilean: ['io', 'europa', 'ganymede', 'callisto'],
  'saturn-seven': ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'],
  'uranus-five': ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'],
};
const PYRAMID_LY = 4600;   // the Great Pyramid of Giza is about 4,600 years old
const session = { unknown: 0, hops: 0, highlights: new Set(), cards: new Set(), unlocks: [] };   // this visit only
const ACH = new Map(ACHIEVEMENTS.map(a => [a.id, a]));

// ---- progress (this browser only; the page works the same without storage)
// The key and the ids never change between site updates (tests/test_web_data.py checks the ids), so a new
// version of the page always finds what an older one saved. Ids this version doesn't know are kept, not
// dropped, so nothing earned is lost if a later version renames or retires something.
const PROGRESS_KEY = 'starmap.progress.v1';
const progress = { eggs: {}, ach: {}, systems: [], toasts: true, seen: '', viewed: [], finalEmblem: 'black-hole', whiteHole: false,
                   calls: {}, notified: [],    // predictions (48b-predictions.js)
                   showcase: [], levels: {}, sound: true, soundChoice: false, clicks: true,   // trophies and the click sound (49b-trophies.js)
                   toured: false,   // first-visit tour (49c-ui.js)
                   daily: { last: '', streak: 0 }, lastExport: '', lastStars: 0,   // 49d-connect.js
                   backdrop: 'animated',   // page background (55-backdrop.js)
                   outfit: '', outfits: [], astroVisits: 0, astroLastRoll: 0, astroDry: 0, astroDays: [],   // the lost astronaut's wardrobe (47c-astronaut.js)
                   comets: 0, asteroids: 0, ufos: 0, meteors: 0,   // sky events caught (05-sky-events.js)
                   model: 'stargazer',   // the case files' score switch (48d-models.js)
                   favoriteWorld: '', motto: '',   // the explorer's identity (49h-profile.js)
                   tours: {}, expedition: { date: '', v: [] }, expeditions: [],   // tours and expeditions (49m-tours.js)
                   moons: [] };   // the moon pages opened (30e-moon-page.js)
// parity:start (tests/test_solar_system.py runs this part in node against the account database's rules)
const ID = /^[\w-]{1,40}$/, DATE = /^\d{4}-\d{2}-\d{2}$/, MOON_NAME = /^[A-Za-z]{2,20}$/;
// A day that exists (not 2026-99-99, and from the year 1 on, as a database date): what the account database's is_day
// accepts for tours and expeditions, so a save never carries one it would refuse.
const realDay = d => typeof d === 'string' && DATE.test(d) && d >= '0001-01-01' && !Number.isNaN(Date.parse(`${d}T00:00:00Z`))
  && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
// The most the account database keeps of each journey list (check_journeys).
// Text the database's jsonb can store: no NUL character and no half of a surrogate pair (a lone part of an emoji),
// either of which makes the whole save fail.
const STORABLE = n => typeof n === 'string' && !n.includes('\0')
  && !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(n);
const JOURNEY_LIMITS = { tours: 40, tourStops: 100, expeditionStops: 20, days: 400, moons: 40, nameChars: 60 };
// The one place the page shapes the journeys (tours, today's expedition, the expeditions done, the moons opened) as
// the account database accepts them: run on every merge and every save, it drops only the bad items and cuts the
// lists to the limits. supabase/tests/journeys.test.sql (made by scripts/accounts/build_journey_cases.py) saves what
// it makes of awkward progress, so the database is shown to accept every value it gives.
function fitJourneys(p) {
  const names = (v, most) => (Array.isArray(v) ? [...new Set(v.filter(n => STORABLE(n)
    && [...n].length < JOURNEY_LIMITS.nameChars))].slice(0, most) : []);   // characters, as the database counts
  const tours = {};
  const saved = p.tours && typeof p.tours === 'object' && !Array.isArray(p.tours) ? p.tours : {};
  for (const [id, t] of Object.entries(saved)) {
    if (Object.keys(tours).length >= JOURNEY_LIMITS.tours) break;
    if (!ID.test(id) || id === '__proto__' || !t || typeof t !== 'object' || !realDay(t.s)) continue;
    tours[id] = { s: t.s, d: realDay(t.d) ? t.d : '', v: names(t.v, JOURNEY_LIMITS.tourStops) };
  }
  const e = p.expedition;
  return {
    tours,
    expedition: e && typeof e === 'object' && realDay(e.date) ? { date: e.date, v: names(e.v, JOURNEY_LIMITS.expeditionStops) }
      : { date: '', v: [] },
    expeditions: Array.isArray(p.expeditions) ? [...new Set(p.expeditions.filter(realDay))].sort().slice(-JOURNEY_LIMITS.days) : [],
    moons: Array.isArray(p.moons) ? [...new Set(p.moons.filter(v => typeof v === 'string' && MOON_NAME.test(v)))].slice(0, JOURNEY_LIMITS.moons) : [],
  };
}
// parity:end
// the same limits as the account database (20261128020000_explorer_identity.sql); the motto uses the card's letters
const FAVORITE = /^[A-Za-z0-9 .+'-]{0,60}$/, MOTTO = /^[A-Za-z0-9 .,/?%:-]{0,40}$/;
function mergeProgress(saved) {   // from storage or an imported file; keeps the earliest date of each
  if (!saved || typeof saved !== 'object') return false;
  for (const kind of ['eggs', 'ach']) {
    const entries = Object.entries(saved[kind] && typeof saved[kind] === 'object' ? saved[kind] : {}).slice(0, 300);
    for (const [id, date] of entries) {
      if (!ID.test(id) || !DATE.test(String(date))) continue;
      if (!progress[kind][id] || date < progress[kind][id]) progress[kind][id] = String(date);
    }
  }
  if (Array.isArray(saved.systems)) {
    const renamed = n => (DATA.aliases || {})[n.toLowerCase()] || n;   // a system NASA lists under another name, now shown by its Kepler name
    progress.systems = [...new Set([...progress.systems, ...saved.systems.filter(n => STORABLE(n) && n.length < 60).map(renamed)])].slice(-200);
  }
  if (typeof saved.toasts === 'boolean') progress.toasts = saved.toasts;
  if (saved.model === 'colossus' || saved.model === 'stargazer') progress.model = saved.model;   // the case files' score switch
  if (typeof saved.seen === 'string' && /^[0-9a-z,]{0,80000}$/.test(saved.seen)) {   // TRUE STAR GAZER: Kepler IDs, base 36
    progress.seen = [...new Set([...progress.seen.split(','), ...saved.seen.split(',')].filter(Boolean))].join(',');
  }
  if (Array.isArray(saved.moons)) progress.moons = [...progress.moons, ...saved.moons.slice(0, 4 * JOURNEY_LIMITS.moons)];   // fitJourneys, below, keeps the good ones
  if (Array.isArray(saved.viewed)) progress.viewed = [...new Set([...progress.viewed, ...saved.viewed.filter(v => ID.test(v))])].slice(0, 300);
  if (saved.finalEmblem === 'white-dwarf' || saved.finalEmblem === 'black-hole') progress.finalEmblem = saved.finalEmblem;
  if (saved.whiteHole === true) progress.whiteHole = true;
  if (typeof saved.outfit === 'string' && ID.test(saved.outfit)) progress.outfit = saved.outfit;
  for (const k of ['astroVisits', 'astroLastRoll', 'astroDry', 'comets', 'asteroids', 'ufos', 'meteors']) {
    if (Number.isFinite(saved[k]) && saved[k] >= 0) progress[k] = Math.max(progress[k], Math.floor(saved[k]));
  }
  if (Array.isArray(saved.astroDays)) progress.astroDays = [...new Set([...progress.astroDays, ...saved.astroDays.filter(d => DATE.test(String(d)))])].slice(-30);
  if (Array.isArray(saved.outfits)) progress.outfits = [...new Set([...progress.outfits, ...saved.outfits.filter(o => typeof o === 'string' && ID.test(o))])].slice(0, 40);
  const calls = saved.calls && typeof saved.calls === 'object' ? Object.entries(saved.calls).slice(0, 2000) : [];
  for (const [koi, c] of calls) {   // [call, date, Star Gazer's call, system, Colossus's call]; the earliest call wins
    if (!/^K\d{5}\.\d{2}$/.test(koi) || !Array.isArray(c) || !['planet', 'not'].includes(c[0]) || !DATE.test(String(c[1]))) continue;
    if (progress.calls[koi] && progress.calls[koi][1] <= c[1]) continue;
    progress.calls[koi] = [c[0], c[1], ['planet', 'not'].includes(c[2]) ? c[2] : '', typeof c[3] === 'string' ? c[3].slice(0, 60) : '',
                           ['planet', 'not'].includes(c[4]) ? c[4] : ''];   // Colossus: giants only, since 1.9.9.1
  }
  if (Array.isArray(saved.showcase)) progress.showcase = saved.showcase.filter(v => typeof v === 'string' && ID.test(v)).slice(-3);
  if (saved.levels && Number.isInteger(saved.levels.census)) progress.levels.census = Math.min(3, Math.max(progress.levels.census || 0, saved.levels.census));
  // The fanfare is on unless the visitor switched it off themselves (an old saved "off" was only the old default).
  if (typeof saved.clicks === 'boolean') progress.clicks = saved.clicks;   // the click sound: on unless the player turned it off
  if (saved.soundChoice === true && typeof saved.sound === 'boolean') { progress.sound = saved.sound; progress.soundChoice = true; }
  if (saved.toured === true) progress.toured = true;
  if (typeof saved.favoriteWorld === 'string' && FAVORITE.test(saved.favoriteWorld)) progress.favoriteWorld = saved.favoriteWorld;
  if (typeof saved.motto === 'string' && MOTTO.test(saved.motto)) progress.motto = saved.motto;
  if (saved.daily && DATE.test(String(saved.daily.last)) && (!progress.daily.last || saved.daily.last > progress.daily.last)) {
    progress.daily = { last: saved.daily.last, streak: Number.isInteger(saved.daily.streak) ? Math.min(9999, Math.max(0, saved.daily.streak)) : 1 };
  }
  if (DATE.test(String(saved.lastExport))) progress.lastExport = saved.lastExport;
  if (Number.isInteger(saved.lastStars)) progress.lastStars = saved.lastStars;
  if (['animated', 'still', 'plain'].includes(saved.backdrop)) progress.backdrop = saved.backdrop;
  // tours (49m-tours.js): the earliest start and done dates win, visited stops add up
  // tours, the expedition and the expeditions done: the two sides joined (the earliest start and done dates win,
  // visited stops add up), then fitJourneys keeps what the account database accepts
  const tours = saved.tours && typeof saved.tours === 'object' && !Array.isArray(saved.tours) ? saved.tours : {};
  for (const [id, t] of Object.entries(tours).slice(0, 4 * JOURNEY_LIMITS.tours)) {   // a huge file is cut first
    if (!ID.test(id) || id === '__proto__' || !t || !realDay(t.s)) continue;
    const have = progress.tours[id] || { s: t.s, d: '', v: [] };
    const done = [have.d, realDay(t.d) ? t.d : ''].filter(Boolean).sort()[0] || '';
    progress.tours[id] = { s: t.s < have.s ? t.s : have.s, d: done, v: [...have.v, ...(Array.isArray(t.v) ? t.v.slice(0, 4 * JOURNEY_LIMITS.tourStops) : [])] };
  }
  if (saved.expedition && realDay(saved.expedition.date) && saved.expedition.date >= progress.expedition.date
      && Array.isArray(saved.expedition.v)) {
    const same = saved.expedition.date === progress.expedition.date ? progress.expedition.v : [];
    progress.expedition = { date: saved.expedition.date, v: [...same, ...saved.expedition.v.slice(0, 4 * JOURNEY_LIMITS.expeditionStops)] };
  }
  if (Array.isArray(saved.expeditions)) progress.expeditions = [...progress.expeditions, ...saved.expeditions.slice(-4 * JOURNEY_LIMITS.days)];
  Object.assign(progress, fitJourneys(progress));
  if (Array.isArray(saved.notified)) progress.notified = [...new Set([...progress.notified, ...saved.notified.filter(k => /^K\d{5}\.\d{2}$/.test(k))])];
  return true;
}
// Saves and backup files carry a format number (a whole number; saves from before it count as 1) and the version of
// the game that wrote them. An older format is upgraded one step at a time as it loads. A backup file from a newer
// format is refused (this page is out of date); progress a newer version saved in this browser is shown but never
// saved over, so nothing it wrote is lost.
const SAVE_FORMAT = 2;
const SAVE_UPGRADES = { 1: saved => saved };   // 1 -> 2: the same fields; only the format number and game version are new
const saveFormatOf = saved => (Number.isInteger(saved?.saveFormat) ? saved.saveFormat : 1);
function upgradeSave(saved) {   // the save in this version's format, or null if it isn't one or is from a newer version
  if (!saved || typeof saved !== 'object' || saveFormatOf(saved) > SAVE_FORMAT) return null;
  for (let f = saveFormatOf(saved); f < SAVE_FORMAT; f++) saved = SAVE_UPGRADES[f](saved);
  return saved;
}
let storageOK = false;   // false in private windows or with site data blocked: progress lasts for this visit
let newerSave = false;   // this browser holds progress from a newer version of the page: show it, don't overwrite it
try {
  const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
  newerSave = !!stored && saveFormatOf(stored) > SAVE_FORMAT;
  mergeProgress(newerSave ? stored : upgradeSave(stored));
  localStorage.setItem('starmap.check', '1');
  localStorage.removeItem('starmap.check');
  storageOK = true;
} catch { /* see above */ }
function saveProgress() {
  if (newerSave) return;
  Object.assign(progress, fitJourneys(progress));   // never a journey value the account database would refuse
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ saveFormat: SAVE_FORMAT, gameVersion: VERSION, ...progress })); } catch { /* see above */ }
}
const today = () => new Date().toISOString().slice(0, 10);

// ---- pop-ups in the corner (they never cover the drawing's controls and leave by themselves)
const toastBox = document.getElementById('toasts');
function toast(kind, title, text, egg, art) {
  if (!progress.toasts) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  const size = art === starGazerTrophy ? 24 : 16;
  el.innerHTML = `${egg ? '<canvas width="40" height="26" aria-hidden="true"></canvas>'
    : `<canvas class="toast-art" width="${size}" height="${size}" aria-hidden="true"></canvas>`}
    <div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
  if (egg) drawEggArt(el.querySelector('canvas'), egg, 0, false);
  else if (art) drawArt(el.querySelector('canvas').getContext('2d'), art, 0, 0, 1, 1);
  toastQueue.push([el, kind === 'legend' ? 9000 : 4200]);
  pumpToasts();
}
// At most three pop-ups at once; the rest wait their turn (none is dropped, so earning several things at
// once never hides the important one).
const toastQueue = [];
function pumpToasts() {
  while (toastBox.children.length < 3 && toastQueue.length) {
    const [el, ms] = toastQueue.shift();
    toastBox.appendChild(el);
    setTimeout(() => el.classList.add('leaving'), ms);
    setTimeout(() => { el.remove(); pumpToasts(); }, ms + 600);
  }
}

function glow() {   // the drawing lights up for a moment
  sys.classList.remove('glow');
  void sys.offsetWidth;   // restart the animation
  sys.classList.add('glow');
  setTimeout(() => sys.classList.remove('glow'), 2400);
}

function achieve(id) {
  if (progress.ach[id] || !ACH.has(id)) return;
  const rankBefore = rankIndex(), badgesBefore = earnedBadges();
  progress.ach[id] = today();
  saveProgress();
  const a = ACH.get(id);
  if (id !== 'star-gazer') toast(`ach tier-${a.tier}`, `${TIERS[a.tier].name} ACHIEVEMENT: ${a.title}`, a.how, null, trophyFor(a));
  fanfare(a.tier);
  afterAchievement(rankBefore, badgesBefore);
  refreshGallery();
}

function unlockEgg(id) {
  const egg = EGG.get(id);
  if (!egg || progress.eggs[egg.id]) return;   // found before: its view opening is answer enough, no pop-up
  progress.eggs[egg.id] = today();   // the key is the egg's own id (from EGGS), never the text that was searched
  saveProgress();
  glow();
  toast('egg', egg.toast, `${egg.name} found! See it in the ⚙ Galleria.`, egg);
  const found = Object.keys(progress.eggs);
  achieve('curious');
  if (found.filter(k => EGG.get(k).kind === 'craft' && k !== 'iss').length >= 5) achieve('mission-control');
  if (found.length === EGGS.length) achieve('grand-tour');
  for (const [set, ids] of Object.entries(EGG_SETS)) if (ids.every(k => progress.eggs[k])) achieve(set);
  const now = Date.now();
  session.unlocks = [...session.unlocks.filter(t => now - t < 60_000), now];
  if (session.unlocks.length >= 3) achieve('speedrun');
  refreshGallery();
}

// Which easter egg a search found (called by lookup() after it opened one).
function eggForQuery(q) {
  if (dwarfFor(q)) return dwarfFor(q);
  if (moonEggFor(q)) return moonEggFor(q);
  if (HOME_QUERY.test(q)) return 'sun';
  if (ISS_QUERY.test(q)) return 'iss';
  if (KEPLER_QUERY.test(q)) return 'kepler';
  const craft = craftFocus(q);
  return craft ? craftEggId(craft) : null;
}

function systemOpened(s) {   // from select(): counts systems for the achievements
  const name = s[COL.name];
  starSeen(s);
  if (!progress.systems.includes(name)) {
    progress.systems.push(name);
    if (progress.systems.length > 200) progress.systems.shift();
    saveProgress();
  }
  const n = progress.systems.length;
  achieve('first-light');
  if (n >= 10) achieve('star-hopper');
  if (n >= 50) achieve('census');
  const hour = new Date().getHours();
  if (hour < 4) achieve('night');
  if (FAMOUS[name]) achieve(FAMOUS[name]);
  if (MOON_HOSTS.includes(name) && MOON_HOSTS.every(h => progress.systems.includes(h))) achieve('moon-hunter');
  dailyCheck(s);
  tourVisit(name);   // 49m-tours.js
  if (TAGS.twosuns && s[COL.tags] & TAGS.twosuns) {
    achieve('tatooine');
    if (twoSunCount() >= TWO_SUN_STARS.length) achieve('double-sunset');
  }
  if (s[COL.dist] != null && s[COL.dist] * LY_PER_PC > PYRAMID_LY) achieve('ancient');
  const sg = s[COL.sg];
  if (sg != null) {
    if (sg >= 0.9) achieve('believer');
    if (sg <= 0.1) achieve('skeptic');
    if (sg >= 0.4 && sg <= 0.6) achieve('coin');
  }
}

// How far along a counting achievement is: [done, needed], or null.
function achProgress(a) {
  const craft = Object.keys(progress.eggs).filter(k => EGG.get(k)?.kind === 'craft' && k !== 'iss').length;
  const counts = {
    'star-hopper': [progress.systems.length, 10], census: [progress.systems.length, 50], 'mission-control': [craft, 5],
    'grand-tour': [EGGS.filter(e => progress.eggs[e.id]).length, EGGS.length], cartographer: [session.hops, 25],
    curator: [session.cards.size, 10], highlighter: [session.highlights.size, Object.keys(HIGHLIGHTS).length],
  };
  if (a.id === 'ten-expeditions') return [progress.expeditions.length, EXPEDITION_GOAL];
  if (a.id === 'double-sunset') return [twoSunCount(), TWO_SUN_STARS.length];
  if (a.id === 'star-gazer') return [gazeCount(), gazeTotal()];
  if (EGG_SETS[a.id]) return [EGG_SETS[a.id].filter(k => progress.eggs[k]).length, EGG_SETS[a.id].length];
  return counts[a.id] || null;
}

const TWO_SUN_STARS = TAGS.twosuns ? STARS.filter(s => s[COL.tags] & TAGS.twosuns) : [];
const twoSunCount = () => TWO_SUN_STARS.filter(s => seenStars.has(starKey(s))).length;
function tatooineFound() {   // searching "tatooine"
  toast('badge', "YES, IT'S REAL", 'Kepler-16 b circles two suns, like Tatooine. Kepler found it in 2011.', null, BADGES['TWO SUNS'].art);
}

// Small hooks from the rest of the page.
function systemDetailShown(detail) {   // showSystem / showUnconfirmed, once the details are loaded
  if ((detail.nstars ?? 1) > 1) achieve('double');
  if (detail.planets.some(p => (p.teq ?? 0) >= 1500)) achieve('lava');
}
function noSignal() { if (++session.unknown >= 5) achieve('hollow'); }

// ---- "so close": a failed search that is a letter or two off an easter egg's name (or Tatooine)
const NEAR_NAMES = [...EGGS.flatMap(e => [[e.name, e.id], [e.query, e.id]]),
  ['James Webb', 'jwst'], ['Webb', 'jwst'], ['Voyager 1', 'voyager'], ['Voyager 2', 'voyager2'], ['Hubble', 'hubble'], ['Hail Mary', 'hailmary'], ['Opportunity', 'opportunity'], ['Spirit', 'spirit'], ['Zhurong', 'zhurong'], ['Lunokhod', 'lunokhod'], ['Yutu', 'yutu2'], ['Parker', 'parker'],
  ['Osiris Rex', 'apex'], ['Tatooine', null]];
const nearForm = s => String(s).toLowerCase().replace(/[-_.]/g, ' ').replace(/^the /, '').trim();
function editDistance(a, b) {   // Levenshtein, one row at a time
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
function nearMiss(query) {   // from lookup(), after NO SIGNAL
  const q = nearForm(query);
  if (q.length < 4) return;
  let best = null, bestD = Infinity;
  for (const [name, id] of NEAR_NAMES) {
    const n = nearForm(name);
    if (/\d/.test(q) && !/\d/.test(n)) continue;   // "kepler 1234" is a catalogue number, not a misspelt "kepler"
    const d = editDistance(q, n);
    if (d < bestD) { best = [name, id]; bestD = d; }
  }
  if (!best || bestD > (q.length >= 7 ? 2 : 1)) return;
  const [name, id] = best, found = id ? progress.eggs[id] : progress.ach.tatooine;
  // Already found: name it. Not found yet: only say it's close, so the hunt stays a hunt.
  if (found) toast('egg', 'DID YOU MEAN…', `${id ? EGG.get(id).name : name}? Check the spelling and search again.`, id ? EGG.get(id) : null);
  else toast('egg', 'SO CLOSE!', "That's a letter or two off something hidden here. Check the spelling and try again.");
  achieve('so-close');
}
function arrowHop() { if (++session.hops >= 25) achieve('cartographer'); }
function highlightTried(key) {
  session.highlights.add(key);
  if (session.highlights.size >= Object.keys(HIGHLIGHTS).length) achieve('highlighter');
}

// ---- drawing an easter egg on a small canvas, in colour or as a silhouette with a "?"
function drawEggArt(canvas, egg, t, silhouette) {
  const w = canvas.width, h = canvas.height;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const ctx = off.getContext('2d');
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  if (egg.kind === 'sun') {
    const r = Math.max(3, Math.floor(h / 6));
    for (const [k, orbit, art, size] of [[0, r + 6, 'mercury', 1], [1, r + 11, 'earth', 2], [2, r + 18, 'jupiter', 3]]) {
      const a = t * (0.9 - k * 0.3) + k * 2;
      solarPlanet(ctx, cx + orbit * Math.cos(a), cy + orbit * 0.42 * Math.sin(a), { art, size, noMoon: true }, -Math.cos(a), -Math.sin(a), t);
    }
    disc(ctx, cx, cy, r, '#ffd34d');
    disc(ctx, cx - 1, cy - 1, Math.max(1, r - 2), '#fff1b0');
  } else if (egg.kind === 'martian') {
    drawMartianBase(ctx, w, h, t, 0.75);
  } else if (egg.kind === 'dwarf') {
    dwarfBody(ctx, cx, cy, Math.floor(h / 3), DWARFS[egg.id], -0.8, -0.6, t * 2);
  } else if (egg.kind === 'moon') {
    moonEggBody(ctx, cx, cy, Math.floor(h / 3), egg.id);
  } else if (egg.kind === 'site') {
    drawLaunchSite(ctx, w, h, t, egg.site, false, silhouette);
  } else if (egg.kind === 'kepler') {
    const px = Math.max(1, Math.min(Math.floor((w - 4) / KEPLER_W), Math.floor((h - 4) / KEPLER_H)));
    keplerSprite(ctx, cx - Math.floor(KEPLER_W * px / 2), cy - Math.floor(KEPLER_H * px / 2), px, silhouette ? null : (t / 3) % 1);
  } else {
    const [sw, sh] = spriteSize(egg.art);
    const px = Math.max(1, Math.min(Math.floor((w - 4) / sw), Math.floor((h - 4) / sh)));
    const bob = REDUCED_MOTION || silhouette ? 0 : Math.round(Math.sin(t * 1.5));
    craftSprite(ctx, egg.art, cx - Math.floor(sw * px / 2), cy - Math.floor(sh * px / 2) + bob, px);
  }
  const out = canvas.getContext('2d');
  out.clearRect(0, 0, w, h);
  if (silhouette) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#1c2245';
    ctx.fillRect(0, 0, w, h);
    out.drawImage(off, 0, 0);
    const q = Math.max(1, Math.floor(h / 14));   // the question mark, scaled
    out.fillStyle = '#ffd34d';
    QUESTION.forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === '1') out.fillRect(cx - Math.floor(5 * q / 2) + x * q, cy - Math.floor(7 * q / 2) + y * q, q, q);
    }));
  } else {
    out.drawImage(off, 0, 0);
  }
}

// ---- the Galleria dialog
const galleryDialog = document.getElementById('gallery');
const panes = { eggs: document.getElementById('pane-eggs'), ach: document.getElementById('pane-ach'),
                pred: document.getElementById('pane-pred'), log: document.getElementById('pane-log'), profile: document.getElementById('pane-profile'), sky: document.getElementById('pane-sky'), tours: document.getElementById('pane-tours'), journal: document.getElementById('pane-journal'),   // log: 49g-log.js (preview)
                set: document.getElementById('pane-set') };
let detailEgg = null, detailFrame = 0;
const blanks = name => [...name].map(ch => (/[A-Za-z0-9]/.test(ch) ? '_' : ch === ' ' ? ' ' : ch)).join('');

function renderEggs() {
  const found = EGGS.filter(e => progress.eggs[e.id]).length;
  if (detailEgg) return renderDetail(detailEgg);
  panes.eggs.innerHTML = `
    ${dailyCard()}
    <p class="gallery-progress"><b>${found} / ${EGGS.length}</b> FOUND
      <span class="bar" aria-hidden="true"><span></span></span></p>
    <p class="note">Each silhouette is a hidden easter egg. Read the clue, guess the name, then type it in the
      search bar. Found ones light up: open them to compare the pixel art with the real thing.</p>
    <ul class="egg-grid">${EGGS.map(e => {
      const got = Boolean(progress.eggs[e.id]);
      return `<li><button type="button" class="egg-card${got ? ' found' : ''}" data-egg="${esc(e.id)}"
          aria-label="${got ? esc(e.name) : 'Unknown easter egg'}: ${got ? 'found, open its story' : esc(e.clue)}">
        <canvas width="64" height="40" aria-hidden="true"></canvas>
        <span class="egg-name">${got ? esc(e.name) : esc(blanks(e.name))}</span>
        <span class="egg-clue">${got ? `★ ${esc(e.toast)}` : esc(e.clue)}</span></button></li>`;
    }).join('')}</ul>`;
  panes.eggs.querySelector('.bar span').style.width = `${Math.round(100 * found / EGGS.length)}%`;
  panes.eggs.querySelectorAll('.egg-card').forEach(b => {
    const egg = EGG.get(b.dataset.egg);
    drawEggArt(b.querySelector('canvas'), egg, 1, !progress.eggs[egg.id]);
    b.addEventListener('click', () => openEggCard(egg));
  });
}

function openEggCard(egg) {
  detailEgg = egg;
  dealEggFacts(egg.id);   // 48c-egg-facts.js: a fresh order of its fun facts each time the card opens
  if (progress.eggs[egg.id]) { session.cards.add(egg.id); if (session.cards.size >= 10) achieve('curator'); }
  renderDetail(egg);
}
// ◀ ▶ on the card's edges (and the arrow keys) step through every card, wrapping round, found or not.
function stepEggCard(dir) {
  if (!detailEgg) return;
  openEggCard(EGGS[(EGGS.indexOf(detailEgg) + dir + EGGS.length) % EGGS.length]);
  panes.eggs.querySelector(dir > 0 ? '.egg-step.next' : '.egg-step.prev')?.focus();
}

function renderDetail(egg) {
  const got = Boolean(progress.eggs[egg.id]);
  const credit = egg.ref && window.STARMAP_GALLERY ? window.STARMAP_GALLERY[egg.ref] : null;
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;
  const real = !got ? ''
    : credit?.img ? `<figure class="morph">
        <canvas width="240" height="160" role="img" aria-label="${esc(credit.what)}"></canvas>
        <input type="range" min="0" max="100" value="0" step="1" aria-label="Slide from the real photo to the pixel art">
        <span class="morph-ends" aria-hidden="true"><span>PHOTO</span><span>PIXEL ART</span></span>
        <figcaption>THE REAL THING · ${esc(credit.what)} · ${link(credit.link, `credit: ${credit.credit}`)}</figcaption></figure>`
    : `<figure class="no-photo"><figcaption>THE REAL THING · ${credit
        ? `${esc(credit.what)}: the picture is credited to ESA, so it isn't copied here; ${link(credit.link, `see it (${credit.credit})`)}`
        : egg.kind === 'moon' ? `the pixel art is drawn from NASA's photo; ${link(egg.link, egg.linkLabel)}`
        : `no NASA photo; ${link(egg.link, egg.linkLabel || 'see ESA\'s mission page')}`}</figcaption></figure>`;
  const at = EGGS.indexOf(egg), nameOf = e => (progress.eggs[e.id] ? e.name : 'a hidden egg');
  const prev = EGGS[(at - 1 + EGGS.length) % EGGS.length], next = EGGS[(at + 1) % EGGS.length];
  panes.eggs.innerHTML = `
    <p class="egg-top"><button type="button" class="ghost back">◂ BACK</button>
      <span class="egg-count">CARD ${at + 1} / ${EGGS.length}</span></p>
    <div class="egg-nav">
    <button type="button" class="ghost egg-step prev" aria-label="Previous card: ${esc(nameOf(prev))}" title="Previous card (←)">◀</button>
    <div class="egg-body">
    <div class="egg-detail${got ? ' found' : ''}">
      <figure><canvas width="128" height="80" aria-hidden="true"></canvas>
        <figcaption>${got ? 'PIXEL ART' : 'NOT FOUND YET'}</figcaption></figure>
      ${real}
    </div>
    ${got && egg.id === 'sun' ? planetStrip() : ''}
    ${got && egg.refs ? refStrip(egg) : ''}
    ${got && egg.film ? `<p class="note">Film stills belong to the studio, so they aren't copied here: see ${link(egg.film[0], egg.film[1])}</p>` : ''}
    <h3 class="facts-title">${got ? esc(egg.name.toUpperCase()) : esc(blanks(egg.name))}</h3>
    ${got ? `<p class="egg-badge">★ ${esc(egg.toast)} · found ${esc(progress.eggs[egg.id])}</p><p>${esc(egg.story)}</p>
        <button type="button" class="show-me">SHOW ME</button>
        ${eggFactsHtml(egg)}`
      : `<p class="egg-clue big-clue">${esc(egg.clue)}</p>
        <p>Know it? Type its name in the search bar.</p><button type="button" class="guess">TAKE A GUESS</button>`}
    </div>
    <button type="button" class="ghost egg-step next" aria-label="Next card: ${esc(nameOf(next))}" title="Next card (→)">▶</button>
    </div>`;
  const canvas = panes.eggs.querySelector('.egg-detail canvas');
  cancelAnimationFrame(detailFrame);
  let last = 0;
  const step = now => {   // animate the found egg while its card is open (~15 fps)
    if (!galleryDialog.open || detailEgg !== egg) return;
    if (now - last > 66) { drawEggArt(canvas, egg, now / 1000, !got); last = now; }
    if (got && !REDUCED_MOTION) detailFrame = requestAnimationFrame(step);
  };
  drawEggArt(canvas, egg, 1, !got);
  const morph = panes.eggs.querySelector('.morph');
  if (morph) photoToPixels(morph, credit.img, egg);
  if (got && !REDUCED_MOTION) detailFrame = requestAnimationFrame(step);
  panes.eggs.querySelector('.back').addEventListener('click', () => { detailEgg = null; renderEggs(); });
  panes.eggs.querySelector('.egg-step.prev').addEventListener('click', () => stepEggCard(-1));
  panes.eggs.querySelector('.egg-step.next').addEventListener('click', () => stepEggCard(1));
  panes.eggs.querySelector('.show-me')?.addEventListener('click', () => {
    galleryDialog.close();
    input.value = egg.query;
    lookup(egg.query);
    sys.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  });
  panes.eggs.querySelector('.guess')?.addEventListener('click', () => {
    galleryDialog.close();
    input.value = '';
    input.focus();
  });
}

// Pixelation slider: drag from the real photo (0) to the pixel art (100). Up to 80 the photo is drawn
// at lower and lower resolution (blocks of 1 to 16 pixels) with fewer and fewer colours; from 80 on it
// fades into the sprite. The photo comes from this site, so the canvas may read its pixels.
let morphHold = null;   // PHOTO FINISH redraws the Galleria; the card it was earned on keeps its slider at the end
function photoToPixels(fig, src, egg) {
  const canvas = fig.querySelector('canvas'), slider = fig.querySelector('input');
  const ctx = canvas.getContext('2d'), photo = new Image();
  const small = document.createElement('canvas'), sctx2 = small.getContext('2d', { willReadFrequently: true });
  const sprite = document.createElement('canvas');
  const draw = () => {
    const v = Number(slider.value), W = canvas.width, H = canvas.height, k = W / 240;   // k: canvas pixels per shown pixel
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, W, H);
    if (!photo.complete || !photo.naturalWidth) return;
    const f = Math.min(v, 80) / 80;
    const block = Math.max(1, Math.round((1 + f ** 1.6 * 15) * k));
    if (block === 1) ctx.drawImage(photo, 0, 0, W, H);
    else {
      small.width = Math.ceil(W / block); small.height = Math.ceil(H / block);
      sctx2.imageSmoothingEnabled = true;
      sctx2.drawImage(photo, 0, 0, small.width, small.height);
      const levels = Math.round(256 - f ** 0.7 * 250);   // 256 -> 6 shades per channel
      if (levels < 256) {
        const data = sctx2.getImageData(0, 0, small.width, small.height);
        const step = 255 / (levels - 1);
        for (let i = 0; i < data.data.length; i += 4) {
          for (let c = 0; c < 3; c++) data.data[i + c] = Math.round(Math.round(data.data[i + c] / step) * step);
        }
        sctx2.putImageData(data, 0, 0);
      }
      ctx.drawImage(small, 0, 0, small.width * block, small.height * block);
    }
    if (v > 80) {   // the last stretch: our sprite fades in over the blocks
      const a = (v - 80) / 20;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#070b1a';
      ctx.fillRect(0, 0, W, H);
      sprite.width = Math.floor(W / 3 / k); sprite.height = Math.floor(H / 3 / k);
      drawEggArt(sprite, egg, 1, false);
      ctx.drawImage(sprite, 0, 0, sprite.width * 3 * k, sprite.height * 3 * k);
      ctx.globalAlpha = 1;
    }
  };
  photo.addEventListener('load', () => {
    canvas.width = Math.max(240, photo.naturalWidth);   // the photo's own resolution, shown 240 wide (or less if tall)
    canvas.height = Math.round(canvas.width * photo.naturalHeight / photo.naturalWidth);
    draw();
  });
  photo.src = src;
  if (morphHold === egg.id) slider.value = slider.max;   // redrawn by the achievement below: stay on the pixel art
  slider.addEventListener('input', () => {
    draw();
    if (slider.value === slider.max) { morphHold = egg.id; achieve('photo-finish'); morphHold = null; }
  });
  draw();
}

// The Solar System's card: real photos of the Sun, the planets and the Moon (natural colour).
const PHOTO_STRIP = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
function planetStrip() {
  const credits = window.STARMAP_GALLERY || {};
  const items = PHOTO_STRIP.filter(k => credits[k]?.img).map(k => `
    <li><a href="${esc(credits[k].link)}" target="_blank" rel="noopener noreferrer" title="${esc(credits[k].what)} · ${esc(credits[k].credit)}">
      <img src="${esc(credits[k].img)}" alt="${esc(credits[k].what)}" loading="lazy" width="64" height="64">
      <span>${esc(k.toUpperCase())}</span></a></li>`).join('');
  return items ? `<ul class="planet-strip" aria-label="Real photos of the Sun and planets">${items}</ul>
    <p class="note">Real photos in natural colour (NASA): hover or tap one for its source. Sizes not to scale.</p>` : '';
}

// More references for one easter egg (e.g. The Martian): NASA pictures shown as concept work beside the pixel art.
function refStrip(egg) {
  const credits = window.STARMAP_GALLERY || {};
  const items = egg.refs.filter(([k]) => credits[k]?.img).map(([k, label]) => `
    <li><a href="${esc(credits[k].link)}" target="_blank" rel="noopener noreferrer" title="${esc(credits[k].what)} · ${esc(credits[k].credit)}">
      <img src="${esc(credits[k].img)}" alt="${esc(credits[k].what)}" loading="lazy" width="64" height="64">
      <span>${esc(label)}</span></a></li>`).join('');
  return items ? `<ul class="planet-strip" aria-label="References">${items}</ul>
    <p class="note">References used for the pixel art (NASA): hover or tap one for what it shows and its source.</p>` : '';
}

function renderAchievements() {
  const got = ACHIEVEMENTS.filter(a => progress.ach[a.id]).length;
  const i = rankIndex(), next = nextStage(), badges = earnedBadges();
  const groups = [...new Set(ACHIEVEMENTS.map(a => a.g))].filter(g => g !== 'THE FINAL MISSION');
  const isNew = a => progress.ach[a.id] && !progress.viewed.includes(a.id);
  const card = a => {
    const on = progress.ach[a.id], hidden = a.secret && !on, prog = !on && !hidden && achProgress(a);
    return `<li class="${on ? 'on' : ''} tier-${a.tier}" data-ach="${esc(a.id)}" role="button" tabindex="0"
      aria-label="${hidden ? 'Secret achievement' : esc(a.title)}: open its hologram">
      <canvas width="16" height="16" data-trophy="${on ? a.id : 'lock'}" aria-hidden="true"></canvas>
      <div><b>${hidden ? '???' : esc(a.title)}${isNew(a) ? ' <em class="new">NEW</em>' : ''}</b>
        <span>${hidden ? esc(secretHint(a) || 'A secret achievement. Keep exploring.') : esc(a.how)}</span>
        ${prog ? `<span class="ach-bar"><span data-w="${Math.round(100 * Math.min(1, prog[0] / prog[1]))}"></span></span>
          <span class="ach-progress">${fmt(Math.min(prog[0], prog[1]))} / ${fmt(prog[1])}</span>` : ''}
        <span class="ach-meta">${hidden ? '' : TIERS[a.tier].name}${on ? ` · earned ${esc(niceDate(on))}` : ''}${esc(levelText(a))}</span></div></li>`;
  };
  panes.ach.innerHTML = `
    <div class="rank-panel">
      <canvas class="rank-big" width="16" height="16" data-stage="${i}" aria-hidden="true"></canvas>
      <div><b>YOUR STAR: ${esc(rankName(i))}</b><span>${esc(STAGES[i].about)}</span>
        <span class="ach-progress">${got} / ${ACHIEVEMENTS.length} achievements${next ? ` · next: ${esc(next.stage.name)} in ${plural(next.left, 'more')}` : ''}</span>
        <ol class="ladder" aria-label="The life of your star">${STAGES.map((st, k) => `<li title="${esc(st.name)}: ${
          Number.isFinite(st.at) ? `${st.at} achievements` : 'TRUE STAR GAZER'}"><canvas width="16" height="16" data-stage="${k}" data-locked="${k > i ? 1 : 0}"></canvas></li>`).join('')}</ol></div>
    </div>
    <p><button type="button" class="ghost" id="share-card">DOWNLOAD MY EXPLORER CARD</button></p>
    <h3 class="facts-title">BADGES <span class="ach-count">${badges.length} / ${Object.keys(BADGES).length}</span></h3>
    <ul class="badge-shelf">${Object.entries(BADGES).map(([g, b]) => `<li class="${badges.includes(g) ? 'on' : ''}">
      <canvas width="16" height="16" data-badge="${esc(g)}" data-locked="${badges.includes(g) ? 0 : 1}" aria-hidden="true"></canvas>
      <b>${badges.includes(g) ? esc(b.name) : '? ? ?'}</b><span>complete ${esc(g.toLowerCase())}</span></li>`).join('')}</ul>
    ${gazeCard()}
    ${groups.map(g => {
      const list = ACHIEVEMENTS.filter(a => a.g === g);
      return `<h3 class="facts-title">${esc(g)} <span class="ach-count">${list.filter(a => progress.ach[a.id]).length} / ${list.length}</span></h3>
      <canvas class="constellation" width="160" height="46" data-constellation="${esc(g)}" aria-hidden="true"></canvas>
      <ul class="ach-list">${list.map(card).join('')}</ul>`;
    }).join('')}`;
  panes.ach.querySelectorAll('[data-w]').forEach(el => { el.style.width = `${el.dataset.w}%`; });
  paintRankArt(panes.ach);
  panes.ach.querySelector('#share-card').addEventListener('click', shareCard);
  panes.ach.querySelectorAll('li[data-ach]').forEach(li => {
    li.addEventListener('click', () => openHologram(li.dataset.ach));
    li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openHologram(li.dataset.ach); } });
  });
  startAchievementsAnimation();
  const earned = ACHIEVEMENTS.filter(a => progress.ach[a.id]).map(a => a.id);
  if (earned.some(id => !progress.viewed.includes(id))) { progress.viewed = earned; saveProgress(); }
}

function refreshGallery() {
  if (!galleryDialog.open) return;
  if (!panes.eggs.hidden) renderEggs();
  if (!panes.ach.hidden) renderAchievements();
}

// Settings: is progress being kept, and a backup file to download or load.
const storageNote = document.getElementById('set-storage');
async function renderSettings() {
  if (newerSave) {
    storageNote.textContent = '⚠ A newer version of the star map saved your progress in this browser. Reload the ' +
      'page to update it: until then, nothing from this visit is saved, so your progress stays as it was.';
    return;
  }
  if (!storageOK) {
    storageNote.textContent = '⚠ This browser isn\'t saving your progress (a private window, or site data is ' +
      'blocked). It will be lost when you close the page: download it below to keep it.';
    return;
  }
  document.getElementById('set-final').hidden = !progress.ach['star-gazer'];
  document.getElementById('set-final-emblem').value = progress.finalEmblem;
  const note = kept => `✓ Saved in this browser: updates to the site keep it.${kept} It's only lost if this ` +
    'site\'s data is cleared, in a private window, or on another browser or device: keep an Explorer Archive for those.';
  storageNote.textContent = note('');   // right away; the browser's answer below only adds to it
  try { if (await navigator.storage?.persisted?.()) storageNote.textContent = note(' Protected from automatic clean-up.'); } catch { /* older browser */ }
}
// The Explorer Archive (docs/plans/EXPLORER_JOURNEY.md A2): one file for a backup, a move to another browser and,
// later, the cloud copy. It is the saved progress itself (what mergeProgress reads back), plus a summary and the
// Captain's Log for people reading the file; loading ignores those two, since they are rebuilt from the rest.
function explorerArchive() {
  return { app: 'kepler-star-map', kind: 'explorer-archive', saveFormat: SAVE_FORMAT, gameVersion: VERSION,
           exportedAt: new Date().toISOString(),
           summary: { achievements: `${Object.keys(progress.ach).filter(id => ACH.has(id)).length} / ${ACHIEVEMENTS.length}`,
                      easterEggs: `${Object.keys(progress.eggs).filter(id => EGG.has(id)).length} / ${EGGS.length}`,
                      calls: Object.keys(progress.calls).length, systemsOpened: progress.systems.length },
           ...progress,
           log: logEntries().map(e => [e.date, e.kind, e.title]) };
}
document.getElementById('set-export').addEventListener('click', () => {
  const file = new Blob([JSON.stringify(explorerArchive(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = `kepler-explorer-archive-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  try { navigator.storage?.persist?.(); } catch { /* best effort: ask the browser to keep our data */ }
});
const importInput = document.getElementById('set-import-file');
document.getElementById('set-import').addEventListener('click', () => importInput.click());
importInput.addEventListener('change', async () => {
  const file = importInput.files[0];
  importInput.value = '';
  if (!file) return;
  let ok = false, newer = false;
  try {
    const saved = file.size < 500_000 ? JSON.parse(await file.text()) : null;   // an archive, or an older backup file
    newer = saveFormatOf(saved) > SAVE_FORMAT;
    ok = !newer && mergeProgress(upgradeSave(saved));
  } catch { ok = false; }
  if (ok) { syncSeen(); saveProgress(); renderHeaderRank(); }
  resetNote.textContent = ok ? 'Explorer Archive loaded and merged with what you had.'
    : newer ? 'That file comes from a newer version of the star map: reload the page to update it, then load the file again.'
    : 'That file isn\'t an Explorer Archive (or an older star map progress file).';
});

function showTab(name) {
  for (const [key, pane] of Object.entries(panes)) {
    const tab = document.getElementById(`tab-${key}`);
    tab.setAttribute('aria-selected', String(key === name));
    tab.tabIndex = key === name ? 0 : -1;
    pane.hidden = key !== name;
  }
  if (name === 'eggs') renderEggs();
  if (name === 'ach') renderAchievements();
  if (name === 'set') renderSettings();
  if (name === 'pred') renderPredictions();
  if (name === 'log') renderLog();
  if (name === 'profile') renderProfile();   // 49h-profile.js (preview)
  if (name === 'sky') renderNightSky();   // 49i-night-sky.js
  if (name === 'tours') renderTours();   // 49m-tours.js
  if (name === 'journal') renderJournal();   // 49n-journal.js
}
const tabs = [...document.querySelectorAll('#gallery [role="tab"]')];
tabs.forEach(tab => {
  tab.addEventListener('click', () => showTab(tab.id.slice(4)));
  tab.addEventListener('keydown', e => {   // arrow keys move between tabs
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    const shown = tabs.filter(t => !t.hidden), at = shown.indexOf(tab);   // a preview tab may be hidden
    const next = shown[(at + dir + shown.length) % shown.length];
    next.focus();
    showTab(next.id.slice(4));
  });
});
document.getElementById('open-gallery').addEventListener('click', () => {
  detailEgg = null;
  galleryDialog.showModal();
  showTab('eggs');
});
document.getElementById('gallery-close').addEventListener('click', () => galleryDialog.close());
galleryDialog.addEventListener('click', e => { if (e.target === galleryDialog) galleryDialog.close(); });   // click outside
galleryDialog.addEventListener('close', () => cancelAnimationFrame(detailFrame));
galleryDialog.addEventListener('keydown', e => {
  if (!detailEgg || panes.eggs.hidden || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest('input, select, textarea, [role="tab"]')) return;
  e.preventDefault();
  stepEggCard(e.key === 'ArrowRight' ? 1 : -1);
});

const soundSetting = document.getElementById('set-sound');
soundSetting.checked = progress.sound;
soundSetting.addEventListener('change', () => { progress.sound = soundSetting.checked; progress.soundChoice = true; saveProgress(); if (progress.sound) fanfare('rare'); });
const clickSetting = document.getElementById('set-clicks');
clickSetting.checked = progress.clicks;
clickSetting.addEventListener('change', () => { progress.clicks = clickSetting.checked; saveProgress(); });
const toastSetting = document.getElementById('set-toasts');
toastSetting.checked = progress.toasts;
toastSetting.addEventListener('change', () => { progress.toasts = toastSetting.checked; saveProgress(); });
const resetButton = document.getElementById('set-reset'), resetNote = document.getElementById('set-reset-note');
resetButton.addEventListener('click', () => {
  if (resetButton.dataset.armed !== '1') {   // ask twice
    resetButton.dataset.armed = '1';
    resetButton.textContent = 'SURE? CLICK AGAIN';
    resetNote.textContent = 'This forgets every easter egg, achievement and prediction in this browser (download a backup first?).';
    return;
  }
  const finished = Boolean(progress.ach['star-gazer']) || progress.whiteHole;
  Object.assign(progress, { eggs: {}, ach: {}, systems: [], seen: '', viewed: [], whiteHole: finished, calls: {}, notified: [],
                            showcase: [], levels: {}, daily: { last: '', streak: 0 }, moons: [] });
  syncSeen();
  saveProgress();
  renderHeaderRank();
  resetButton.dataset.armed = '';
  resetButton.textContent = 'RESET PROGRESS';
  resetNote.textContent = 'Progress reset. Happy hunting!';
});

// Anniversaries: visiting on Kepler's launch day or the day it was switched off (after the page has loaded).
queueMicrotask(() => {
  const d = new Date();
  if (d.getMonth() === 2 && d.getDate() === 7) achieve('launch-day');
  if (d.getMonth() === 10 && d.getDate() === 15) achieve('goodnight');
});
document.getElementById('set-final-emblem').addEventListener('change', e => {
  progress.finalEmblem = e.target.value === 'white-dwarf' ? 'white-dwarf' : 'black-hole';
  saveProgress();
  renderHeaderRank();
});
info.addEventListener('click', e => { if (e.target.closest('a[href*="aladin"]')) achieve('sky'); });
