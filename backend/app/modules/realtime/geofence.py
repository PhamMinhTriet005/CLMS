from __future__ import annotations

from collections.abc import Sequence
from math import acos, atan2, cos, pi, radians, sin, sqrt

EARTH_RADIUS_METERS = 6_371_008.8
Point = tuple[float, float]


def haversine_distance(a: Point, b: Point) -> float:
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_METERS * atan2(sqrt(value), sqrt(max(0.0, 1 - value)))


def equirectangular_distance(a: Point, b: Point) -> float:
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    x = (lon2 - lon1) * cos((lat1 + lat2) / 2)
    y = lat2 - lat1
    return EARTH_RADIUS_METERS * sqrt(x * x + y * y)


def spherical_cosine_distance(a: Point, b: Point) -> float:
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    cosine = sin(lat1) * sin(lat2) + cos(lat1) * cos(lat2) * cos(lon2 - lon1)
    return EARTH_RADIUS_METERS * acos(max(-1.0, min(1.0, cosine)))


def circle_votes(point: Point, center: Point, radius_meters: float) -> tuple[bool, list[bool]]:
    votes = [
        haversine_distance(point, center) <= radius_meters,
        equirectangular_distance(point, center) <= radius_meters,
        spherical_cosine_distance(point, center) <= radius_meters,
    ]
    return sum(votes) >= 2, votes


def _on_segment(point: Point, a: Point, b: Point, tolerance: float = 1e-10) -> bool:
    y, x = point
    y1, x1 = a
    y2, x2 = b
    cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)
    return (
        abs(cross) <= tolerance
        and min(x1, x2) <= x <= max(x1, x2)
        and min(y1, y2) <= y <= max(y1, y2)
    )


def ray_casting(point: Point, polygon: Sequence[Point]) -> bool:
    if any(
        _on_segment(point, polygon[index], polygon[(index + 1) % len(polygon)])
        for index in range(len(polygon))
    ):
        return True
    y, x = point
    inside = False
    previous = polygon[-1]
    for current in polygon:
        y1, x1 = previous
        y2, x2 = current
        if (y1 > y) != (y2 > y):
            intersection = (x2 - x1) * (y - y1) / (y2 - y1) + x1
            if x < intersection:
                inside = not inside
        previous = current
    return inside


def winding_number(point: Point, polygon: Sequence[Point]) -> bool:
    if any(
        _on_segment(point, polygon[index], polygon[(index + 1) % len(polygon)])
        for index in range(len(polygon))
    ):
        return True
    y, x = point
    winding = 0
    for index, (y1, x1) in enumerate(polygon):
        y2, x2 = polygon[(index + 1) % len(polygon)]
        cross = (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1)
        if y1 <= y < y2 and cross > 0:
            winding += 1
        elif y2 <= y < y1 and cross < 0:
            winding -= 1
    return winding != 0


def angle_sum(point: Point, polygon: Sequence[Point]) -> bool:
    if any(
        _on_segment(point, polygon[index], polygon[(index + 1) % len(polygon)])
        for index in range(len(polygon))
    ):
        return True
    y, x = point
    total = 0.0
    for index, (y1, x1) in enumerate(polygon):
        y2, x2 = polygon[(index + 1) % len(polygon)]
        a = (x1 - x, y1 - y)
        b = (x2 - x, y2 - y)
        total += atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])
    return abs(total) > pi


def polygon_votes(point: Point, polygon: Sequence[Point]) -> tuple[bool, list[bool]]:
    if len(polygon) < 3:
        return False, [False, False, False]
    votes = [ray_casting(point, polygon), winding_number(point, polygon), angle_sum(point, polygon)]
    return sum(votes) >= 2, votes
