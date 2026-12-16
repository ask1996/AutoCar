# SelfDrivingCar
Self Driving Car | Neural Network project

A browser simulation where a population of cars learns to drive through
traffic. Each car has a small neural network for a brain; the best driver of
each generation is saved and mutated to seed the next one.

## Running it

No build step or dependencies. Open `index.html` in a browser.

1. Let the cars run. The one that gets furthest is highlighted.
2. Click **Save** to store the leader's brain in `localStorage`.
3. Click **Restart** (or reload the page). New cars start from the saved brain
   with small random mutations.
4. Repeat until a car gets through the traffic. **Delete** clears the saved
   brain and starts from scratch.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `S` | Save the leader's brain |
| `R` | Restart the generation |
| `P` | Pause or resume training |
| `+` / `-` | Speed the simulation up / down (1× to 16×) |
| `Space` | Pause or resume a replay |
| `←` / `→` | Step one frame back / forward in a paused replay |

## Training tips

- **Start wide, then narrow.** Early on, use **Explore** (many cars, high
  mutation) to find any brain that gets past the first traffic. Once one
  does, Save it and switch to **Exploit** (few cars, low mutation) to
  polish it without losing what it learned.
- **Save only real progress.** Save when the leader beats the previous
  best (the HUD distance and the chart's Best value). Saving a worse run
  throws away the better brain.
- **Use checkpoints before experiments.** **+ Checkpoint** stores the
  sliders and the current leader's brain, so you can try a risky mutation
  rate and go back if it makes things worse.
- **Stuck at the same spot?** Raise the mutation rate for a few
  generations; the population is probably too similar to escape.
- **Pause to inspect.** Press `P` to freeze the cars and look at the
  sensor rays and the network diagram at the moment of a crash.

## How it works

- **Sensors** (`sensor.js`): each car casts 5 rays across a 90 degree arc in
  front of it. A reading is how close the nearest road border or traffic car
  is along that ray (0 = nothing, 1 = touching).
- **Brain** (`network.js`): a feed-forward network with layers `[5, 6, 4]`.
  The 5 inputs are the sensor readings; the 4 outputs are forward, left,
  right and reverse. A neuron fires (1) when its weighted input sum is above
  its bias, otherwise it outputs 0.
- **Evolution** (`app/evolution.js`, `genetics.js`): by default every generation
  spawns N cars from the saved brain, mutated by
  `NeuralNetwork.mutate(brain, rate)`. With **Auto-evolve** on, the end of a
  generation instead ranks every car by the furthest distance it reached,
  saves the best brain if it is a new record, and breeds the next
  generation: the top 5% are copied unchanged (elitism), and every other
  car is a child of two parents chosen by tournament selection, combined by
  uniform crossover and then mutated. With **Adaptive mut.** ticked, the mutation
  rate rises while the best distance has not improved for three
  generations. Each generation's stats also record the population's
  diversity, and **Export Stats** downloads the history as CSV.
  Auto-evolve also keeps a **hall of fame** of the five best brains ever
  seen (shown as `HoF n` under the best distance) and puts one of them back
  into every new generation, so good solutions from long ago keep
  competing. The **Population** and **Mutation**
  sliders, and the Explore / Balanced / Exploit presets, tune both modes.
- **Generation lifecycle**: a generation ends when every car is out. A car
  is out when it crashes, when it makes no forward progress for 300 steps
  (stalled), or when the generation reaches its 3600-step (one minute)
  time limit. Out cars stop moving, sensing and thinking. Each generation
  records the best, mean and median distance and how many cars crashed,
  stalled or timed out.
- **Courses** (`traffic.js`): **Classic** is a fixed layout of 13 traffic
  cars. **Endless** generates rows of traffic ahead of the leader from the
  seed box: each row blocks 1 or 2 of the 3 lanes, so it can always be
  passed, and rows behind every car are removed. The same seed gives the
  same road for every generation; a new seed tests whether a brain
  generalises or only memorised its course. With **Ramp** ticked the endless
  course starts easy and, over its first 8000px, rows block more lanes and
  come closer together. **New road each gen** gives generation N the road
  for seed `<seed>#N`, so brains are trained on many roads instead of
  memorising one.
- **Speed**: the Speed selector (or `+` / `-`) runs up to 16 simulation
  steps per drawn frame. Everything except drawing runs per step, so
  results match 1×.
- **Reproducibility** (`random.js`): networks, mutation, the genetic
  operators and the endless course all take an injectable `rng`;
  `createRng(seed)` makes any of them repeatable.
- **Physics and collisions** (`car.js`, `utils.js`): cars accelerate, brake,
  and steer with friction. A car is damaged when its polygon intersects a
  road border or another car. Each car keeps an axis-aligned bounding box,
  and collision and sensor checks skip anything whose box is out of reach
  before doing the exact segment tests.

## Project layout

For how a simulation step and a generation flow through these files, see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Page layout and controls |
| `main.js` | Entry point: starting state and the animation loop |
| `app/config.js` | Simulation constants (start line, car size, limits) |
| `app/canvas.js` | Canvases, drawing contexts and the road |
| `app/storage.js` | Safe JSON reads from `localStorage` |
| `app/settings.js` | Reads sliders, selects and checkboxes |
| `app/simulation.js` | Creating cars, restarting and one simulation tick |
| `app/course.js` | Classic and endless course traffic |
| `app/evolution.js` | Auto-evolve and the hall of fame |
| `app/bestBrain.js` | Saving, loading and deleting the best brain |
| `app/brainValidation.js` | Checks a loaded brain fits the network |
| `app/presets.js` | Built-in and custom presets, checkpoints |
| `app/checkpointFile.js` | Checkpoint file export and validated import |
| `app/presetBundle.js` | Export and import of every preset in one file |
| `app/presetList.js` | The custom preset list in the side panel |
| `app/replayRecorder.js` | Recording runs and validating replay data |
| `app/replayPlayer.js` | Replay playback, scrubbing and drawing |
| `app/replayInput.js` | Clicking and hovering cars in a paused replay |
| `app/replayFile.js` | Replay export and import |
| `app/brainFile.js` | Brain export and import |
| `app/statsActions.js` | Export Stats and Clear Stats |
| `app/importRouter.js` | Works out which kind of file is being imported |
| `app/dropImport.js` | Drag-and-drop import of any app file |
| `app/geometry.js` | Car outlines and point-in-polygon |
| `app/hud.js` | Heads-up display over the simulation |
| `app/toast.js` | Status messages |
| `app/keyboard.js` | Keyboard shortcuts |
| `car.js` | Car physics, collision and drawing |
| `sensor.js` | Ray casting |
| `network.js` | Neural network and mutation |
| `road.js` | Lanes and road borders |
| `controls.js` | Keyboard and dummy-traffic controls |
| `visualizer.js` | Draws the live network on the right-hand canvas |
| `stats.js` | Per-generation stats, summaries and chart |
| `utils.js` | Math helpers: `lerp`, segment and polygon intersection, bounding boxes |
| `random.js` | Seeded random numbers: `createRng`, `randomInt`, `shuffled` |
| `genetics.js` | Fitness, ranking, tournament selection, crossover, next generation |
| `traffic.js` | Endless procedural traffic generator |

## Tests

Unit tests use Node's built-in test runner (Node 18 or newer), no install
needed:

```
npm test
npm run check   # syntax-check every script that index.html loads
```

GitHub Actions runs the same tests on Node 18, 20 and 22 for every push to
`main` and every pull request (`.github/workflows/test.yml`).

## Checkpoint files

Every custom preset row has a ⤓ button that downloads it as `checkpoint-<name>.json`: the population and mutation sliders, plus the brain, generation and distance if the preset is a checkpoint. **Import File** under Presets adds such a file to the list on another browser or machine. Importing never applies the checkpoint and never overwrites an existing one; a name that is already taken gets a ` (2)` suffix.

Files are validated before anything is stored: slider values must be inside the slider ranges and the brain must match the network's layer sizes with finite weights. The plain **Import** button (bare brain file) runs the same brain check.

You can also drag any of the three JSON files onto the page instead of picking the right button. The file is routed by what is inside it, not its name: a typed checkpoint envelope goes to the preset list, an array of frames becomes the current replay, and an object with `levels` is treated as a brain. Several files can be dropped at once; presets and the replay are added first, and a brain asks for confirmation last because applying it reloads the page. Anything that fails validation is listed by filename in one message.

## Preset bundles

**Export All** under Presets downloads every custom preset and checkpoint as one `presets-YYYY-MM-DD.json` file. Import it with **Import File** or by dropping it on the page; both paths unpack it the same way.

A bundle is its own file type (`self-driving-car/preset-bundle`, version 1) whose `presets` array holds ordinary version 1 checkpoint objects, so every entry goes through exactly the same validation as a single checkpoint file. Entries are checked one by one: a broken entry (out-of-range slider, a brain from a different network) is reported by its position and name and skipped, and the valid ones are still added. All valid entries are written in one step, nothing is overwritten (taken names get a ` (2)` suffix, including duplicates inside the bundle), and nothing is applied, so the saved brain and the current run are left alone.
