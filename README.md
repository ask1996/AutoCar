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
- **Evolution** (`main.js`): every generation spawns N cars from the saved
  brain. `NeuralNetwork.mutate(brain, rate)` moves each weight and bias
  towards a random value by the mutation rate. The **Population** and
  **Mutation** sliders, and the Explore / Balanced / Exploit presets, tune
  this trade-off.
- **Physics and collisions** (`car.js`, `utils.js`): cars accelerate, brake,
  and steer with friction. A car is damaged when its polygon intersects a
  road border or another car.

## Project layout

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Page layout and controls |
| `main.js` | Game loop, generations, presets, replay and import/export |
| `car.js` | Car physics, collision and drawing |
| `sensor.js` | Ray casting |
| `network.js` | Neural network and mutation |
| `road.js` | Lanes and road borders |
| `controls.js` | Keyboard and dummy-traffic controls |
| `visualizer.js` | Draws the live network on the right-hand canvas |
| `stats.js` | Per-generation stats chart |
| `utils.js` | Math helpers: `lerp`, segment and polygon intersection |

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
