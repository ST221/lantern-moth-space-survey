# Lantern Moth — A Survey of the Veil Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ST221/lantern-moth-space-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ST221/lantern-moth-space-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An entry for make.fun's [space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) bounty, built by AI agents.

Fly the survey skiff *Lantern Moth* out from Kestrel Waystation into the uncharted Veil Reach.
Every burn spends fuel, every day spends the reactor clock. Sweep worlds with the scan lantern:
ice refuels you, wrecks mend the hull, crystal lattices, spore-mats and tide choruses pay in survey
data, storms and flares scorch the plating, and echo beacons point to hidden worlds past the rim,
where the richest vaults wait. Bring your data home to Kestrel to bank it before the clock runs out.

Everything is original: names, procedural planets and suns, hand-drawn canvas ship, synthesised sound.
No libraries, no network, no build step.

## Play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```
node serve.ts          # http://localhost:8080
```

`?seed=N` picks a sector; the same seed always charts the same Reach.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Main engine (burns fuel) |
| A D / ← → | Turn |
| S / ↓ | Retro jets: brake against your drift (burns less fuel) |
| E / Space | Sweep the world in range (hold under 170 u/s); dismiss a find card |
| M / Tab | Star map and route planning |
| F | Dock at / undock from Kestrel Waystation |
| 1 / 2 / 3 | While docked: refuel, patch hull, end the voyage |
| P / Esc | Pause |
| Enter | Launch / new sector after the report · R replays the same sector |

On the star map, click charted worlds (or Kestrel) to add waypoints; right-click undoes the last,
C clears. Each leg shows its estimated fuel and days, and the panel shows the fuel and days you
would have left after the whole route.

## How to play

- The ship drifts: thrust builds speed, the Veil's dust slowly bleeds it away, suns pull you in
  and their coronas burn. Asteroid belts dent the hull.
- Fly within the dashed sweep ring of a world, slow down, and press E. The sweep takes a day.
- Finds further from Kestrel are worth more (inner ×1, middle ×1.8, outer ×2.9, rim ×4.2).
- Survey data is unbanked until you dock at Kestrel. If the 100-day clock runs out away from
  home, or the hull fails, or you drift with dry tanks, only half of it gets home.
- Score = credits + data kept + 25 per world surveyed, ranked from Cadet Charter to
  Lantern-Bearer of the Reach.

## Systems

The Reach spans five rings of star systems out to the rim, with more systems in each wider ring
so worlds lie about as thick by the Rift as near home, and every sector deals each outer ring a
mix of system styles that fly differently (`STYLES` in `sim/sector.js`):

- Plain stars: the gentle inner ring.
- Binary stars: a companion sun in a tight orbit, two coronae to thread, slightly richer worlds.
- Nebula systems: a cloud of glowing gas (`art/nebula.js`) whose thick dust drags at the hull,
  but whose worlds pay a third more.
- Pulsars: a small white-blue core with sweeping lighthouse beams, a stronger pull and a wider,
  hotter corona.
- Black holes: an accretion disk round a black core, the strongest pull and the best pay.

Past the rim lies the Rift, a churning violet edge of torn space. Fly far enough out and it takes
hold, draws the Moth in and throws her through a tunnel to the outskirts of a random system with
worlds still to survey, paying a reading of rift data (220 for the first jump, half as much each
time after). The far Reach is worth the trip in other ways too: finds and caches pay more in the
outer rings and lantern blooms grow common there (`sim/rift.js`, `?shot=rift|rift-jump`). The Rift
shows as a violet edge in flight, on the sensor sweep and on the star map, on every side; the
flight view centres on the open sky left of the log and radar, so it is in sight whichever way
the Moth flies.

Free fuel depots sit just outside six of the outer systems: hold still beside one and it fills
the 150-unit tank from its limited stock. `?shot=tour-hole|tour-pulsar|tour-binary|tour-nebula|tour-depot`
frames each one up close.

## Feel

- Forgiving by design: belts are sparse, large, lit rocks that ring red when the Moth is near,
  and none lie within 1300u of Kestrel;
  hitboxes are generous and a short guard after each knock stops chained dents. With no course
  plotted the nav box and an amber arrow always show the way home and whether the tank will make
  it; H lays in a course for Kestrel, and a one-time reserve tank opens when the main tank runs dry.
- Caches lie in little drifts across the Reach: amber fuel cells, green hull patches, cyan data
  shards and the rare pink lantern bloom. About 120 are laid out once when the voyage begins,
  spread evenly over the Reach and richer further out, and a collected cache never comes back. The lantern draws
  them in once close, each bursts with motes and a floating gain that flies
  into its counter, and sweeping a drift chains pickups for bonus data with a rising chime. The
  nearest off-screen ones show as chevrons on the edge of open sky and as dots on the sensor sweep (`sim/caches.js`,
  `art/caches.js`, `?shot=salvage`).
- Thrust leaves a hot plume and a wake; retro jets puff against the drift; the camera leans into
  nearby systems and pushes in on a world while the lantern sweeps it.
- A belt rock throws sparks and a white flash, shakes the view, cracks the HULL readout and pulses
  the screen red. Skimming a corona wraps the hull in heat haze and burns the screen's edges orange.
- A sweep that answers lights the world up, streams motes of light into the lantern, floats the
  gain (+DATA, +FUEL) above the ship and flies it into its counter, raises the NEW DISCOVERY banner
  with a chime, and slides the find into the survey log. Rare finds and hidden worlds get god-rays,
  a flash and a fanfare. Docking streams the banked data into the credits counter.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot, loop and screens.
- `game/src/sim/` — rules: sector generation, ship flight, scanner and finds, route estimates, voyage state, autopilot.
- `game/src/art/` — procedural planets, suns, sky, ship, surface vistas and the flight scene.
- `game/src/ui/` — console HUD, survey log, discovery cards, star map, voyage report, title/dock screens.
- `game/src/sim/feedback.js` — game-feel timers stepped with the rules: shake, hull-crack flash, corona heat, light-motes, floating gains, the discovery banner, banking.
- `game/src/art/effects.js` (world) and `game/src/ui/feedbackOverlay.js` (screen) draw them.
- `game/src/shots.js` — screenshot scenes (`?shot=voyage|cruise|impact|corona|bank|map|discovery|report&seed=N`, `&moment=s` after the sweep), flown by the autopilot under the real rules.
- `shots.json` lists the screenshots; `main.ts` hands the entry in.

## License

MIT, see LICENSE.
