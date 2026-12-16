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
`index.html` matters: helpers (`utils.js`, `network.js`, `sensor.js`) load
before the classes that use them, the `app/` scripts come next, and
`main.js` loads last. Put new UI or app features in their own file under
`app/` and add its `<script>` tag before `main.js`. See the table
in the README for what each file does.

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
