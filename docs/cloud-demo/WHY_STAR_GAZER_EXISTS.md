# Why Star Gazer exists

*A short position paper on the Kepler Star Map and its model, Star Gazer. December 2026.*

## The problem

Between 2009 and 2013 NASA's Kepler space telescope stared at one patch of sky, watching about 150,000 stars for
the tiny, regular dips in brightness that a planet makes when it crosses its star. It changed what we know: planets
turned out to be common, and small rocky ones most common of all. The mission's legacy is a catalogue of thousands of
signals, each labelled a confirmed planet, a candidate still waiting, or a false positive.

That catalogue is complete, careful and almost entirely unreadable to the people who paid for it. A row in the
NASA Exoplanet Archive is a set of numbers: an orbital period, a radius in Earth radii, a disposition. It does not
say why a world is interesting, how its status was decided, what is still uncertain, or what a non-specialist could
do with it. The open candidates, the most scientifically alive part of the catalogue, are the least visible of all.

## What already exists

The gap is not for lack of effort. The **NASA Exoplanet Archive** is the authoritative record, built for
researchers. **NASA's Eyes on Exoplanets** renders worlds in 3D and shows where they are. Citizen-science projects
such as **Planet Hunters** invited volunteers to inspect Kepler light curves by eye, and volunteers found real
candidates and at least one famous oddity. Each of these does its job well: one stores the truth, one shows it, one
asks the public to help find more.

What none of them does is let a person **engage with the open questions as open questions**: to look at a candidate
nobody has ruled on, make a call, and find out later whether they were right; to see a machine's judgement beside
their own, with an honest account of how good that machine is; to learn why a particular world matters, with every
claim traceable to a source.

## NASA's role, and ours

NASA's role is discovery and verification: deciding what exists. That role is not Star Gazer's, and the project is
built so that it can never pretend otherwise. Every number on the map comes from NASA; when NASA changes a value or
rules on a candidate, the map follows, dated. Star Gazer's role is interpretation and participation: helping people
understand what was found, how confident anyone can be, and what is still undecided.

## The approach: four layers on top of NASA's data

**A model with an honest error bar.** Star Gazer is a neural network that reads a candidate's light curve and
catalogue data and judges planet or false positive, without using any of NASA's own vetting outputs. It reaches
97.2% accuracy on stars it never saw in training, slightly above NASA's own vetting score on the same cases (96.8%),
and an independent audit found no leakage. Just as important is what the project refuses to claim: that figure is on
cases NASA had already decided, and the open candidates are harder. Every later attempt to improve the model was
registered in advance, and the failures (three of three not adopted) were published as fully as a success would have
been. A public model is only worth trusting if it is honest about its limits.

**A prediction layer.** On 14 October 2026 Star Gazer scored every one of the 1,976 open Kepler candidates and
published the scores with that date. As NASA rules on them, the map records each ruling and checks it against the
prediction made beforehand. This is the cleanest test a model can face, because nobody, including the author, can
shape its outcome. A second, experimental model (Colossus, a specialist in giant planets) disagrees with Star Gazer on
51 candidates; each disagreement will be settled by NASA in turn. And players can make their own calls, which, once
stored with the server's own clock, become a verifiable record of human forecasts made before the answer existed.

**A knowledge layer.** Each world gets context: which other worlds are most like it, what makes it unusual (for
example, a giant on an orbit longer than nine years, rare among the confirmed giants), and, in time, its discovery
story and why astronomers care. The rule is strict: NASA's data changes automatically; anything else is reviewed by a
person against a named source; nothing is invented. A monthly audit compares the map with NASA's latest table and
reports what drifted.

**An explorer layer.** People learn by doing and remember what they own. The map is a pixel-art game: you explore
more than 3,600 star systems, collect achievements that light up as stars in real constellations, keep a Captain's Log of your
finds and calls, and build an explorer profile. It is built so that someone with no astronomy background can start
playing in seconds, and so that the science (the predictions, the uncertainty, the sources) is the game rather than a
page beside it. Progress stays in the player's own browser unless they choose an account; there are no ads and no
tracking.

## Why the cloud, and why it is built this way

Accounts let players keep their progress across devices, but their real purpose here is the prediction record: a call
saved only in a browser can be changed, while a call timestamped by a server the player cannot write to directly is
evidence. That makes the infrastructure part of the argument rather than an afterthought, and it is why it is built
with the same care as the model: a private network for the data, a single, narrow public door, firewalls at every
layer, and every security claim checked by tests and an independent scanner.

## The vision

The long-term aim is a living observatory: a place where the public follows the ongoing story of these worlds as it
is written, with each new NASA ruling settling predictions made by a model, a rival model and thousands of people,
and each world's page growing with reviewed, sourced knowledge. Planned next steps include a browser-only lab for
analysing one's own night-sky photographs and reviewed knowledge on each world's card. None of these change the
founding rule: NASA discovers the worlds; Star Gazer helps people understand them, predict on them, and be there when
the answer comes.

**In one line:** NASA discovers exoplanets; Star Gazer turns those discoveries into a participatory observatory where
anyone can explore, interpret and predict, against a model that is honest about how much it knows.
