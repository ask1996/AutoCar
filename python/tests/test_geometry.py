import pytest

from sdcar.geometry import Point, get_intersection, lerp, polys_intersect


def test_lerp_ends_and_middle():
    assert lerp(2, 10, 0) == 2
    assert lerp(2, 10, 1) == 10
    assert lerp(2, 10, 0.25) == 4


def test_crossing_segments_meet_in_the_middle():
    touch = get_intersection(Point(0, 0), Point(10, 0), Point(5, -5), Point(5, 5))
    assert touch is not None
    assert touch.x == pytest.approx(5)
    assert touch.y == pytest.approx(0)
    assert touch.offset == pytest.approx(0.5)


def test_offset_is_measured_along_the_first_segment():
    touch = get_intersection(Point(0, 0), Point(10, 0), Point(2, -1), Point(2, 1))
    assert touch.offset == pytest.approx(0.2)


def test_parallel_segments_never_touch():
    touch = get_intersection(Point(0, 0), Point(10, 0), Point(0, 1), Point(10, 1))
    assert touch is None


def test_segments_that_would_cross_if_longer_do_not_touch():
    assert get_intersection(Point(0, 0), Point(1, 0), Point(5, -5), Point(5, 5)) is None


def test_touching_at_an_endpoint_counts():
    touch = get_intersection(Point(0, 0), Point(10, 0), Point(10, -5), Point(10, 5))
    assert touch.offset == pytest.approx(1)


def square(cx, cy, half):
    return [
        Point(cx - half, cy - half),
        Point(cx + half, cy - half),
        Point(cx + half, cy + half),
        Point(cx - half, cy + half),
    ]


def test_overlapping_squares_intersect():
    assert polys_intersect(square(0, 0, 1), square(1, 1, 1))


def test_far_apart_squares_do_not_intersect():
    assert not polys_intersect(square(0, 0, 1), square(10, 10, 1))


def test_square_inside_another_does_not_count():
    assert not polys_intersect(square(0, 0, 5), square(0, 0, 1))
