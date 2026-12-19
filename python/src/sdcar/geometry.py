"""Points, segments and polygon tests.

Port of ``src/core/math.js`` and ``src/core/intersection.js``. The formulas
are kept exactly as in the JavaScript version so both give the same numbers.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import NamedTuple


class Point(NamedTuple):
    x: float
    y: float


class Touch(NamedTuple):
    """Where two segments cross.

    ``offset`` is how far along the first segment the crossing is, 0 at its
    start and 1 at its end. The sensor uses it as the distance reading.
    """

    x: float
    y: float
    offset: float


def lerp(a: float, b: float, t: float) -> float:
    """Linear interpolation: ``a`` at t=0, ``b`` at t=1."""
    return a + (b - a) * t


def get_intersection(a: Point, b: Point, c: Point, d: Point) -> Touch | None:
    """Where segment AB crosses segment CD, or None if they do not touch."""
    t_top = (d.x - c.x) * (a.y - c.y) - (d.y - c.y) * (a.x - c.x)
    u_top = (c.y - a.y) * (a.x - b.x) - (c.x - a.x) * (a.y - b.y)
    bottom = (d.y - c.y) * (b.x - a.x) - (d.x - c.x) * (b.y - a.y)

    # bottom is 0 when the segments are parallel (or either has no length).
    if bottom == 0:
        return None

    t = t_top / bottom
    u = u_top / bottom
    if 0 <= t <= 1 and 0 <= u <= 1:
        return Touch(lerp(a.x, b.x, t), lerp(a.y, b.y, t), t)
    return None


def polys_intersect(poly1: Sequence[Point], poly2: Sequence[Point]) -> bool:
    """True if any edge of one polygon crosses any edge of the other.

    A polygon entirely inside the other does not count, same as in the JS
    version: the car is only damaged when edges touch.
    """
    n1, n2 = len(poly1), len(poly2)
    for i in range(n1):
        for j in range(n2):
            if get_intersection(
                poly1[i], poly1[(i + 1) % n1], poly2[j], poly2[(j + 1) % n2]
            ):
                return True
    return False
