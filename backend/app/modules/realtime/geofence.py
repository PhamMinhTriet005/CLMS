"""Fault-isolated N-version (N=3) geofencing engine with algorithmic diversity."""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from math import asin, atan2, cos, pi, radians, sin, sqrt
from typing import Literal

from app.modules.safe_zones.geometry import is_valid_quadrilateral

logger = logging.getLogger(__name__)

EARTH_RADIUS_METERS = 6_371_008.8
Point = tuple[float, float]  # (latitude, longitude)
Verdict = Literal["INSIDE", "OUTSIDE", "UNCERTAIN"]


@dataclass(frozen=True)
class VersionVote:
    """Result produced by a single independent geometric algorithm version."""

    algorithm: str
    inside: bool | None
    metric: float | None = None
    error: str | None = None


@dataclass(frozen=True)
class GeofenceEvaluation:
    """Consolidated N-version majority vote result for a safe zone."""

    verdict: Verdict
    votes: list[VersionVote]
    disagreement: bool
    distance_to_boundary_meters: float | None = None
    invalid_reason: str | None = None

    @property
    def boolean_votes(self) -> list[bool]:
        """Return per-version boolean list (failed versions map to `False`)."""
        return [bool(vote.inside) for vote in self.votes]


def _validate_point(point: Point) -> bool:
    lat, lon = point
    return -90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0


def haversine_distance(a: Point, b: Point) -> float:
    """Version 1 (Circle): Great-circle Haversine distance in meters."""
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_METERS * atan2(sqrt(value), sqrt(max(0.0, 1 - value)))


def equirectangular_distance(a: Point, b: Point) -> float:
    """Version 2 (Circle): Local tangent-plane metric distance in meters."""
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    x = (lon2 - lon1) * cos((lat1 + lat2) / 2)
    y = lat2 - lat1
    return EARTH_RADIUS_METERS * sqrt(x * x + y * y)


def ecef_3d_chord_distance(a: Point, b: Point) -> float:
    """Version 3 (Circle): 3D ECEF Cartesian chord distance mapped to arc length."""
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    p1 = (cos(lat1) * cos(lon1), cos(lat1) * sin(lon1), sin(lat1))
    p2 = (cos(lat2) * cos(lon2), cos(lat2) * sin(lon2), sin(lat2))
    chord = sqrt(sum((c1 - c2) ** 2 for c1, c2 in zip(p1, p2, strict=True)))
    ratio = max(0.0, min(1.0, chord / 2.0))
    return 2.0 * EARTH_RADIUS_METERS * asin(ratio)


def _to_local_meters(point: Point, origin: Point) -> tuple[float, float]:
    """Project `(lat, lon)` into local East-North meters `(x, y)` around `origin`."""
    lat0, lon0 = origin
    lat, lon = point
    cos_lat0 = cos(radians(lat0))
    x = radians(lon - lon0) * EARTH_RADIUS_METERS * cos_lat0
    y = radians(lat - lat0) * EARTH_RADIUS_METERS
    return x, y


def _on_segment_xy(
    point: tuple[float, float],
    a: tuple[float, float],
    b: tuple[float, float],
    tolerance: float = 1e-6,
) -> bool:
    px, py = point
    x1, y1 = a
    x2, y2 = b
    seg_len = sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
    if seg_len <= tolerance:
        return sqrt((px - x1) ** 2 + (py - y1) ** 2) <= tolerance
    cross = abs((px - x1) * (y2 - y1) - (py - y1) * (x2 - x1)) / seg_len
    return (
        cross <= tolerance
        and min(x1, x2) - tolerance <= px <= max(x1, x2) + tolerance
        and min(y1, y2) - tolerance <= py <= max(y1, y2) + tolerance
    )


def _min_edge_distance_xy(
    point: tuple[float, float], polygon_xy: Sequence[tuple[float, float]]
) -> float:
    px, py = point
    best = float("inf")
    count = len(polygon_xy)
    for index in range(count):
        x1, y1 = polygon_xy[index]
        x2, y2 = polygon_xy[(index + 1) % count]
        dx = x2 - x1
        dy = y2 - y1
        denom = dx * dx + dy * dy
        if denom == 0:
            dist = sqrt((px - x1) ** 2 + (py - y1) ** 2)
        else:
            t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / denom))
            proj_x = x1 + t * dx
            proj_y = y1 + t * dy
            dist = sqrt((px - proj_x) ** 2 + (py - proj_y) ** 2)
        if dist < best:
            best = dist
    return best


def _ray_casting_xy(point: tuple[float, float], polygon_xy: Sequence[tuple[float, float]]) -> bool:
    if any(
        _on_segment_xy(point, polygon_xy[index], polygon_xy[(index + 1) % len(polygon_xy)])
        for index in range(len(polygon_xy))
    ):
        return True
    x, y = point
    inside = False
    previous = polygon_xy[-1]
    for current in polygon_xy:
        x1, y1 = previous
        x2, y2 = current
        if (y1 > y) != (y2 > y):
            intersection = (x2 - x1) * (y - y1) / (y2 - y1) + x1
            if x < intersection:
                inside = not inside
        previous = current
    return inside


def _winding_number_xy(
    point: tuple[float, float], polygon_xy: Sequence[tuple[float, float]]
) -> bool:
    if any(
        _on_segment_xy(point, polygon_xy[index], polygon_xy[(index + 1) % len(polygon_xy)])
        for index in range(len(polygon_xy))
    ):
        return True
    x, y = point
    winding = 0
    count = len(polygon_xy)
    for index, (x1, y1) in enumerate(polygon_xy):
        x2, y2 = polygon_xy[(index + 1) % count]
        cross = (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1)
        if y1 <= y < y2 and cross > 0:
            winding += 1
        elif y2 <= y < y1 and cross < 0:
            winding -= 1
    return winding != 0


def _angle_sum_xy(point: tuple[float, float], polygon_xy: Sequence[tuple[float, float]]) -> bool:
    if any(
        _on_segment_xy(point, polygon_xy[index], polygon_xy[(index + 1) % len(polygon_xy)])
        for index in range(len(polygon_xy))
    ):
        return True
    x, y = point
    total = 0.0
    count = len(polygon_xy)
    for index, (x1, y1) in enumerate(polygon_xy):
        x2, y2 = polygon_xy[(index + 1) % count]
        a = (x1 - x, y1 - y)
        b = (x2 - x, y2 - y)
        total += atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])
    return abs(total) > pi


def ray_casting(point: Point, polygon: Sequence[Point]) -> bool:
    """Version 1 (Polygon): Even-odd ray-casting algorithm in local East-North meters."""
    origin = (sum(p[0] for p in polygon) / len(polygon), sum(p[1] for p in polygon) / len(polygon))
    return _ray_casting_xy(
        _to_local_meters(point, origin),
        [_to_local_meters(vertex, origin) for vertex in polygon],
    )


def winding_number(point: Point, polygon: Sequence[Point]) -> bool:
    """Version 2 (Polygon): Topological winding-number algorithm in local East-North meters."""
    origin = (sum(p[0] for p in polygon) / len(polygon), sum(p[1] for p in polygon) / len(polygon))
    return _winding_number_xy(
        _to_local_meters(point, origin),
        [_to_local_meters(vertex, origin) for vertex in polygon],
    )


def angle_sum(point: Point, polygon: Sequence[Point]) -> bool:
    """Version 3 (Polygon): Signed exterior-angle sum algorithm in local East-North meters."""
    origin = (sum(p[0] for p in polygon) / len(polygon), sum(p[1] for p in polygon) / len(polygon))
    return _angle_sum_xy(
        _to_local_meters(point, origin),
        [_to_local_meters(vertex, origin) for vertex in polygon],
    )


def _run_isolated(name: str, fn: Callable[[], tuple[bool, float | None]]) -> VersionVote:
    """Execute a single geofence algorithm version with fault isolation."""
    try:
        inside, metric = fn()
        return VersionVote(algorithm=name, inside=bool(inside), metric=metric)
    except Exception as exc:
        logger.warning("Geofence version %s raised an exception: %s", name, exc)
        return VersionVote(algorithm=name, inside=None, error=str(exc))


def _select_majority(
    votes: list[VersionVote], distance_to_boundary: float | None = None
) -> GeofenceEvaluation:
    """Apply 2-of-3 majority voting; return `UNCERTAIN` if quorum is not reached."""
    valid_votes = [vote.inside for vote in votes if vote.inside is not None]
    if len(valid_votes) < 2:
        return GeofenceEvaluation(
            verdict="UNCERTAIN",
            votes=votes,
            disagreement=True,
            distance_to_boundary_meters=distance_to_boundary,
            invalid_reason="INSUFFICIENT_ALGORITHM_QUORUM",
        )
    true_count = sum(1 for item in valid_votes if item)
    false_count = len(valid_votes) - true_count
    if true_count == false_count:
        return GeofenceEvaluation(
            verdict="UNCERTAIN",
            votes=votes,
            disagreement=True,
            distance_to_boundary_meters=distance_to_boundary,
            invalid_reason="MAJORITY_TIE",
        )
    verdict: Verdict = "INSIDE" if true_count > false_count else "OUTSIDE"
    disagreement = len(valid_votes) < len(votes) or len(set(valid_votes)) > 1
    if disagreement:
        logger.warning("N-version geofence disagreement detected: %s", votes)
    return GeofenceEvaluation(
        verdict=verdict,
        votes=votes,
        disagreement=disagreement,
        distance_to_boundary_meters=distance_to_boundary,
    )


def evaluate_circle_zone(
    point: Point,
    center: Point,
    radius_meters: float,
    algorithms: Sequence[tuple[str, Callable[[Point, Point], float]]] | None = None,
) -> GeofenceEvaluation:
    """Evaluate point-in-circle containment using 3 independent distance families."""
    if not _validate_point(point) or not _validate_point(center) or radius_meters <= 0:
        return GeofenceEvaluation(
            verdict="UNCERTAIN",
            votes=[],
            disagreement=False,
            invalid_reason="INVALID_CIRCLE_CONFIGURATION",
        )

    impls = list(
        algorithms
        or [
            ("haversine", haversine_distance),
            ("local_equirectangular", equirectangular_distance),
            ("ecef_3d_chord", ecef_3d_chord_distance),
        ]
    )
    votes = [
        _run_isolated(
            name,
            lambda fn=dist_fn: (
                (distance := fn(point, center)) <= radius_meters,
                distance,
            ),
        )
        for name, dist_fn in impls
    ]
    valid_metrics = [vote.metric for vote in votes if vote.metric is not None]
    boundary_dist = (
        abs(radius_meters - (sum(valid_metrics) / len(valid_metrics))) if valid_metrics else None
    )
    return _select_majority(votes, distance_to_boundary=boundary_dist)


def evaluate_polygon_zone(
    point: Point,
    polygon: Sequence[Point],
    algorithms: Sequence[
        tuple[str, Callable[[tuple[float, float], Sequence[tuple[float, float]]], bool]]
    ]
    | None = None,
) -> GeofenceEvaluation:
    """Evaluate point-in-polygon containment using 3 independent geometric families."""
    if not _validate_point(point) or any(not _validate_point(v) for v in polygon):
        return GeofenceEvaluation(
            verdict="UNCERTAIN",
            votes=[],
            disagreement=False,
            invalid_reason="INVALID_COORDINATES",
        )

    # `is_valid_quadrilateral` expects `(longitude, latitude)` planar pairs.
    lon_lat = [(vertex[1], vertex[0]) for vertex in polygon]
    if not is_valid_quadrilateral(lon_lat):
        return GeofenceEvaluation(
            verdict="UNCERTAIN",
            votes=[],
            disagreement=False,
            invalid_reason="INVALID_POLYGON_GEOMETRY",
        )

    origin = (
        sum(vertex[0] for vertex in polygon) / len(polygon),
        sum(vertex[1] for vertex in polygon) / len(polygon),
    )
    point_xy = _to_local_meters(point, origin)
    polygon_xy = [_to_local_meters(vertex, origin) for vertex in polygon]
    boundary_dist = _min_edge_distance_xy(point_xy, polygon_xy)

    impls = list(
        algorithms
        or [
            ("ray_casting", _ray_casting_xy),
            ("winding_number", _winding_number_xy),
            ("signed_angle_sum", _angle_sum_xy),
        ]
    )
    votes = [
        _run_isolated(name, lambda fn=poly_fn: (fn(point_xy, polygon_xy), boundary_dist))
        for name, poly_fn in impls
    ]
    return _select_majority(votes, distance_to_boundary=boundary_dist)


def circle_votes(point: Point, center: Point, radius_meters: float) -> tuple[bool, list[bool]]:
    """Backwards-compatible wrapper returning `(is_inside, per_version_booleans)`."""
    evaluation = evaluate_circle_zone(point, center, radius_meters)
    return evaluation.verdict == "INSIDE", evaluation.boolean_votes


def polygon_votes(point: Point, polygon: Sequence[Point]) -> tuple[bool, list[bool]]:
    """Backwards-compatible wrapper returning `(is_inside, per_version_booleans)`."""
    evaluation = evaluate_polygon_zone(point, polygon)
    return evaluation.verdict == "INSIDE", evaluation.boolean_votes
