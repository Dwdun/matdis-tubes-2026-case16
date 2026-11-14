"""Tes validasi dan ekspor trace JSON."""

import json

import pytest

from tracer.exporter import build_summary, export_trace, validate_trace


def _sample_trace():
    steps = [
        {
            "step": 0,
            "event": None,
            "edges_added": [],
            "colors": {"Z01": 1, "Z02": 2},
            "n_colors": 2,
            "recolored": [],
            "valid": True,
            "ms": 0.1,
            "order": [1, 2],
        }
    ]
    return {
        "scenario": "S0",
        "algorithm": "dsatur",
        "policy": "local_repair",
        "steps": steps,
        "summary": build_summary(steps),
    }


def test_build_summary_counts_colors_recolored_and_validity():
    steps = [
        {"n_colors": 2, "recolored": [], "valid": True},
        {"n_colors": 3, "recolored": ["Z02", "Z03"], "valid": True},
    ]
    assert build_summary(steps, {"tunggu_terdekat": 1}) == {
        "max_colors": 3,
        "total_recolored": 2,
        "all_valid": True,
        "tunggu_terdekat": 1,
    }


def test_validate_trace_accepts_contract_shape():
    validate_trace(_sample_trace())


def test_validate_trace_rejects_wrong_color_count():
    trace = _sample_trace()
    trace["steps"][0]["n_colors"] = 3
    with pytest.raises(ValueError, match="n_colors"):
        validate_trace(trace)


def test_export_trace_writes_expected_filename_and_json(tmp_path):
    trace = _sample_trace()
    path = export_trace(trace, tmp_path)

    assert path.name == "S0__dsatur__local_repair.json"
    assert json.loads(path.read_text(encoding="utf-8")) == trace


def test_handwritten_fixture_trace_matches_exporter_schema():
    from pathlib import Path

    fixture = json.loads(
        Path("cases/fixtures/contoh_trace.json").read_text(encoding="utf-8")
    )
    validate_trace(fixture)
