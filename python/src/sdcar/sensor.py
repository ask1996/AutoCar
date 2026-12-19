"""Ray sensor that tells the car how close the road edges and traffic are.

Port of ``src/core/sensor.js``. Rays fan out in front of the car; each
reading is the nearest thing the ray hits, or None if it hits nothing.

Angles use the simulator's convention: angle 0 points up the screen
(towards negative y) and a positive angle turns left.
"""

from __future__ import annotations

import logging
import math
from collections.abc import Sequence
from dataclasses import dataclass, field

from .geometry import Point, Touch, get_intersection, lerp

log = logging.getLogger(__name__)

Segment = tuple[Point, Point]
Polygon = Sequence[Point]


@dataclass
class Sensor:
    ray_count: int = 5
    ray_length: float = 150.0
    ray_spread: float = math.pi / 2
    rays: list[Segment] = field(default_factory=list)
    readings: list[Touch | None] = field(default_factory=list)

    def __post_init__(self) -> None:
        if self.ray_count < 1:
            raise ValueError("ray_count must be at least 1")

    def cast_rays(self, x: float, y: float, angle: float) -> list[Segment]:
        """Rays from the car at (x, y), spread evenly around its heading."""
        self.rays = []
        for i in range(self.ray_count):
            t = 0.5 if self.ray_count == 1 else i / (self.ray_count - 1)
            ray_angle = lerp(self.ray_spread / 2, -self.ray_spread / 2, t) + angle
            start = Point(x, y)
            end = Point(
                x - math.sin(ray_angle) * self.ray_length,
                y - math.cos(ray_angle) * self.ray_length,
            )
            self.rays.append((start, end))
        return self.rays

    def update(
        self,
        x: float,
        y: float,
        angle: float,
        road_borders: Sequence[Segment],
        traffic: Sequence[Polygon] = (),
    ) -> list[Touch | None]:
        """Cast the rays and work out what each one hits first."""
        self.cast_rays(x, y, angle)
        self.readings = [self._reading(ray, road_borders, traffic) for ray in self.rays]
        log.debug("sensor readings: %s", self.readings)
        return self.readings

    def inputs(self) -> list[float]:
        """Readings as network inputs: 0 for nothing seen, near 1 for very close.

        Same mapping the car uses before calling the brain.
        """
        return [0.0 if r is None else 1 - r.offset for r in self.readings]

    @staticmethod
    def _reading(
        ray: Segment, road_borders: Sequence[Segment], traffic: Sequence[Polygon]
    ) -> Touch | None:
        start, end = ray
        touches = []
        for a, b in road_borders:
            touch = get_intersection(start, end, a, b)
            if touch:
                touches.append(touch)
        for poly in traffic:
            n = len(poly)
            for j in range(n):
                touch = get_intersection(start, end, poly[j], poly[(j + 1) % n])
                if touch:
                    touches.append(touch)
        return min(touches, key=lambda t: t.offset, default=None)
