# sdcar (Python)

The Python half of the project. The browser simulator in the repo root is
still the visual demo; this package is where the headless simulation,
training and later the computer vision and planning work will live.

Right now it holds straight ports of three pieces of the JavaScript core,
kept numerically identical so results can be compared between the two:

| Module | Port of | What it does |
| --- | --- | --- |
| `sdcar.geometry` | `src/core/math.js`, `src/core/intersection.js` | `lerp`, segment and polygon intersection |
| `sdcar.network` | `src/core/network.js` | The car's feed-forward network and mutation |
| `sdcar.sensor` | `src/core/sensor.js` | Ray casting against road borders and traffic |

## Setup

From this folder (`python/`):

```
python -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate     # macOS / Linux
pip install -e ".[dev]"
```

## Checks

```
pytest
ruff check .
```

CI runs both on Python 3.10 to 3.13 for every push to `main` and every pull
request that touches `python/` (`.github/workflows/python.yml`).
