# Architecture

How one training step and one generation flow through the code. File
names refer to the scripts loaded by `index.html`, in this order:
`random.js`, `visualizer.js`, `network.js`, `sensor.js`, `utils.js`,
`road.js`, `controls.js`, `car.js`, `genetics.js`, `traffic.js`,
`stats.js`, then the `app/*.js` scripts (UI, presets, replay, import and
export; see the README table) and finally `main.js`, which creates the
starting state and starts the loop. Each defines globals used by the ones
after it; the `app/` scripts only declare functions and constants, so they
can be loaded in tests without a running game.

## One simulation step (`stepSimulation` in `app/simulation.js`)

1. **Traffic upkeep.** On the endless course,
   `TrafficGenerator.update(leaderY, rearY)` spawns rows up to
   `spawnAhead` px in front of the leader and drops rows more than
   `despawnBehind` px behind the rearmost car still driving.
2. **Traffic moves.** Each traffic car (`Car`, control type `Dummy`)
   drives straight ahead.
3. **AI cars update** (`Car.update`), for each car that is not out:
   - `#move` applies acceleration, friction and steering;
   - `#trackProgress` updates `bestY` / `framesSinceProgress`;
   - the outline (`polygon`) and its bounding box (`bounds`) are rebuilt;
   - `#assessDamage` checks road borders, then traffic whose box overlaps;
   - `Sensor.update` casts 5 rays against borders and nearby traffic;
   - `NeuralNetwork.feedForward` turns the readings into the four
     controls (forward, left, right, reverse).
4. **Stall check.** `Car.checkStall(STALL_FRAMES)` retires cars that have
   not beaten their best position for 300 steps.
5. **Leader.** `bestCar` is the car with the smallest `y`.
6. **Recording.** The leader and up to N trailing cars are stored as a
   replay frame (`capturePack`).
7. **Time limit.** At `MAX_GENERATION_FRAMES` every car still driving is
   retired with reason `"timeout"`.
8. **Generation end.** When every car is out: stats are recorded
   (`GenerationStats.recordGeneration` with all distances and outcomes),
   the replay becomes available, and with Auto-evolve on
   `evolveNextGeneration` breeds and starts the next generation.

`animate` runs this step `getSimSpeed()` times per frame (unless paused or
replaying), then draws once.

## A car's possible endings

| How it ends | Set by | `damaged` | `retiredBy` |
| --- | --- | --- | --- |
| Hits a border or traffic | `Car.#assessDamage` | `true` | `null` |
| No progress for 300 steps | `Car.checkStall` | `true` | `"stalled"` |
| Generation time limit | `stepSimulation` | `true` | `"timeout"` |

## Evolution (`genetics.js`)

`evolveNextGeneration` builds `{ brain, fitness }` entries, where fitness
is `Genetics.fitnessOf(car, START_Y)`: the furthest distance the car ever
reached. `Genetics.nextGeneration` then:

1. ranks the entries (stable, fittest first);
2. copies the top `eliteCount` brains unchanged;
3. fills the rest with children: two `tournament` picks, `crossover`
   (each gene from either parent), then `NeuralNetwork.mutate`.

The best brain is written to `localStorage.bestBrain` only when its
fitness beats `localStorage.bestDistance`. The top three of each
generation are also offered to the `HallOfFame`, and one hall-of-fame brain
replaces the last bred child of every new generation. With adaptive
mutation on, `Genetics.adaptiveMutationRate` raises the rate while
`Genetics.stagnation(history)` shows no new best.

## Replays

Each simulation step of a generation appends a frame:
`{ x, y, angle, pack, traffic }`. `pack` holds `[x, y, angle, crashed]`
for up to N trailing cars, and `traffic` holds `[x, y]` for every traffic
car within 1000px of the leader, so playback shows the road as it was.
Frames exported before `traffic` existed are drawn with the current
traffic instead.

## Persistence (`localStorage`)

| Key | Contents | Written by |
| --- | --- | --- |
| `bestBrain` | Saved brain (JSON of `NeuralNetwork`) | Save, auto-evolve, imports |
| `bestDistance` | Distance of the saved brain, in px | Save, auto-evolve |
| `genStats` | Last 30 generations: `gen`, `distance`, `mean`, `median`, `outcomes` | `GenerationStats` |
| `customPresets` | Named presets and checkpoints | Preset UI, imports |
| `hallOfFame` | Up to 5 `{ fitness, brain }`, fittest first | Auto-evolve |

Reads go through `readStoredJSON` (or a `try` in `GenerationStats`), so a
corrupted value falls back to a default instead of breaking the page.

## Randomness

Everything random takes an `rng` with the `Math.random` contract.
`createRng(seed)` (`random.js`) returns a seeded one. The endless course
always uses the seed from the Course box; training itself uses
`Math.random` unless a caller passes a seeded rng.

## Tests

`tests/load.js` runs the browser scripts in a Node `vm` context, so the
game files need no module syntax. `npm test` runs the unit tests;
`npm run check` parses every script `index.html` loads.
