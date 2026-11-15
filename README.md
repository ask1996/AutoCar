# SelfDrivingCar
Self Driving Car|Neural Network project

Download the project zip file.

Open the index.html in the browser.

Train 1000 of car's mutations to find the best path and save the path to the localstorage.

Refresh the page and see that the car finds the best path.

## Checkpoint files

Every custom preset row has a ⤓ button that downloads it as `checkpoint-<name>.json`: the population and mutation sliders, plus the brain, generation and distance if the preset is a checkpoint. **Import File** under Presets adds such a file to the list on another browser or machine. Importing never applies the checkpoint and never overwrites an existing one; a name that is already taken gets a ` (2)` suffix.

Files are validated before anything is stored: slider values must be inside the slider ranges and the brain must match the network's layer sizes with finite weights. The plain **Import** button (bare brain file) runs the same brain check.
