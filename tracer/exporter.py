"""Validasi, ringkasan, dan ekspor trace simulasi ke JSON."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

_REQUIRED_STEP_FIELDS = {
    "step",
    "event",
    "edges_added",
    "colors",
    "n_colors",
    "recolored",
    "valid",
    "ms",
    "order",
}
_REQUIRED_SUMMARY_FIELDS = {"max_colors", "total_recolored", "all_valid"}
_SAFE_NAME = re.compile(r"^[A-Za-z0-9_-]+$")


def validate_trace(trace: dict[str, Any]) -> None:
    """Validasi struktur penting trace; lempar ``ValueError`` bila tidak sah."""

    if not isinstance(trace, dict):
        raise ValueError("Trace harus berupa object JSON")
    for field in ("scenario", "algorithm", "policy", "steps", "summary"):
        if field not in trace:
            raise ValueError(f"Field trace wajib tidak ditemukan: {field}")

    for field in ("scenario", "algorithm", "policy"):
        value = trace[field]
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"Field '{field}' harus berupa teks yang tidak kosong")

    steps = trace["steps"]
    if not isinstance(steps, list) or not steps:
        raise ValueError("Field 'steps' harus berupa list yang tidak kosong")

    for index, item in enumerate(steps):
        if not isinstance(item, dict):
            raise ValueError(f"steps[{index}] harus berupa object")
        missing = _REQUIRED_STEP_FIELDS - set(item)
        if missing:
            raise ValueError(
                f"steps[{index}] kehilangan field: {', '.join(sorted(missing))}"
            )
        if not isinstance(item["step"], int) or item["step"] < 0:
            raise ValueError(f"steps[{index}].step harus integer nonnegatif")
        if item["event"] is not None and not isinstance(item["event"], str):
            raise ValueError(f"steps[{index}].event harus teks atau null")
        if not isinstance(item["edges_added"], list):
            raise ValueError(f"steps[{index}].edges_added harus berupa list")
        for edge in item["edges_added"]:
            if not isinstance(edge, (list, tuple)) or len(edge) != 2:
                raise ValueError(f"steps[{index}] memiliki pasangan sisi yang tidak sah")
        if not isinstance(item["colors"], dict):
            raise ValueError(f"steps[{index}].colors harus berupa object")
        if not all(isinstance(color, int) and color > 0 for color in item["colors"].values()):
            raise ValueError(f"steps[{index}].colors harus berisi warna integer positif")
        if item["n_colors"] != len(set(item["colors"].values())):
            raise ValueError(f"steps[{index}].n_colors tidak cocok dengan colors")
        if not isinstance(item["recolored"], list):
            raise ValueError(f"steps[{index}].recolored harus berupa list")
        if not isinstance(item["valid"], bool):
            raise ValueError(f"steps[{index}].valid harus boolean")
        if not isinstance(item["ms"], (int, float)) or item["ms"] < 0:
            raise ValueError(f"steps[{index}].ms harus angka nonnegatif")
        if not isinstance(item["order"], list):
            raise ValueError(f"steps[{index}].order harus berupa list")

    summary = trace["summary"]
    if not isinstance(summary, dict):
        raise ValueError("Field 'summary' harus berupa object")
    missing_summary = _REQUIRED_SUMMARY_FIELDS - set(summary)
    if missing_summary:
        raise ValueError(
            "summary kehilangan field: " + ", ".join(sorted(missing_summary))
        )
    if not isinstance(summary["max_colors"], int) or summary["max_colors"] < 0:
        raise ValueError("summary.max_colors harus integer nonnegatif")
    if not isinstance(summary["total_recolored"], int) or summary["total_recolored"] < 0:
        raise ValueError("summary.total_recolored harus integer nonnegatif")
    if not isinstance(summary["all_valid"], bool):
        raise ValueError("summary.all_valid harus boolean")


def build_summary(
    steps: list[dict[str, Any]],
    extra_metrics: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Buat ringkasan agregat untuk daftar step trace."""

    if not steps:
        raise ValueError("Tidak dapat membuat summary dari steps kosong")
    summary: dict[str, Any] = {
        "max_colors": max(int(step["n_colors"]) for step in steps),
        "total_recolored": sum(len(step["recolored"]) for step in steps),
        "all_valid": all(bool(step["valid"]) for step in steps),
    }
    if extra_metrics:
        summary.update(extra_metrics)
    return summary


def export_trace(trace: dict[str, Any], output_dir: str | Path = "output") -> Path:
    """Tulis satu trace ke ``<scenario>__<algorithm>__<policy>.json``."""

    validate_trace(trace)
    parts = [trace["scenario"], trace["algorithm"], trace["policy"]]
    if not all(_SAFE_NAME.fullmatch(part) for part in parts):
        raise ValueError("Nama scenario, algorithm, dan policy hanya boleh berisi huruf, angka, '_' atau '-'")

    destination_dir = Path(output_dir)
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination = destination_dir / ("__".join(parts) + ".json")
    with destination.open("w", encoding="utf-8", newline="\n") as stream:
        json.dump(trace, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return destination
