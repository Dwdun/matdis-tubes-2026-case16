"""Tes skrip scripts/osm_to_meters.py (konversi koordinat dan footprint bangunan)."""

import importlib.util
import json
import sys
from pathlib import Path

import pytest

_spec = importlib.util.spec_from_file_location("osm_script", Path("scripts/osm_to_meters.py"))
osm = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(osm)

REF = (1.288515, 103.819162)


def _sample(levels="5", extra=None):
    tags = {"building": "yes", "name": "Uji"}
    if levels is not None:
        tags["building:levels"] = levels
    tags.update(extra or {})
    return {"elements": [{
        "type": "way", "id": 1, "nodes": [1, 2, 3, 4], "tags": tags,
        "geometry": [{"lat": 1.288515, "lon": 103.819162}, {"lat": 1.288515, "lon": 103.819262},
                     {"lat": 1.288415, "lon": 103.819262}, {"lat": 1.288415, "lon": 103.819162}],
    }]}


def test_axes_east_positive_south_positive():
    x, y = osm.latlon_to_meters(REF[0] - 0.0001, REF[1] + 0.0001, *REF)
    assert x > 0 and y > 0


def test_reference_point_is_origin():
    assert osm.latlon_to_meters(*REF, *REF) == (0.0, 0.0)


def test_building_height_priority():
    assert osm.building_height({"height": "20 m", "building:levels": "3"}) == 20.0
    assert osm.building_height({"building:levels": "4"}) == 12.0
    assert osm.building_height({"building:levels": "5"}) == 15.0
    assert osm.building_height({}) == 12.0
    assert osm.building_height({"height": "tinggi"}) == 12.0


def test_polygon_area_square():
    assert osm.polygon_area([(0, 0), (10, 0), (10, 5), (0, 5)]) == 50.0


def test_convert_overpass_has_footprint_area_height_and_attribution():
    result = osm.convert_overpass(_sample(), *REF)
    building = result["buildings"][0]
    assert building["height_m"] == 15.0
    assert building["area_m2"] == pytest.approx(123.7, rel=0.02)  # ~11,1 m x ~11,1 m
    assert len(building["footprint_m"]) == 4
    assert "OpenStreetMap" in result["metadata"]["attribution"]


def test_cli_writes_valid_json(tmp_path, monkeypatch):
    raw, out = tmp_path / "raw.json", tmp_path / "osm.json"
    raw.write_text(json.dumps(_sample()), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["osm_to_meters.py", "--input", str(raw), "--output", str(out)])
    osm.main()
    data = json.loads(out.read_text(encoding="utf-8"))  # gagal bila ada sisa "\n" literal
    assert len(data["buildings"]) == 1
    assert out.read_text(encoding="utf-8").endswith("}\n")