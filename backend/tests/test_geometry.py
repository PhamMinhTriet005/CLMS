from app.modules.safe_zones.geometry import is_valid_quadrilateral, polygon_area


def test_valid_quadrilateral() -> None:
    points = [(106.0, 10.0), (107.0, 10.0), (107.0, 11.0), (106.0, 11.0)]
    assert is_valid_quadrilateral(points)
    assert polygon_area(points) == 1.0


def test_rejects_bow_tie_polygon() -> None:
    points = [(106.0, 10.0), (107.0, 11.0), (107.0, 10.0), (106.0, 11.0)]
    assert not is_valid_quadrilateral(points)
