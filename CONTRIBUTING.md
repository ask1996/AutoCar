# Contributing

Thanks for helping out. The project is deliberately small: plain
JavaScript files loaded by `index.html`, no framework and no build step.

## Getting started

1. Clone the repo and open `index.html` in a browser. That is the whole
   setup. If your browser blocks local files, serve the folder instead,
   for example with `python -m http.server` and open
   <http://localhost:8000>.
2. Run the tests with `npm test` (Node 18 or newer, nothing to install).

## Code layout

Each file defines globals that later files use, so the `<script>` order in
`index.html` matters:

- `src/core/` holds the simulation (car, sensor, network, genetics,
  traffic, stats) and must not touch the page.
- `src/ui/` holds canvas drawing helpers.
- `src/app/` holds page features. Put each new feature in its own file
  here, keep its logic in plain functions that tests can call, and add its
  `<script>` tag before `src/main.js`.
- `src/main.js` loads last and is the only script that runs code at load.
- Styles go in `css/`, one file per area of the page.

See the table in the README for what each file does.

## Guidelines

- Keep it dependency-free. New code should run by opening `index.html`.
- Add or update a test in `tests/` for logic changes (physics, sensors,
  network, stats). Tests load the browser scripts into a Node `vm` context
  through `tests/load.js`, so game files need no module syntax.
- Keep the network shape `[5, 6, 4]` unless the change is about that:
  saved brains, checkpoints and replays are validated against it and would
  stop importing.
- Match the surrounding style; the `.editorconfig` sets 4-space indents and
  LF line endings.

## Commits and pull requests

- One logical change per commit, with a
  [Conventional Commits](https://www.conventionalcommits.org/) style
  subject: `feat:`, `fix:`, `perf:`, `refactor:`, `test:`, `docs:`,
  `style:`, `chore:` or `ci:`.
- Explain *why* in the commit body when it is not obvious from the diff.
- Make sure `npm test` passes; GitHub Actions runs it on every pull
  request.
