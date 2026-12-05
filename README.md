# SelfDrivingCar
Self Driving Car|Neural Network project

Download the project zip file.

Open the index.html in the browser.

Train 1000 of car's mutations to find the best path and save the path to the localstorage.

Refresh the page and see that the car finds the best path.

## Checkpoint files

Every custom preset row has a ⤓ button that downloads it as `checkpoint-<name>.json`: the population and mutation sliders, plus the brain, generation and distance if the preset is a checkpoint. **Import File** under Presets adds such a file to the list on another browser or machine. Importing never applies the checkpoint and never overwrites an existing one; a name that is already taken gets a ` (2)` suffix.

Files are validated before anything is stored: slider values must be inside the slider ranges and the brain must match the network's layer sizes with finite weights. The plain **Import** button (bare brain file) runs the same brain check.

You can also drag any of the three JSON files onto the page instead of picking the right button. The file is routed by what is inside it, not its name: a typed checkpoint envelope goes to the preset list, an array of frames becomes the current replay, and an object with `levels` is treated as a brain. Several files can be dropped at once; presets and the replay are added first, and a brain asks for confirmation last because applying it reloads the page. Anything that fails validation is listed by filename in one message.

## Preset bundles

**Export All** under Presets downloads every custom preset and checkpoint as one `presets-YYYY-MM-DD.json` file. Import it with **Import File** or by dropping it on the page; both paths unpack it the same way.

A bundle is its own file type (`self-driving-car/preset-bundle`, version 1) whose `presets` array holds ordinary version 1 checkpoint objects, so every entry goes through exactly the same validation as a single checkpoint file. Entries are checked one by one: a broken entry (out-of-range slider, a brain from a different network) is reported by its position and name and skipped, and the valid ones are still added. All valid entries are written in one step, nothing is overwritten (taken names get a ` (2)` suffix, including duplicates inside the bundle), and nothing is applied, so the saved brain and the current run are left alone.
