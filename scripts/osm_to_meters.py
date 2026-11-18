"""Konversi koordinat OSM (lat/lon) menjadi meter relatif terhadap H01.

Contoh:
  python scripts/osm_to_meters.py --input osm_raw.json --output docs/model/osm_redhill.json
  python scripts/osm_to_meters.py --fetch --radius 180 --output docs/model/osm_redhill.json
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from urllib.request import Request, urlopen

EARTH_RADIUS_M = 6_371_000.0
DEFAULT_REF_LAT = 1.288515
DEFAULT_REF_LON = 103.819162


def latlon_to_meters(lat: float, lon: float, ref_lat: float, ref_lon: float) -> tuple[float, float]:
    """x positif ke timur dan y positif ke selatan, proyeksi lokal equirectangular."""
    phi0 = math.radians(ref_lat)
    x = EARTH_RADIUS_M * math.radians(lon - ref_lon) * math.cos(phi0)
    y = -EARTH_RADIUS_M * math.radians(lat - ref_lat)
    return round(x, 3), round(y, 3)


def building_height(tags: dict) -> float:
    """Prioritas: tag height, building:levels * 3 m, lalu default 12 m."""
    raw_height = tags.get("height")
    if raw_height:
        try:
            value = float(str(raw_height).lower().replace("meters", "").replace("meter", "").replace("m", "").strip())
            if value > 0:
                return value
        except ValueError:
            pass
    levels = tags.get("building:levels")
    if levels:
        try:
            value = float(levels) * 3.0
            if value > 0:
                return value
        except ValueError:
            pass
    return 12.0


def polygon_area(points: list[tuple[float, float]]) -> float:
    """Luas poligon (m^2) dengan rumus tali sepatu; titik dalam meter lokal."""
    total = 0.0
    for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
        total += x1 * y2 - x2 * y1
    return abs(total) / 2.0


def convert_overpass(data: dict, ref_lat: float, ref_lon: float) -> dict:
    """Ubah elemen Overpass bangunan menjadi footprint lokal dalam meter."""
    buildings = []
    for element in data.get("elements", []):
        if element.get("type") != "way" or "nodes" not in element:
            continue
        tags = element.get("tags", {})
        if "building" not in tags:
            continue
        geometry = element.get("geometry", [])
        if len(geometry) < 3:
            continue
        polygon = [latlon_to_meters(p["lat"], p["lon"], ref_lat, ref_lon) for p in geometry]
        buildings.append({
            "id": str(element.get("id")),
            "name": tags.get("name", f"Bangunan OSM {element.get('id')}"),
            "building": tags.get("building", "yes"),
            "height_m": building_height(tags),
            "levels": tags.get("building:levels"),
            "area_m2": round(polygon_area(polygon), 1),
            "footprint_m": [[x, y] for x, y in polygon],
            "source": "OpenStreetMap",
        })
    return {
        "metadata": {
            "reference": {"lat": ref_lat, "lon": ref_lon},
            "coordinate_system": "meter lokal; x timur, y selatan",
            "attribution": "© OpenStreetMap contributors (ODbL)",
        },
        "buildings": buildings,
    }


def fetch_overpass(ref_lat: float, ref_lon: float, radius_m: float) -> dict:
    """Unduh bangunan dalam bbox kira-kira radius_m dari titik acuan."""
    dlat = radius_m / 111_320
    dlon = radius_m / (111_320 * math.cos(math.radians(ref_lat)))
    south, north = ref_lat - dlat, ref_lat + dlat
    west, east = ref_lon - dlon, ref_lon + dlon
    query = f'[out:json][timeout:60];way["building"]({south},{west},{north},{east});out body geom;'
    request = Request(
        "https://overpass-api.de/api/interpreter",
        data=query.encode(),
        headers={"User-Agent": "matdis-case16-redhill-map/1.0", "Content-Type": "application/x-www-form-urlencoded"},
    )
    with urlopen(request, timeout=90) as response:
        return json.load(response)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="JSON mentah hasil ekspor Overpass")
    parser.add_argument("--output", type=Path, default=Path("docs/model/osm_redhill.json"))
    parser.add_argument("--fetch", action="store_true", help="Ambil data bangunan langsung dari Overpass")
    parser.add_argument("--radius", type=float, default=180.0, help="Setengah lebar bbox dalam meter")
    parser.add_argument("--ref-lat", type=float, default=DEFAULT_REF_LAT)
    parser.add_argument("--ref-lon", type=float, default=DEFAULT_REF_LON)
    args = parser.parse_args()
    if args.fetch:
        raw = fetch_overpass(args.ref_lat, args.ref_lon, args.radius)
    elif args.input:
        raw = json.loads(args.input.read_text(encoding="utf-8"))
    else:
        parser.error("Pilih --input FILE atau --fetch")
    result = convert_overpass(raw, args.ref_lat, args.ref_lon)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(result['buildings'])} bangunan disimpan ke {args.output}")


if __name__ == "__main__":
    main()