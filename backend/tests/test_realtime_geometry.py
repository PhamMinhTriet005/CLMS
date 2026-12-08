from app.modules.realtime.geofence import circle_votes, polygon_votes


def test_three_circle_algorithms_reach_majority() -> None:
    inside, votes = circle_votes((10.7721, 106.6578), (10.7721, 106.6578), 20)
    assert inside is True
    assert votes == [True, True, True]

    outside, votes = circle_votes((10.7731, 106.6578), (10.7721, 106.6578), 20)
    assert outside is False
    assert votes == [False, False, False]


def test_three_polygon_algorithms_include_boundary() -> None:
    polygon = [(10.0, 106.0), (10.0, 107.0), (11.0, 107.0), (11.0, 106.0)]
    inside, votes = polygon_votes((10.5, 106.5), polygon)
    assert inside is True
    assert votes == [True, True, True]

    boundary, votes = polygon_votes((10.0, 106.5), polygon)
    assert boundary is True
    assert votes == [True, True, True]
