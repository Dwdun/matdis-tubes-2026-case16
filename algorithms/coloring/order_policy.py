"""Kebijakan pengurutan sesi berdasarkan jarak ke hazard terdekat."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping
from statistics import mean
from typing import Any


def order_sessions(colors: Mapping[str, int], model: Any) -> list[int]:
    """Urutkan nomor warna menurut jarak terdekat, rata-rata, lalu nomor warna.

    Warna adalah label sesi, bukan urutan pelaksanaan. Karena itu fungsi ini
    mengembalikan daftar nomor warna dalam urutan sesi dijalankan.
    """

    grouped: dict[int, list[str]] = defaultdict(list)
    for zone in model.zones:
        if zone in colors:
            grouped[colors[zone]].append(zone)

    keys: list[tuple[float, float, int]] = []
    for color, zones in grouped.items():
        distances = [model.distance_to_hazard(zone) for zone in zones]
        keys.append((min(distances), mean(distances), color))

    return [color for _nearest, _average, color in sorted(keys)]


def order_by_color_number(colors: Mapping[str, int]) -> list[int]:
    """Urutan pembanding sederhana: nomor warna menaik."""

    return sorted(set(colors.values()))


def waiting_metrics(
    colors: Mapping[str, int],
    model: Any,
    radius: float | None = None,
) -> dict[str, float | int | None]:
    """Hitung metrik tunggu terdekat dan zona yang berada dalam radius bahaya.

    ``radius=None`` berarti tidak ada radius event yang sedang dievaluasi;
    dua metrik zona bahaya dikembalikan sebagai ``None``.
    """

    zones = [zone for zone in model.zones if zone in colors]
    if not zones:
        raise ValueError("Pewarnaan tidak memuat zona yang dapat diurutkan")

    distance_by_zone = {zone: model.distance_to_hazard(zone) for zone in zones}
    closest_zone = min(zones, key=lambda zone: (distance_by_zone[zone], zone))

    ordered_colors = order_sessions(colors, model)
    rank = {color: index for index, color in enumerate(ordered_colors, start=1)}
    nearest_wait = rank[colors[closest_zone]]

    if radius is None:
        danger_wait: float | None = None
        color_number_wait: float | None = None
    else:
        if radius < 0:
            raise ValueError("Radius tidak boleh negatif")
        danger_zones = [zone for zone in zones if distance_by_zone[zone] <= radius]
        if danger_zones:
            danger_wait = mean(rank[colors[zone]] for zone in danger_zones)
            color_number_wait = mean(colors[zone] for zone in danger_zones)
        else:
            danger_wait = None
            color_number_wait = None

    return {
        "tunggu_terdekat": nearest_wait,
        "tunggu_zona_bahaya": danger_wait,
        "tunggu_zona_bahaya_nomor_warna": color_number_wait,
    }
