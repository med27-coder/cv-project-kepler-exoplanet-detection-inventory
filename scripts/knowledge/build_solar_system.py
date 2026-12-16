"""The Solar System's worlds with a source on every value (SSR-1): knowledge/solar-system/bodies.json.

    .venv\\Scripts\\python scripts\\knowledge\\build_solar_system.py           # download, build, validate, write
    .venv\\Scripts\\python scripts\\knowledge\\build_solar_system.py --cached  # reuse the last download (build/solar/)
    .venv\\Scripts\\python scripts\\knowledge\\build_solar_system.py --check   # fail if the file is out of date

docs/plans/SOLAR_SYSTEM_RENAISSANCE.md, SSR-1. The eight planets, the five dwarf planets the IAU recognises and the 19
moons large enough to be round (the owner's choice, SSR-D2), one record each. Every value is an object with its value,
unit and the id of its source; every source has a name, an https URL and the date it was read. A value without a
source, or a source without a URL, stops the build: nothing is written (the advisor notes' rule, "no source URL =
import failure"). A value worked out from others (a moon's mass from its GM) says how, and cites what it came from.

Sources, all trust level auto (NASA and JPL; the owner's decision of 12 Dec 2026 for JPL):
- NASA's Planetary Fact Sheet (NSSDCA): the planets and Pluto.
- NASA JPL Solar System Dynamics: the moons' size, density and GM, their orbits, and who discovered them.
- NASA JPL Small-Body Database API: Ceres, Haumea, Makemake and Eris (orbit, size, GM, rotation, discovery).
- NASA's planet pages, for the three planets found in modern times; each curated line is checked against its page
  when the page is read (the year and the discoverer's name must appear on it), so a typo cannot pass.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'build' / 'solar'
OUT = ROOT / 'knowledge' / 'solar-system' / 'bodies.json'
SCHEMA = ROOT / 'knowledge' / 'schema' / 'solar-body.schema.json'
G = 6.67430e-11   # CODATA 2018, m3 kg-1 s-2

SOURCES = {
    'nasa-factsheet': ('NASA Planetary Fact Sheet (metric), NSSDCA', 'nasa-archive',
                       'https://nssdc.gsfc.nasa.gov/planetary/factsheet/'),
    'jpl-sat-phys': ('NASA JPL Solar System Dynamics: planetary satellite physical parameters', 'jpl',
                     'https://ssd.jpl.nasa.gov/sats/phys_par/'),
    'jpl-sat-elem': ('NASA JPL Solar System Dynamics: planetary satellite mean elements', 'jpl',
                     'https://ssd.jpl.nasa.gov/sats/elem/'),
    'jpl-sat-disc': ('NASA JPL Solar System Dynamics: planetary satellite discovery circumstances', 'jpl',
                     'https://ssd.jpl.nasa.gov/sats/discovery.html'),
    'nasa-uranus': ("NASA Science: Uranus facts", 'nasa-archive', 'https://science.nasa.gov/uranus/facts/'),
    'nasa-neptune': ("NASA Science: Neptune facts", 'nasa-archive', 'https://science.nasa.gov/neptune/neptune-facts/'),
    'nasa-pluto': ('NASA StarChild: when were the planets discovered, and by whom', 'nasa-archive',
                   'https://starchild.gsfc.nasa.gov/docs/StarChild/questions/question16.html'),
    'nasa-eris': ('NASA Science: Eris', 'nasa-archive', 'https://science.nasa.gov/dwarf-planets/eris/'),
    'nasa-haumea': ('NASA Science: Haumea', 'nasa-archive', 'https://science.nasa.gov/dwarf-planets/haumea/'),
    'nasa-makemake': ('NASA Science: Makemake', 'nasa-archive', 'https://science.nasa.gov/dwarf-planets/makemake/'),
    'nasa-moon': ("NASA Science: Earth's Moon facts", 'nasa-archive', 'https://science.nasa.gov/moon/facts/'),
    'nasa-io': ('NASA Science: Io facts', 'nasa-archive', 'https://science.nasa.gov/jupiter/jupiter-moons/io/facts/'),
    'nasa-europa': ('NASA Science: Europa facts', 'nasa-archive',
                    'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/'),
    'nasa-ganymede': ('NASA Science: Ganymede facts', 'nasa-archive',
                      'https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/'),
    'nasa-callisto': ('NASA Science: Callisto facts', 'nasa-archive',
                      'https://science.nasa.gov/jupiter/jupiter-moons/callisto/facts/'),
    'nasa-mimas': ('NASA Science: Mimas', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/mimas/'),
    'nasa-enceladus': ('NASA Science: Enceladus', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/enceladus/'),
    'nasa-tethys': ('NASA Science: Tethys', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/tethys/'),
    'nasa-dione': ('NASA Science: Dione', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/dione/'),
    'nasa-rhea': ('NASA Science: Rhea', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/rhea/'),
    'nasa-titan': ('NASA Science: Titan facts', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/titan/facts/'),
    'nasa-iapetus': ('NASA Science: Iapetus', 'nasa-archive', 'https://science.nasa.gov/saturn/moons/iapetus/'),
    'nasa-miranda': ('NASA Science: Miranda', 'nasa-archive', 'https://science.nasa.gov/uranus/moons/miranda/'),
    'nasa-ariel': ('NASA Science: Ariel', 'nasa-archive', 'https://science.nasa.gov/uranus/moons/ariel/'),
    'nasa-umbriel': ('NASA Science: Umbriel', 'nasa-archive', 'https://science.nasa.gov/uranus/moons/umbriel/'),
    'nasa-titania': ('NASA Science: Titania', 'nasa-archive', 'https://science.nasa.gov/uranus/moons/titania/'),
    'nasa-oberon': ('NASA Science: Oberon', 'nasa-archive', 'https://science.nasa.gov/uranus/moons/oberon/'),
    'nasa-triton': ('NASA Science: Triton', 'nasa-archive', 'https://science.nasa.gov/neptune/moons/triton/'),
    'nasa-charon': ('NASA Science: Charon', 'nasa-archive', 'https://science.nasa.gov/dwarf-planets/pluto/moons/charon/'),
    'nasa-kuiper': ('NASA Science: Kuiper Belt facts', 'nasa-archive', 'https://science.nasa.gov/solar-system/kuiper-belt/facts/'),
    'nasa-clipper': ('NASA Science: Europa Clipper', 'nasa-archive', 'https://science.nasa.gov/mission/europa-clipper/'),
    'esa-juice': ('ESA: Juice factsheet', 'esa', 'https://www.esa.int/Science_Exploration/Space_Science/Juice/Juice_factsheet'),
    'nasa-dragonfly': ('NASA Science: Dragonfly', 'nasa-archive', 'https://science.nasa.gov/mission/dragonfly/'),
    'fraser-2024': (('Fraser et al., Candidate Distant Trans-Neptunian Objects Detected by the New Horizons Subaru TNO '
                    'Survey (Planetary Science Journal, 2024)'), 'paper', 'https://arxiv.org/abs/2407.21142'),
    'cheng-2026': (('Cheng, Li and Yang, Discovery of a dwarf planet candidate in an extremely wide orbit: 2017 OF201 '
                   '(The Astrophysical Journal Letters, 2026)'), 'paper', 'https://arxiv.org/abs/2505.15806'),
}
# Values JPL's tables do not give, from NASA's pages, each checked against its page when read (the quoted words
# must appear there): (body, key, value, unit, source, words on the page, note).
CURATED = [
    ('Eris', 'diameter_km', 2400, 'km', 'nasa-eris', '2,400 kilometers', 'about; equatorial'),
    ('Haumea', 'diameter_km', 1740, 'km', 'nasa-haumea', '1,740 kilometers', 'about; along its longest equator'),
    ('Makemake', 'diameter_km', 1430, 'km', 'nasa-makemake', '1,430 kilometers', 'approximately'),
]
# SSR-2: what a moon's own page says about it, quoted from NASA's page for that moon and checked against it when read
# (the sentence must be on the page, word for word). A moon gets its own page on the map only once it has these: the
# batches (the Moon first, then one planet's family at a time) add them. (moon, heading, NASA's sentence, source)
FEATURES = [
    ('Moon', 'HOW IT FORMED', 'The Moon likely formed after a Mars-sized body collided with Earth several billion years ago.',
     'nasa-moon'),
    ('Moon', 'SURFACE', ('The dark features, called maria (Latin for seas), are impact basins that were filled with lava '
     'between 4.2 and 1.2 billion years ago.'), 'nasa-moon'),
    ('Moon', 'TEMPERATURE', ('The temperature on the Moon reaches about 260 degrees Fahrenheit (127 degrees Celsius) when '
     'in full Sun, but in darkness, the temperatures plummet to about -280 degrees Fahrenheit (-173 degrees Celsius).'),
     'nasa-moon'),
    ('Moon', 'AIR', 'The Moon has a very thin and tenuous atmosphere called an exosphere. It is not breathable.',
     'nasa-moon'),
    ('Moon', 'WATER', ('Missions such as Lunar Prospector, LCROSS, and Lunar Reconnaissance Orbiter, have not only shown '
     'that the surface of the Moon has global hydration but there are actually high concentrations of ice water in the '
     'permanently shadowed regions of the lunar poles.'), 'nasa-moon'),
    ('Moon', 'MAGNETIC FIELD', ("The magnetic field here on Earth is many thousands of times stronger than the Moon's "
     'magnetic field.'), 'nasa-moon'),
    ('Moon', 'PEOPLE', ('Apollo astronauts brought back a total of 842 pounds (382 kilograms) of lunar rocks and soil to '
     'Earth. We are still studying them.'), 'nasa-moon'),
    ('Moon', 'DRIFTING AWAY', 'The Moon is slowly moving away from Earth, getting about an inch farther away each year.',
     'nasa-moon'),
    ('Io', 'VOLCANOES',
     ("Jupiter's rocky moon Io is the most volcanically active world in the solar system, with hundreds "
      'of volcanoes, some erupting lava fountains dozens of miles (or kilometers) high.'),
     'nasa-io'),
    ('Io', 'SURFACE',
     ('Thus, the surface of Io is constantly renewing itself, filling in any impact craters with molten '
      'lava lakes and spreading smooth new floodplains of liquid rock.'),
     'nasa-io'),
    ('Io', 'TIDES IN ROCK',
     ("These forces cause Io's surface to bulge up and down (or in and out) by as much as 330 feet (100 "
      'meters).'),
     'nasa-io'),
    ('Io', 'ELECTRICITY',
     'Io can develop 400,000 volts across itself and create an electric current of 3 million amperes.',
     'nasa-io'),
    ('Io', 'MAGNETIC FIELD',
     ('As Jupiter rotates, it takes its magnetic field around with it, sweeping past Io and stripping '
      "off about 1 ton (1,000 kilograms) of Io's material every second."),
     'nasa-io'),
    ('Io', 'LIFE',
     'Constant volcanism and intense radiation make life as we know it unlikely on Io.',
     'nasa-io'),
    ('Io', 'FOUND',
     ('The discovery, along with three other Jovian moons, was the first time a moon was discovered '
      'orbiting a planet other than Earth.'),
     'nasa-io'),
    ('Europa', 'OCEAN',
     ("Scientists think Europa's ice shell is 10 to 15 miles (15 to 25 kilometers) thick, floating on "
      'an ocean 40 to 100 miles (60 to 150 kilometers) deep.'),
     'nasa-europa'),
    ('Europa', 'WATER',
     ('So while Europa is only one-fourth the diameter of Earth, its ocean may contain twice as much '
      "water as Earth's global ocean."),
     'nasa-europa'),
    ('Europa', 'SURFACE',
     ("Images from the two Voyagers revealed a surface brighter than that of Earth's moon, crisscrossed "
      'with numerous bands and ridges, and with a surprising lack of large impact craters, tall cliffs, '
      'or mountains.'),
     'nasa-europa'),
    ('Europa', 'BRIGHTNESS',
     ("Europa's surface is made of water ice and so it reflects 5.5 times the sunlight than our Moon "
      'does.'),
     'nasa-europa'),
    ('Europa', 'ORBIT',
     ('Europa orbits Jupiter every 3.5 days and is locked by gravity to Jupiter, so the same hemisphere '
      'of the moon always faces the planet.'),
     'nasa-europa'),
    ('Europa', 'LIFE',
     ('But the type of life that might inhabit Europa likely would be powered purely by chemical '
      'reactions instead of by photosynthesis, because any life at Europa would exist beneath the ice, '
      'where there is no sunlight.'),
     'nasa-europa'),
    ('Ganymede', 'SIZE',
     ("Jupiter's moon Ganymede is the largest moon in our solar system, bigger than the planet Mercury "
      'and dwarf planet Pluto.'),
     'nasa-ganymede'),
    ('Ganymede', 'OCEAN',
     ("NASA's Hubble Space Telescope has found the best evidence yet for an underground saltwater ocean "
      'on Ganymede.'),
     'nasa-ganymede'),
    ('Ganymede', 'WATER',
     "The ocean is thought to have more water than all the water on Earth's surface.",
     'nasa-ganymede'),
    ('Ganymede', 'AURORAS',
     ('The magnetic field causes auroras, which are ribbons of glowing, hot, electrified gas, in '
      'regions circling the north and south poles of the moon.'),
     'nasa-ganymede'),
    ('Ganymede', 'SURFACE',
     ('Ganymede has two distinct types of terrain: large, bright regions of ridges, and grooves that '
      'slice across older, darker terrains.'),
     'nasa-ganymede'),
    ('Ganymede', 'INSIDE',
     ('Ganymede has three main layers: A metallic iron core at its center, a spherical shell of rock '
      '(mantle) surrounding the core, and a spherical shell of mostly ice surrounding the rock shell.'),
     'nasa-ganymede'),
    ('Ganymede', 'AIR',
     ("NASA's Hubble Space Telescope has found more evidence for an underground saltwater ocean, and "
      'evidence of a thin oxygen atmosphere on Ganymede.'),
     'nasa-ganymede'),
    ('Callisto', 'SIZE',
     ("Callisto is Jupiter's second largest moon after Ganymede, and it's the third largest moon in our "
      'solar system.'),
     'nasa-callisto'),
    ('Callisto', 'SURFACE',
     "Callisto's rocky, icy surface is the oldest and most heavily cratered in our solar system.",
     'nasa-callisto'),
    ('Callisto', 'AGE',
     "The surface is about 4 billion years old and it's been pummeled, likely by comets and asteroids.",
     'nasa-callisto'),
    ('Callisto', 'OCEAN',
     ('Data gathered by the Galileo spacecraft indicate Callisto may have a subsurface ocean, and '
      'scientists estimate it may be 155 miles (250 kilometers) below the surface.'),
     'nasa-callisto'),
    ('Callisto', 'AIR',
     'More recent research indicates Callisto also has oxygen and hydrogen in its exosphere.',
     'nasa-callisto'),
    ('Callisto', 'ORBIT',
     'Callisto takes about 17 (16.689) Earth days to complete one orbit of Jupiter.',
     'nasa-callisto'),
    ('Callisto', 'HOW IT FORMED',
     ("Scientists think Callisto and Jupiter's other satellites formed in the disk of materials left "
      "over from Jupiter's formation."),
     'nasa-callisto'),
    ('Mimas', 'FOUND',
     ('Mimas was discovered on Sept. 17, 1789, by English astronomer William Herschel, using his '
      '40-foot reflector telescope.'),
     'nasa-mimas'),
    ('Mimas', 'SHAPE',
     ('It is not quite big enough to hold a round shape, so it is somewhat ovoid with dimensions of 129 '
      'x 122 x 119 miles (207 x 197 x 191 kilometers, respectively).'),
     'nasa-mimas'),
    ('Mimas', 'ORBIT',
     ('At a mean distance just over 115,000 miles (186,000 kilometers) from the massive planet, Mimas '
      'takes only 22 hours and 36 minutes to complete an orbit.'),
     'nasa-mimas'),
    ('Mimas', 'SURFACE',
     ('Most of the Mimas surface is saturated with impact craters ranging in size up to greater than 25 '
      'miles (40 kilometers) in diameter.'),
     'nasa-mimas'),
    ('Mimas', 'A PUZZLE',
     ('That Mimas appears to be frozen solid is puzzling because Mimas is closer to Saturn and has a '
      'much more eccentric (elongated) orbit than Enceladus, which should mean that Mimas has more '
      'tidal heating than Enceladus.'),
     'nasa-mimas'),
    ('Enceladus', 'JETS',
     ("Saturn's moon Enceladus is a small, icy world that has geyser-like jets spewing water vapor and "
      'ice particles into space.'),
     'nasa-enceladus'),
    ('Enceladus', 'TIGER STRIPES',
     ('The water jets come from relatively warm fractures in the crust, which scientists informally '
      'call the "tiger stripes."'),
     'nasa-enceladus'),
    ('Enceladus', 'BRIGHTNESS',
     'In fact, Enceladus is the most reflective body in the solar system.',
     'nasa-enceladus'),
    ('Enceladus', 'TEMPERATURE',
     ('Because Enceladus reflects so much sunlight, the surface temperature is extremely cold, about '
      'minus 330 degrees Fahrenheit (minus 201 degrees Celsius).'),
     'nasa-enceladus'),
    ('Enceladus', 'ORBIT',
     "It completes one orbit every 32.9 hours within the densest part of Saturn's E Ring.",
     'nasa-enceladus'),
    ('Enceladus', 'LIFE',
     ('With its global ocean, unique chemistry and internal heat, Enceladus has become a promising lead '
      'in our search for worlds where life could exist.'),
     'nasa-enceladus'),
    ('Tethys', 'FOUND',
     'Giovanni Cassini discovered Tethys on March 21, 1684.',
     'nasa-tethys'),
    ('Tethys', 'MADE OF',
     ("Tethys' density is 0.97 times that of liquid water, which suggests that Tethys is composed "
      'almost entirely of water ice plus a small amount of rock.'),
     'nasa-tethys'),
    ('Tethys', 'ORBIT',
     ('Tethys orbits 183,000 miles (295,000 kilometers) from Saturn, taking 45.3 hours to circle the '
      'planet.'),
     'nasa-tethys'),
    ('Tethys', 'A GIANT CRATER',
     'Odysseus Crater is 250 miles (400 kilometers) in diameter.',
     'nasa-tethys'),
    ('Tethys', 'A GREAT VALLEY',
     ('The second major feature, a valley called Ithaca Chasma (named for the country ruled by '
      'Odysseus), runs roughly from the Tethyan north pole to its south pole.'),
     'nasa-tethys'),
    ('Dione', 'FOUND',
     'Giovanni Cassini discovered Dione on March 21, 1684.',
     'nasa-dione'),
    ('Dione', 'ORBIT',
     ('Dione is a small moon of 349 miles (562 km) in mean radius orbiting Saturn every 2.7 days at a '
      'distance of 234,500 miles (377,400 km), which is roughly the same distance that our Moon orbits '
      'Earth.'),
     'nasa-dione'),
    ('Dione', 'MADE OF',
     ("Dione's density is 1.48 times that of liquid water, suggesting that about a third of Dione is "
      'made up of a dense core (probably silicate rock) with the remainder of its material being ice.'),
     'nasa-dione'),
    ('Dione', 'ICE DUST',
     "Very fine ice powder (equivalent to smoke) from Saturn's E-ring constantly bombards Dione.",
     'nasa-dione'),
    ('Dione', 'COMPANIONS',
     ('Likewise, Dione has gravitationally locked two much smaller moons: Helene orbits Saturn 60 '
      'degrees ahead of Dione, and Polydeuces orbits Saturn 60 degrees behind Dione.'),
     'nasa-dione'),
    ('Rhea', 'FOUND',
     'Giovanni Cassini discovered Rhea on Dec. 23, 1672.',
     'nasa-rhea'),
    ('Rhea', 'SIZE',
     'Rhea is a small, cold, airless body that is very similar to sister moons Dione and Tethys.',
     'nasa-rhea'),
    ('Rhea', 'MADE OF',
     ("Rhea's density of 1.233 times that of liquid water suggests that Rhea is three quarters ice and "
      'one quarter rock.'),
     'nasa-rhea'),
    ('Rhea', 'AIR',
     ('The Cassini spacecraft detected a very thin atmosphere known as an exosphere, infused with '
      'oxygen and carbon dioxide around Rhea in 2010.'),
     'nasa-rhea'),
    ('Rhea', 'OXYGEN',
     ("Oxygen at Rhea's surface is estimated to be about 5 trillion times less dense than what we have "
      'at Earth.'),
     'nasa-rhea'),
    ('Titan', 'AIR',
     ("Titan is Saturn's largest moon, and the only moon in our solar system known to have a "
      'substantial atmosphere.'),
     'nasa-titan'),
    ('Titan', 'HAZE',
     ("Saturn's largest moon, Titan, is an icy world whose surface is completely obscured by a golden "
      'hazy atmosphere.'),
     'nasa-titan'),
    ('Titan', 'LAKES AND SEAS',
     'It has clouds, rain, rivers, lakes and seas of liquid hydrocarbons like methane and ethane.',
     'nasa-titan'),
    ('Titan', 'TEMPERATURE',
     ('Here it is so cold (-290 degrees Fahrenheit or -179 degrees Celsius) that water ice plays the '
      'role of rock.'),
     'nasa-titan'),
    ('Titan', 'DUNES',
     ("Vast regions of dark dunes stretch across Titan's landscape, primarily around the equatorial "
      'regions.'),
     'nasa-titan'),
    ('Titan', 'OCEAN',
     ("The Cassini spacecraft's numerous gravity measurements of Titan revealed that the moon is hiding "
      'an underground ocean of liquid water (likely mixed with salts and ammonia).'),
     'nasa-titan'),
    ('Titan', 'FOUND',
     'Dutch astronomer Christiaan Huygens discovered Titan on March 25, 1655.',
     'nasa-titan'),
    ('Iapetus', 'FOUND',
     'Giovanni Cassini discovered Iapetus on Oct. 25, 1671.',
     'nasa-iapetus'),
    ('Iapetus', 'TWO FACES',
     ('Iapetus has been called the yin and yang of the Saturn moons because its leading hemisphere has '
      'a reflectivity (or albedo) as dark as coal (albedo 0.03-0.05 with a slight reddish tinge) and '
      'its trailing hemisphere is much brighter at 0.5-0.6.'),
     'nasa-iapetus'),
    ('Iapetus', 'A RIDGE',
     ('The second most notable feature of Iapetus is its "equatorial ridge," a chain of 6-mile (10-km) '
      "high mountains girdling the moon's equator."),
     'nasa-iapetus'),
    ('Iapetus', 'A SLOW TURN',
     'Iapetus has a very slow rotation, longer than 79 days.',
     'nasa-iapetus'),
    ('Iapetus', 'THE VIEW',
     ('With its distant, inclined orbit, Iapetus is the only large moon from which there is a nice view '
      'of the rings of Saturn.'),
     'nasa-iapetus'),
    # SSR-2d, Uranus's five (NASA's overview pages; they have no facts page)
    ('Miranda', 'FOUND',
     ('Miranda was discovered in telescopic photos of the Uranian system by Gerard P. Kuiper on Feb. 16, '
      '1948 at the McDonald Observatory in western Texas.'),
     'nasa-miranda'),
    ('Miranda', 'LANDSCAPE',
     ('Yet Miranda sports one of the strangest and most varied landscapes among extraterrestrial bodies, '
      'including three large features known as "coronae," which are unique among known objects in our solar'
      ' system.'),
     'nasa-miranda'),
    ('Miranda', 'CANYONS',
     "Miranda's giant fault canyons are as much as 12 times as deep as the Grand Canyon.",
     'nasa-miranda'),
    ('Miranda', 'CLIFFS',
     ("Due to Miranda's low gravity and large cliffs, a rock dropped off the edge of the highest cliff "
      'would take a full 10 minutes to reach the foot of the cliff.'),
     'nasa-miranda'),
    ('Miranda', 'A PUZZLE',
     ('One possibility is that the moon may have been smashed apart in some colossal collision, and the '
      'pieces then haphazardly reassembled.'),
     'nasa-miranda'),
    ('Miranda', 'MADE OF',
     ("All of Uranus' larger moons, including Miranda, are thought to consist mostly of roughly equal "
      'amounts of water ice and silicate rock.'),
     'nasa-miranda'),
    ('Miranda', 'ITS NAME',
     'Miranda was named for the daughter of Prospero in William Shakespeare\'s play, "The Tempest."',
     'nasa-miranda'),
    ('Ariel', 'FOUND',
     ("Ariel was discovered Oct. 24, 1851 by William Lassell, one of 19th century England's grand amateur "
      'astronomers, who used the fortune he made in the brewery business to finance his telescopes.'),
     'nasa-ariel'),
    ('Ariel', 'SURFACE',
     "Ariel's surface appears to be the youngest of all the moons of Uranus.",
     'nasa-ariel'),
    ('Ariel', 'GEOLOGY',
     "Ariel is also thought to have had the most recent geologic activity of Uranus' larger moons.",
     'nasa-ariel'),
    ('Ariel', 'BRIGHTNESS',
     ('Ariel has the brightest surface of the five largest Uranian moons, but none of them reflect more '
      'than about a third of the sunlight that strikes them.'),
     'nasa-ariel'),
    ('Ariel', 'CARBON DIOXIDE',
     'Carbon dioxide has also been detected on Ariel.',
     'nasa-ariel'),
    ('Ariel', 'ORBIT',
     ('Like the other large Uranian moons, Ariel keeps the same face toward Uranus as it orbits the planet '
      '(just as our Moon keeps the same face always toward Earth).'),
     'nasa-ariel'),
    ('Ariel', 'ITS NAME',
     ('Ariel is the name for a character in both Shakespeare\'s "The Tempest" and Pope\'s poem "The Rape of '
      'the Lock."'),
     'nasa-ariel'),
    ('Umbriel', 'FOUND',
     'Umbriel was discovered on Oct. 24, 1851 by English astronomer William Lassell.',
     'nasa-umbriel'),
    ('Umbriel', 'DARKNESS',
     "Umbriel is the darkest of Uranus' largest moons.",
     'nasa-umbriel'),
    ('Umbriel', 'BRIGHTNESS',
     ('It reflects only 16 percent of the light that strikes its surface, a feature similar to the highland'
      " areas of Earth's Moon."),
     'nasa-umbriel'),
    ('Umbriel', 'A MYSTERY',
     "The process by which Umbriel's ancient cratered surface was darkened remains a mystery.",
     'nasa-umbriel'),
    ('Umbriel', 'A BRIGHT RING',
     ('Images taken by Voyager 2 in 1986 revealed a curious bright ring about 90 miles (140 kilometers) in '
      "diameter on the moon's dark surface."),
     'nasa-umbriel'),
    ('Umbriel', 'ITS NAME',
     ('Umbriel is named for a malevolent spirit in English poet Alexander Pope\'s 18th century poem "Rape of'
      ' the Lock."'),
     'nasa-umbriel'),
    ('Titania', 'FOUND',
     'Titania was discovered on Jan. 11, 1787 by British astronomer William Herschel.',
     'nasa-titania'),
    ('Titania', 'SIZE',
     "Titania is Uranus' largest moon.",
     'nasa-titania'),
    ('Titania', 'VALLEYS',
     ('A prominent system of fault valleys, some nearly 1,000 miles (1,609 kilometers) long, is visible '
      'near the terminator (shadow line).'),
     'nasa-titania'),
    ('Titania', 'FROST',
     ('Deposits of highly reflective material, which may represent frost, can be seen along the Sun-facing '
      'valley walls.'),
     'nasa-titania'),
    ('Titania', 'COLOUR',
     'The neutral gray color of Titania is typical of most of the significant Uranian moons.',
     'nasa-titania'),
    ('Titania', 'ITS NAME',
     ('Titania is named for the queen of the fairies in William Shakespeare\'s 16th century play "A '
      'Midsummer Night\'s Dream."'),
     'nasa-titania'),
    ('Oberon', 'FOUND',
     'Oberon was discovered in Jan. 11, 1787 by William Herschel.',
     'nasa-oberon'),
    ('Oberon', 'SIZE',
     'Oberon is the second largest moon of Uranus.',
     'nasa-oberon'),
    ('Oberon', 'VOYAGER 2',
     ('Discovered in 1787, little was known about this moon until Voyager 2 passed it during its flyby of '
      'Uranus in January 1986.'),
     'nasa-oberon'),
    ('Oberon', 'MADE OF',
     "Like all of Uranus' large moons, Oberon is composed of roughly half ice and half rock.",
     'nasa-oberon'),
    ('Oberon', 'A MOUNTAIN',
     'Oberon has at least one large mountain that rises about 6 km off the surface.',
     'nasa-oberon'),
    ('Oberon', 'ITS NAME',
     ('Named by Herschel\'s son John in early 19th century for the king of the fairies in Shakespeare\'s "A '
      'Midsummer Night\'s Dream."'),
     'nasa-oberon'),
    ('Triton', 'FOUND',
     ('Triton was discovered on Oct. 10, 1846 by British astronomer William Lassell, just 17 days after '
      'Neptune itself was discovered.'),
     'nasa-triton'),
    ('Triton', 'A CAPTURED WORLD',
     "Scientists think Triton is a Kuiper Belt Object captured by Neptune's gravity millions of years ago.",
     'nasa-triton'),
    ('Triton', 'MADE OF',
     ('Triton consists of a crust of frozen nitrogen over an icy mantle believed to cover a core of rock '
      'and metal.'),
     'nasa-triton'),
    ('Triton', 'SURFACE',
     ('Spacecraft images show the moon has a sparsely cratered surface with smooth volcanic plains, mounds '
      'and round pits formed by icy lava flows.'),
     'nasa-triton'),
    ('Triton', 'AIR',
     "Triton's thin atmosphere is composed mainly of nitrogen with small amounts of methane.",
     'nasa-triton'),
    ('Triton', 'VOLCANOES',
     ('Triton, Io and Venus are the only bodies in the solar system besides Earth that are known to be '
      'volcanically active at the present time.'),
     'nasa-triton'),
    ('Triton', 'FROST',
     ("It is so cold that most of Triton's nitrogen is condensed as frost, giving its surface an icy sheen "
      'that reflects 70 percent of the sunlight that hits it.'),
     'nasa-triton'),
    ('Triton', 'GEYSERS',
     ('During its 1989 flyby, Voyager 2 also found Triton has active geysers, making it one of the few '
      'geologically active moons in our solar system.'),
     'nasa-triton'),
    ('Charon', 'SIZE',
     'At half the size of Pluto, Charon is the largest known satellite relative to its parent body.',
     'nasa-charon'),
    ('Charon', 'FACE TO FACE',
     ('The same surfaces of Charon and Pluto always face each other, a phenomenon called mutual tidal '
      'locking.'),
     'nasa-charon'),
    ('Charon', 'A DOUBLE WORLD',
     ('Since Charon is so big compared to Pluto - the two are sometimes referred to as a double dwarf '
      'planet system.'),
     'nasa-charon'),
    ('Charon', 'IN PLUTOS SKY',
     ("Charon neither rises nor sets, but hovers over the same spot on Pluto's surface, and the same side "
      'of Charon always faces Pluto.'),
     'nasa-charon'),
    ('Charon', 'COLOUR',
     'Most striking is the reddish north (top) polar region.',
     'nasa-charon'),
    ('Charon', 'FOUND',
     ('Charon was discovered in June 1978 by James Christy and Robert Harrington at the U.S. Naval '
      'Observatory in Flagstaff, Arizona - about six miles from where Pluto was discovered at the Lowell '
      'Observatory.'),
     'nasa-charon'),
    ('Charon', 'ITS NAME',
     ('Christy proposed the name Charon after the mythological ferryman who carried souls across the river '
      "Acheron, one of the five mythical rivers that surrounded Pluto's underworld."),
     'nasa-charon'),
]
WEB = ROOT / 'web' / 'data' / 'solar.js'
# SSR-5: the outer Solar System. Each region's lines are NASA's, word for word, checked against the page when read.
OUTER_REGIONS = {
    'Kuiper Belt': [
        ('WHERE IT IS', 'Its inner edge begins at the orbit of Neptune, at about 30 AU from the Sun.', 'nasa-kuiper'),
        ('WHERE IT ENDS', 'The inner, main region of the Kuiper Belt ends around 50 AU from the Sun.', 'nasa-kuiper'),
        ('HOW MANY', ('So far, more than 2,000 trans-Neptunian objects have been cataloged by observers, representing '
                      'only a tiny fraction of the total number of objects scientists think are out there.'), 'nasa-kuiper'),
        ('WHAT IT IS', ('Astronomers think the icy objects of the Kuiper Belt are remnants left over from the formation of '
                        'the solar system.'), 'nasa-kuiper'),
        ('THE FIRST ONE FOUND', 'In 1930, Pluto became the first Kuiper Belt object to be discovered.', 'nasa-kuiper'),
        ('IN STEP WITH NEPTUNE', ('For example, Pluto is in a 3:2 resonance with Neptune, meaning it circles the Sun '
                                  'twice for every three times Neptune goes around.'), 'nasa-kuiper'),
    ],
    'scattered disk': [
        ('WHERE IT IS', ('Overlapping the outer edge of the main part of the Kuiper Belt is a second region called the '
                         'scattered disk, which continues outward to nearly 1,000 AU, with some bodies on orbits that go '
                         'even farther beyond.'), 'nasa-kuiper'),
        ('HOW IT WAS MADE', ('It is home to objects that have been scattered by Neptune into orbits that are highly '
                             'elliptical and highly inclined to the plane of the planets.'), 'nasa-kuiper'),
        ('TILTED ORBITS', 'Many scattered disk objects have orbits that are tilted by tens of degrees.', 'nasa-kuiper'),
        ('ITS LARGEST', ('Eris is an example of an object in the scattered disk and is the largest known member of this '
                         'population.'), 'nasa-kuiper'),   # Eris is an easter egg: the page hides the name until found
    ],
    'detached objects': [
        ('WHERE THEY ARE', 'Detached Kuiper Belt objects have orbits that never come closer to the Sun than about 40 AU.',
         'nasa-kuiper'),
        ('WHY "DETACHED"', ("Because their orbits don't come close to Neptune's distance from the Sun (~30 AU), detached "
                            'objects seem unlikely to have been pulled out of the Kuiper Belt by interactions with the giant '
                            'planet.'), 'nasa-kuiper'),
        ('WHAT MOVED THEM', ("Scientists think it's likely some other force is responsible, such as an undiscovered giant "
                             'planet (in a very distant orbit), the gravity of passing stars, or gravitational perturbations '
                             'as the Kuiper Belt was forming long ago.'), 'nasa-kuiper'),
        ('AN EXAMPLE', ('Sedna is an example of a detached KBO. The closest it comes to the Sun is 76 AU, while at its '
                        'farthest it travels out to ~1200 AU.'), 'nasa-kuiper'),
    ],
}
# Finds still being checked, each from its study's own abstract, word for word; the status is the page's label and
# the dates are the study's own (each checked on the study's page): (name, status, dates, sentences, source).
OUTER_TENTATIVE = [
    ('A second Kuiper Belt?', 'TENTATIVE', 'submitted 30 Jul 2024; Planetary Science Journal, 2024',
     [('We report the detection of 239 trans-Neptunian Objects discovered through the on-going New Horizons survey for '
      'distant minor bodies being performed with the Hyper Suprime-Cam mosaic imager on the Subaru Telescope.'),
      ('If confirmed, these objects betray the presence of a heretofore unrecognized abundance of distant objects that '
      'can help explain a number of other observations that otherwise remain at odds with the known Kuiper Belt, '
      'including detections of serendipitous stellar occultations, and recent results from the Student Dust Counter '
      'on-board the New Horizons spacecraft.')], 'fraser-2024'),
    ('2017 OF201', 'CANDIDATE', 'submitted 21 May 2025; The Astrophysical Journal Letters, 2026',
     ['We report the discovery of a dwarf planet candidate, 2017 OF201, currently located at a distance of 90 au.',
      ('Its orbit is extremely wide and extends to the inner Oort cloud, with a semi-major axis of 830 au and a '
      'perihelion of 45 au, precisely determined from 24 observations over 20 years.'),
      ('Assuming a typical albedo of 0.13, we estimate a diameter about 700 km, making it the second-largest known object '
      'in this dynamical population and a dwarf planet candidate with the widest orbit.')], 'cheng-2026'),
]
# The words each study's page must carry for its dates and for the plain line the map writes about it.
OUTER_NEEDLES = {'fraser-2024': ['30 Jul 2024', 'Accepted for publication in the Planetary Science Journal', 'gtrsim70'],
                 'cheng-2026': ['21 May 2025', 'The Astrophysical Journal Letters, Volume 998']}
# SSR-7, ON THE WAY: craft still travelling to a world (GCAT records only arrivals that have happened). Each with its
# mission page's own sentences, word for word, or, where the page gives the dates only as labels, a plain line the map
# writes whose words (`needles`) must be on the page: (craft, its easter egg or None, the worlds it is going to,
# when it arrives, quoted sentences, plain line, needles, source). An egg craft stays ??? until found.
NEXT_MISSIONS = [
    ('Europa Clipper', 'clipper', ['Jupiter', 'Europa'], 'April 2030',
     ['Europa Clipper is traveling 1.8 billion miles (2.9 billion km) to reach Jupiter in April 2030.'], '', [],
     'nasa-clipper'),
    ('JUICE', 'juice', ['Jupiter', 'Ganymede'], 'July 2031',
     [('It will reach Jupiter in July 2031; six months before entering orbit around Jupiter, Juice will begin its nominal '
      'science phase.'), 'Juice will be the first spacecraft to ever orbit a moon in the outer Solar System (Ganymede).'],
     '', [], 'esa-juice'),
    ('Dragonfly', None, ['Saturn', 'Titan'], 'late 2034', [],
     "NASA's Dragonfly rotorcraft is to launch no earlier than July 2028 and arrive at Titan in late 2034.",
     ['Launch NET July 2028', 'Arrival Late 2034', 'Rotorcraft'], 'nasa-dragonfly'),
]
# The other dwarf planets' moons (JPL's satellite tables list only the planets' and Pluto's), from NASA's page for each
# dwarf planet, word for word: shown on a dwarf planet's profile once the explorer has found it.
DWARF_MOONS = {
    'Eris': (['Dysnomia'], ['Eris has a very small moon called Dysnomia.',
                            'Dysnomia has a nearly circular orbit lasting about 16 days.',
                            "Eris's moon is named Dysnomia, the demon goddess of lawlessness and the daughter of Eris.",
                            ('Dysnomia and other small moons around planets and dwarf planets allow astronomers to calculate '
                             'the mass of the parent body.')], 'nasa-eris'),
    'Haumea': (['Namaka', "Hi'iaka"], ["Haumea has two known moons: Namaka is the inner moon, and Hi'iaka is the outer moon.",
                                       'Both were discovered in 2005 and named for the mythological daughters of Haumea.',
                                       "Hi'iaka is the patron goddess of the island of Hawaii and of hula dancers.",
                                       'Namaka is a water spirit in Hawaiian mythology.'],
               'nasa-haumea'),
    'Makemake': (['MK 2'], ["Makemake has one provisional moon, S/2015 (136472) 1, and it's nicknamed MK 2.",
                            'It is more than 1,300 times fainter than Makemake.',
                            ('MK 2 was seen approximately 13,000 miles from the dwarf planet, and its radius is estimated to '
                             'be about 50 miles (80 kilometers).')], 'nasa-makemake'),
}

SBDB = 'https://ssd-api.jpl.nasa.gov/sbdb.api?'
DWARFS = {'Ceres': '1', 'Haumea': '136108', 'Makemake': '136472', 'Eris': '136199'}   # SBDB designations
PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
ROUND_MOONS = {   # SSR-D2: the 19 moons large enough to be round, by planet
    'Earth': ['Moon'], 'Jupiter': ['Io', 'Europa', 'Ganymede', 'Callisto'],
    'Saturn': ['Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Titan', 'Iapetus'],
    'Uranus': ['Miranda', 'Ariel', 'Umbriel', 'Titania', 'Oberon'], 'Neptune': ['Triton'], 'Pluto': ['Charon'],
}
# The planets found in modern times, checked against NASA's page (the year and each name must appear there).
MODERN = {
    'Uranus': (1781, ['William Herschel'], 'nasa-uranus'),
    'Neptune': (1846, ['Le Verrier', 'Galle'], 'nasa-neptune'),
    'Pluto': (1930, ['Clyde Tombaugh'], 'nasa-pluto'),
}
# NASA Planetary Fact Sheet rows: (label at the start of the row, key, unit, scale to the unit)
FACT_ROWS = [
    ('Mass', 'mass_kg', 'kg', 1e24), ('Diameter', 'diameter_km', 'km', 1), ('Density', 'density_kg_m3', 'kg/m3', 1),
    ('Gravity', 'surface_gravity_m_s2', 'm/s2', 1), ('Escape Velocity', 'escape_velocity_km_s', 'km/s', 1),
    ('Rotation Period', 'rotation_period_h', 'h', 1), ('Length of Day', 'day_length_h', 'h', 1),
    ('Distance from Sun', 'distance_from_sun_km', 'km', 1e6), ('Orbital Period', 'orbital_period_d', 'd', 1),
    ('Orbital Eccentricity', 'eccentricity', '', 1), ('Obliquity to Orbit', 'axial_tilt_deg', 'deg', 1),
    ('Mean Temperature', 'mean_temperature_c', 'C', 1), ('Surface Pressure', 'surface_pressure_bar', 'bar', 1),
    ('Number of Moons', 'moons_listed', '', 1), ('Ring System?', 'rings', '', None),
    ('Global Magnetic Field?', 'magnetic_field', '', None),
]


def cells(row: str) -> list[str]:
    return [' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', c)).split())
            for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', row, re.DOTALL | re.IGNORECASE)]


def number(text: str) -> float | None:
    m = re.match(r'-?[\d.]+', text.replace(',', ''))
    return float(m.group(0)) if m and m.group(0) not in ('.', '-') else None


def val(value, unit: str, source: str, **extra) -> dict:
    return {'value': value, 'unit': unit, 'source': source, **extra}


def parse_factsheet(page: str) -> dict[str, dict]:
    """{body: {key: value dict}} for the planets, the Moon and Pluto."""
    rows = [cells(r) for r in re.findall(r'<tr.*?</tr>', page, re.DOTALL | re.IGNORECASE)]
    head = next(r for r in rows if 'MERCURY' in [c.upper() for c in r])
    names = [c.title() for c in head[1:]]
    out: dict[str, dict] = {n: {} for n in names}
    for row in rows:
        if not row:
            continue
        for label, key, unit, scale in FACT_ROWS:
            if row[0].startswith(label):
                for name, text in zip(names, row[1:]):
                    if scale is None:
                        if text.lower().startswith(('yes', 'no')):
                            out[name][key] = val(text.lower().startswith('yes'), '', 'nasa-factsheet')
                    elif (n := number(text)) is not None:
                        v = float(f'{n * scale:.6g}')   # no float noise: 5.97 x 10^24, not 5.9699999...
                        out[name][key] = val(int(v) if key == 'moons_listed' else v, unit, 'nasa-factsheet')
    return out


def parse_jpl_tables(phys: str, elem: str) -> dict[tuple[str, str], dict]:
    """{(planet, moon): {key: value dict}} from JPL's physical-parameter and mean-element tables."""
    out: dict[tuple[str, str], dict] = {}
    for row in re.findall(r'<tr.*?</tr>', phys, re.DOTALL):
        c = cells(row)
        if len(c) < 6 or not re.fullmatch(r'\d+', c[2]):
            continue
        rec = out.setdefault((c[0], c[1]), {})
        gm, radius, density = number(c[3]), number(c[4]), number(c[5])
        if radius is not None:
            rec['radius_km'] = val(radius, 'km', 'jpl-sat-phys')
        if density is not None:
            rec['density_kg_m3'] = val(round(density * 1000, 1), 'kg/m3', 'jpl-sat-phys')
        if gm:
            rec['mass_kg'] = val(float(f'{gm * 1e9 / G:.4g}'), 'kg', 'jpl-sat-phys', derived='GM / G (CODATA 2018)')
            if radius:
                rec['surface_gravity_m_s2'] = val(round(gm * 1e9 / (radius * 1e3) ** 2, 3), 'm/s2', 'jpl-sat-phys',
                                                  derived='GM / radius squared')
    for row in re.findall(r'<tr.*?</tr>', elem, re.DOTALL):
        c = cells(row)
        if len(c) < 14 or not re.fullmatch(r'\d+', c[0]):
            continue
        rec = out.setdefault((c[1], c[2]), {})
        if (a := number(c[7])) is not None:
            rec['distance_from_parent_km'] = val(a, 'km', 'jpl-sat-elem')
        if (p := number(c[13])) is not None:
            rec['orbital_period_d'] = val(p, 'd', 'jpl-sat-elem')
    return out


def parse_discoveries(page: str) -> dict[tuple[str, str], dict]:
    out: dict[tuple[str, str], dict] = {}
    planet = None
    for row in re.findall(r'<tr.*?</tr>', page, re.DOTALL):
        c = cells(row)
        head = re.match(r'Satellites of (?:Dwarf Planet )?(\w+)', c[0]) if len(c) == 1 else None
        if head:
            planet = head.group(1)
            continue
        if planet and len(c) >= 5 and c[1] and (years := re.findall(r'\d{4}', c[3])):
            out[(planet, c[1])] = {'year': int(years[0]), 'by': c[4], 'source': 'jpl-sat-disc'}
    return out


def parse_sbdb(name: str, doc: dict) -> tuple[dict, dict]:
    """(values, discovery) for one dwarf planet from its SBDB record."""
    src = f'jpl-sbdb-{name.lower()}'
    values: dict = {}
    elements = {e['name']: e for e in doc.get('orbit', {}).get('elements', [])}
    if 'a' in elements:
        values['distance_from_sun_km'] = val(round(float(elements['a']['value']) * 1.495978707e8, -3), 'km', src,
                                             derived='semi-major axis in au x 149,597,870.7 km')
    if 'e' in elements:
        values['eccentricity'] = val(float(elements['e']['value']), '', src)
    if 'per' in elements:
        values['orbital_period_d'] = val(float(elements['per']['value']), 'd', src)
    phys = {p['name']: p for p in doc.get('phys_par', [])}
    if 'diameter' in phys:
        values['diameter_km'] = val(float(phys['diameter']['value']), 'km', src)
    if 'GM' in phys:
        gm = float(phys['GM']['value'])
        values['mass_kg'] = val(float(f'{gm * 1e9 / G:.4g}'), 'kg', src, derived='GM / G (CODATA 2018)')
    if 'density' in phys:
        values['density_kg_m3'] = val(round(float(phys['density']['value']) * 1000, 1), 'kg/m3', src)
    if 'rot_per' in phys:
        values['rotation_period_h'] = val(float(phys['rot_per']['value']), 'h', src)
    if 'albedo' in phys:
        values['albedo'] = val(float(phys['albedo']['value']), '', src)
    disc = doc.get('discovery') or {}
    discovery = {}
    if (years := re.findall(r'\d{4}', disc.get('date', ''))) and disc.get('who'):
        discovery = {'year': int(years[0]), 'by': disc['who'], 'source': src}
    return values, discovery


def body_id(name: str) -> str:
    return 'SOL-' + re.sub(r'[^A-Z0-9]+', '-', name.upper()).strip('-')


def build(pages: dict[str, str], retrieved: str) -> dict:
    facts = parse_factsheet(pages['factsheet'])
    moons = parse_jpl_tables(pages['phys'], pages['elem'])
    found = parse_discoveries(pages['disc'])
    sources = {k: {'source_name': n, 'source_type': t, 'source_url': u, 'trust_level': 'auto', 'retrieved': retrieved}
               for k, (n, t, u) in SOURCES.items()}
    bodies = []
    for name in PLANETS:
        disc: dict[str, str | int] = {'known_since': 'antiquity'} if name not in MODERN and name != 'Earth' else {}
        if name in MODERN:
            year, who, src = MODERN[name]
            disc = {'year': year, 'by': ' and '.join(who), 'source': src}
        bodies.append({'id': body_id(name), 'type': 'planet', 'name': name, 'parent': 'Sun',
                       'values': facts[name], 'discovery': disc})
    year, who, src = MODERN['Pluto']
    bodies.append({'id': body_id('Pluto'), 'type': 'dwarf_planet', 'name': 'Pluto', 'parent': 'Sun',
                   'values': facts['Pluto'], 'discovery': {'year': year, 'by': ' and '.join(who), 'source': src}})
    for name, des in DWARFS.items():
        doc = json.loads(pages[f'sbdb-{name}'])
        sources[f'jpl-sbdb-{name.lower()}'] = {
            'source_name': f'NASA JPL Small-Body Database: {name}', 'source_type': 'jpl',
            'source_url': SBDB + urllib.parse.urlencode({'sstr': des, 'phys-par': 1, 'discovery': 1}),
            'trust_level': 'auto', 'retrieved': retrieved}
        values, discovery = parse_sbdb(name, doc)
        for body, key, value, unit, src, note in ((c[0], c[1], c[2], c[3], c[4], c[6]) for c in CURATED):   # what JPL's record lacks, from NASA's page
            if body == name and key not in values:
                values[key] = val(value, unit, src, note=note)
        bodies.append({'id': body_id(name), 'type': 'dwarf_planet', 'name': name, 'parent': 'Sun',
                       'values': values, 'discovery': discovery})
    for planet, names in ROUND_MOONS.items():
        for name in names:
            values = dict(moons.get((planet, name), {}))
            if name == 'Moon':   # the fact sheet's Moon column fills what JPL's satellite tables do not
                values = {**{k: v for k, v in facts.get('Moon', {}).items()
                             if k in ('surface_gravity_m_s2', 'escape_velocity_km_s', 'rotation_period_h',
                                      'day_length_h', 'mean_temperature_c', 'surface_pressure_bar')}, **values}
            disc = found.get((planet, name), {'known_since': 'antiquity'} if name == 'Moon' else {})
            record: dict = {'id': body_id(name), 'type': 'moon', 'name': name, 'parent': planet, 'values': values,
                            'discovery': disc}
            feats = [{'heading': h, 'text': t, 'source': src} for m, h, t, src in FEATURES if m == name]
            if feats:
                record['features'] = feats
            bodies.append(record)
    return {'schema': 'solar-body.schema.json', 'built': retrieved, 'sources': sources, 'bodies': bodies}


def problems(data: dict) -> list[str]:
    """Why the data may not be written: the schema, and the rule that every value and discovery cites a known
    source with an https URL."""
    from jsonschema import Draft202012Validator
    schema = json.loads(SCHEMA.read_text(encoding='utf-8'))
    out = [f'{"/".join(map(str, e.path))}: {e.message}' for e in Draft202012Validator(schema).iter_errors(data)]
    sources = data.get('sources', {})
    for k, s in sources.items():
        if not str(s.get('source_url', '')).startswith('https://'):
            out.append(f'source {k}: no https URL')
    for b in data.get('bodies', []):
        cited = [(k, v.get('source')) for k, v in b.get('values', {}).items()]
        if b.get('discovery', {}).get('source'):
            cited.append(('discovery', b['discovery']['source']))
        cited += [(f['heading'], f.get('source')) for f in b.get('features', [])]
        out += [f'{b.get("name")} {k}: source {s!r} is not listed' for k, s in cited if s not in sources]
        if not b.get('values'):
            out.append(f'{b.get("name")}: no values')
    return out


def page_text(page: str) -> str:
    """A page's words as a reader sees them: tags gone, curly quotes and dashes plain, no space before a comma."""
    text = ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', page)).split())
    plain: dict[str, str | int | None] = {'\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"',
                                          '\u2212': '-', '\u2013': '-', '\u00a0': ' '}
    text = text.translate(str.maketrans(plain))
    return re.sub(r' ([,.;:)])', r'\1', text)


def check_curated(pages: dict[str, str]) -> list[str]:
    """Each curated discovery line must be on its NASA page: the year and every name; each quoted feature too."""
    out = []
    for moon, heading, sentence, src in FEATURES:   # word for word
        if sentence not in page_text(pages[src]):
            out.append(f'{moon} {heading}: {sentence[:60]!r}... is not on {SOURCES[src][2]}')
    quoted = [(f'{r} {h}', s, src) for r, lines in OUTER_REGIONS.items() for h, s, src in lines]
    quoted += [(name, s, src) for name, _, _, lines, src in OUTER_TENTATIVE for s in lines]
    quoted += [(dwarf, s, src) for dwarf, (_, lines, src) in DWARF_MOONS.items() for s in lines]
    quoted += [(craft, s, src) for craft, *_, lines, _, _, src in NEXT_MISSIONS for s in lines]   # SSR-7
    for where, sentence, src in quoted:   # SSR-5, word for word too
        if sentence not in page_text(pages[src]):
            out.append(f'{where}: {sentence[:60]!r}... is not on {SOURCES[src][2]}')
    for src, needles in [*OUTER_NEEDLES.items(), *((m[7], m[6]) for m in NEXT_MISSIONS)]:
        out += [f'{src}: {n!r} is not on {SOURCES[src][2]}' for n in needles if n not in page_text(pages[src])]
    for body, (year, who, src) in MODERN.items():
        text = ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', pages[src])).split())
        for needle in [str(year), *who]:   # whole words: 'Galle' must not pass on the menu's 'Gallery'
            if not re.search(rf'\b{re.escape(needle)}\b', text):
                out.append(f'{body}: {needle!r} is not on {SOURCES[src][2]}')
    for body, key, src, words in ((c[0], c[1], c[4], c[5]) for c in CURATED):   # and each curated value's own words
        text = ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', pages[src])).split())
        if words not in text:
            out.append(f'{body} {key}: {words!r} is not on {SOURCES[src][2]}')
    return out


def download(url: str) -> str:
    """Fetch one page, trying again after a pause when the site is busy (NASA and JPL sometimes answer 500)."""
    req = urllib.request.Request(url, headers={'User-Agent': 'kepler-star-map/ssr-1'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:   # fixed https hosts (NASA, JPL)
                return r.read().decode('utf-8', errors='replace')
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt == 3:
                raise SystemExit(f'could not download {url}: {e}') from e
            time.sleep(10 * (attempt + 1))
    raise AssertionError('unreachable')


def fetch_all() -> dict[str, str]:
    urls = {'factsheet': SOURCES['nasa-factsheet'][2], 'phys': SOURCES['jpl-sat-phys'][2],
            'elem': SOURCES['jpl-sat-elem'][2], 'disc': SOURCES['jpl-sat-disc'][2]}
    urls |= {k: SOURCES[k][2] for k in ('nasa-uranus', 'nasa-neptune', 'nasa-pluto', 'nasa-eris', 'nasa-haumea',
                                         'nasa-makemake', 'nasa-moon', 'nasa-io', 'nasa-europa',
                                         'nasa-ganymede', 'nasa-callisto', 'nasa-mimas', 'nasa-enceladus',
                                         'nasa-tethys', 'nasa-dione', 'nasa-rhea', 'nasa-titan', 'nasa-iapetus',
                                         'nasa-miranda', 'nasa-ariel', 'nasa-umbriel', 'nasa-titania', 'nasa-oberon', 'nasa-triton', 'nasa-charon',
                                         'nasa-kuiper', 'fraser-2024', 'cheng-2026',
                                         'nasa-clipper', 'esa-juice', 'nasa-dragonfly')}
    urls |= {f'sbdb-{n}': SBDB + urllib.parse.urlencode({'sstr': d, 'phys-par': 1, 'discovery': 1})
             for n, d in DWARFS.items()}
    return {k: download(u) for k, u in urls.items()}


def render(data: dict) -> str:
    return json.dumps(data, indent=1, ensure_ascii=False) + '\n'


def render_web(data: dict) -> str:
    """web/data/solar.js: the moons that have their own page so far (those with quoted features), with only what
    the page shows: each value with its unit and source, the discovery, the features, and the sources' names and links."""
    moons = {}
    for b in data['bodies']:
        if b['type'] != 'moon' or not b.get('features'):
            continue
        moons[b['name']] = {
            'parent': b['parent'],
            'values': {k: [v['value'], v['unit'], v['source']] for k, v in b['values'].items()},
            'discovery': b['discovery'],
            'features': [[f['heading'], f['text'], f['source']] for f in b['features']],
        }
    used = {s for m in moons.values() for s in [*(v[2] for v in m['values'].values()),
                                                 *(f[2] for f in m['features']), m['discovery'].get('source')] if s}
    outer = {'regions': {r: [list(line) for line in lines] for r, lines in OUTER_REGIONS.items()},
             'tentative': [{'name': n, 'status': st, 'dates': d, 'lines': ls, 'source': src}
                           for n, st, d, ls, src in OUTER_TENTATIVE]}
    dwarf_moons = {d: {'moons': ms, 'lines': ls, 'source': src} for d, (ms, ls, src) in DWARF_MOONS.items()}
    used |= {src for lines in OUTER_REGIONS.values() for *_, src in lines} | {t[4] for t in OUTER_TENTATIVE}
    used |= {src for _, _, src in DWARF_MOONS.values()}
    upcoming = [{'craft': c, 'egg': egg, 'worlds': ws, 'arrives': when, 'lines': ls, 'plain': plain, 'source': src}
                for c, egg, ws, when, ls, plain, _, src in NEXT_MISSIONS]
    used |= {m['source'] for m in upcoming}
    out = {'built': data['built'], 'round': {p: list(ms) for p, ms in ROUND_MOONS.items()},
           'sources': {k: [s['source_name'], s['source_url']] for k, s in data['sources'].items() if k in used},
           'moons': moons, 'outer': outer, 'dwarf_moons': dwarf_moons, 'next': upcoming}
    return ('// Generated by scripts/knowledge/build_solar_system.py from knowledge/solar-system/bodies.json: do not edit.\n'
            'window.STARMAP_SOLAR = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')


def main(argv=None) -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--cached', action='store_true', help='reuse build/solar/ instead of downloading')
    p.add_argument('--check', action='store_true', help='fail if the file does not match the cached download')
    args = p.parse_args(argv)
    cache = CACHE / 'pages.json'
    if args.cached or args.check:
        saved = json.loads(cache.read_text(encoding='utf-8'))
        pages, retrieved = saved['pages'], saved['retrieved']
    else:
        pages, retrieved = fetch_all(), datetime.now(UTC).date().isoformat()
        CACHE.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps({'retrieved': retrieved, 'pages': pages}), encoding='utf-8')
    data = build(pages, retrieved)
    bad = problems(data) + check_curated(pages)
    if bad:
        sys.exit('Not written, ' + str(len(bad)) + ' problem(s):\n  ' + '\n  '.join(bad))
    text, web = render(data), render_web(data)
    if args.check:
        for path, want in ((OUT, text), (WEB, web)):
            if not path.exists() or path.read_text(encoding='utf-8') != want:
                sys.exit(f'{path.relative_to(ROOT).as_posix()} is out of date: run build_solar_system.py --cached')
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding='utf-8', newline='\n')
    WEB.write_text(web, encoding='utf-8', newline='\n')
    kinds: dict[str, int] = {}
    for b in data['bodies']:
        kinds[b['type']] = kinds.get(b['type'], 0) + 1
    n = sum(len(b['values']) for b in data['bodies'])
    print(f'{OUT.relative_to(ROOT).as_posix()}: {kinds}, {n} values from {len(data["sources"])} sources, read {retrieved}')


if __name__ == '__main__':
    main()
