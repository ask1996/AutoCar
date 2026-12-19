import math

import pytest

from sdcar.geometry import Point
from sdcar.sensor import Sensor

# A straight road 100 wide centred on x=0, like the simulator's Road.
LEFT = (Point(-50, -1e6), Point(-50, 1e6))
RIGHT = (Point(50, -1e6), Point(50, 1e6))
BORDERS = [LEFT, RIGHT]


def box(cx, cy, w=30, h=50):
    return [
        Point(cx - w / 2, cy - h / 2),
        Point(cx + w / 2, cy - h / 2),
        Point(cx + w / 2, cy + h / 2),
        Point(cx - w / 2, cy + h / 2),
    ]


def test_rays_fan_from_left_to_right():
    sensor = Sensor()
    rays = sensor.cast_rays(0, 0, 0)
    assert len(rays) == 5
    ends = [end for _, end in rays]
    # First ray points up-left, middle straight up, last up-right.
    assert ends[0].x < 0 < ends[-1].x
    assert ends[2].x == pytest.approx(0)
    assert ends[2].y == pytest.approx(-150)


def test_single_ray_points_straight_ahead():
    _, end = Sensor(ray_count=1).cast_rays(0, 0, 0)[0]
    assert end.x == pytest.approx(0)
    assert end.y == pytest.approx(-150)


def test_clear_road_ahead_reads_nothing_straight_on():
    sensor = Sensor()
    readings = sensor.update(0, 0, 0, BORDERS)
    assert readings[2] is None


def test_outer_rays_hit_the_road_edges():
    sensor = Sensor()
    readings = sensor.update(0, 0, 0, BORDERS)
    # The 45 degree ray reaches x=50 after 50 / sin(45deg) units of 150.
    expected = 50 / math.sin(math.pi / 4) / 150
    assert readings[0].offset == pytest.approx(expected)
    assert readings[-1].offset == pytest.approx(expected)


def test_car_ahead_is_seen_by_the_middle_ray():
    sensor = Sensor()
    readings = sensor.update(0, 0, 0, BORDERS, traffic=[box(0, -100)])
    # The car's rear edge is at y=-75, half way along the 150 long ray.
    assert readings[2].offset == pytest.approx(0.5)


def test_nearest_hit_wins():
    sensor = Sensor()
    near, far = box(0, -60), box(0, -120)
    readings = sensor.update(0, 0, 0, BORDERS, traffic=[far, near])
    assert readings[2].offset == pytest.approx(35 / 150)


def test_inputs_match_what_the_car_feeds_the_brain():
    sensor = Sensor()
    sensor.update(0, 0, 0, BORDERS, traffic=[box(0, -100)])
    inputs = sensor.inputs()
    assert inputs[2] == pytest.approx(0.5)
    assert all(0 <= v <= 1 for v in inputs)


def test_zero_rays_is_rejected():
    with pytest.raises(ValueError):
        Sensor(ray_count=0)
