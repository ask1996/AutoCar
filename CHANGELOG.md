# Changelog

Notable changes to the simulator. Dates are when the change reached `main`.

## 2026-12-16

### Added

- Settings are remembered across reloads, and **Share Settings** copies a
  link that opens the simulator with the same settings.
- **Export Session** / **Import Session** move the saved brain, hall of
  fame, generation history, presets and settings to another browser.
- Hall of fame panel with a **Use** button per brain and a one-line
  training summary.
- Keyboard help (`?` or `H`) and a frames / steps per second meter (`F`).

### Changed

- Scripts moved into `src/core`, `src/ui` and `src/app`, and styles into
  `css/`. `main.js` was split into one file per feature.
- Every export uses one shared download helper.

### Fixed

- With auto-evolve on, the simulation no longer freezes when a generation
  ends on the last step of a frame (the new leader was drawn before its
  sensor had cast any rays).
