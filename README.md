# UK roundabout: the driver's seat

A learner driver arrives at a UK roundabout, gives way to a car coming from the
right, then joins. Seen from the driver's seat of a right-hand-drive car, in
three.js.

## Run it

```bash
npm install && npm run dev
```

Then open the address it prints. To open it on a phone on the same Wi-Fi, use
`npm run dev -- --host` and open the "Network" address.

- Tap, click or press space to pause.
- `?t=6.5` freezes the scene at that second. `?view=top` shows it from above.
- `npm run check` tests the UK rules with numbers (see below).

## What I chose, and why

**The car is made in code** (`src/car.js`), from extruded side profiles and
simple shapes. So the licence question has a short answer: there is no
third-party model, only three.js (MIT). It also let me build the inside of a
right-hand-drive car exactly as needed, and nothing has to download: the whole
demo is about 140 kB gzipped. The price is that the car is stylised, not
photographic.

**One car, two models.** `createCockpit()` is what the driver sees: dashboard,
steering wheel on the right, instruments in mph, pillars, mirrors, bonnet.
`createCarExterior()` is what you see of other cars. The steering wheel turns
with the road, the speedometer follows the speed, the indicator blinks.

**Looking right.** The picture is 100° wide on every screen, and the head turns
40° to the right. A real head turns further, but a real driver also has side
vision and a screen has none. So the rule in the code is: turn right, but never
so far that the road ahead leaves the picture (`VIEW.keepAheadInFrame`). The
windscreen pillar hides part of the approaching car, as it does in a real car.
I left that in on purpose.

**Upright phones** get a landscape window with the caption underneath. A tall,
narrow picture cannot show the road to the right and the road ahead together.

**Left and right are tested, not eyeballed.** A mirrored scene looks fine at a
glance. `npm run check` proves: the car drives on the left, traffic goes round
clockwise and arrives from the right, the learner is at rest behind the dashed
line until the other car has passed, and the cars never come closer than 5 m.

**The drive is a function of time.** `scenarioAt(t)` in `src/scenario.js`
returns where both cars are, where the driver looks, and the caption. The route
is a chain of lines and arcs (`src/path.js`). Every number worth changing is in
`src/config.js`.

**The route follows Highway Code rule 186** for going straight on: approach in
the left lane, stay in the left-hand lane round the roundabout, signal left
after passing the exit before yours.

**Road markings are the real UK ones**: a dashed give-way line across the entry
lane, the give-way triangle, and chevron boards on the island. There are no
clockwise arrows painted on the road, because real roundabouts do not have
them.

**Speed.** About 60 draw calls and 11,000 triangles. All road paint is one
mesh; trees are instanced; textures are drawn on a canvas at start-up. Pixel
ratio is capped at 2, and if frames are slow the demo renders fewer pixels, but
only if that actually helps.

## What is unfinished

- **Not yet run on a real phone.** Measured: 60 fps on a laptop at 2880×1800,
  and 60 fps in a phone-sized window with the CPU slowed four times. That says
  nothing certain about a phone's graphics chip. The phone recording is still
  to do.
- The car is stylised. The other car has no interior and no driver, and the
  mirrors reflect only the sky.
- No sound and no spoken explanation: captions only.
- One scenario with one other car. The roundabout has no splitter islands,
  road signs or kerbs along the roads.
- The head turn is scripted. The view does not respond to the learner.
