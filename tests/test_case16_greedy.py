"""Tes Greedy dan runner pada data nyata kasus 16 (Redhill Market, YAML hasil parser)."""

import json
from pathlib import Path

import pytest
import yaml

from algorithms.coloring.greedy_coloring import GreedyColoring
from core.conflict_model import ConflictModel
from core.coloring_runner import run_from_data
from tracer.exporter import export_trace, validate_trace

DATA_PATH = Path("cases/scenarios/case_16_tawon_vespa.yaml")
SCENARIOS = ("S0", "S1", "S2")
POLICIES = ("local_repair", "full_recolor")


@pytest.fixture(scope="module")
def data():
    return yaml.safe_load(DATA_PATH.read_text(encoding="utf-8"))


def test_case16_has_24_zones_and_21_initial_edges(data):
    model = ConflictModel.from_dict(data, "S0")
    adj = model.initial_adj()
    assert len(model.zones) == 24
    assert sum(len(v) for v in adj.values()) // 2 == 21


def test_scenario_radii(data):
    radii = {s["id"]: s.get("radius") for s in data["scenarios"]}
    assert radii == {"S0": None, "S1": 42.0, "S2": 46.0}


@pytest.mark.parametrize("scenario", SCENARIOS)
@pytest.mark.parametrize("policy", POLICIES)
def test_runner_traces_are_valid(data, scenario, policy):
    trace = run_from_data(data, scenario, GreedyColoring(), policy)
    validate_trace(trace)
    assert all(step["valid"] for step in trace["steps"])
    assert len(trace["steps"]) == (1 if scenario == "S0" else 2)


@pytest.mark.parametrize(
    "scenario,edges_added,final_colors",
    [("S0", None, 3), ("S1", 13, 6), ("S2", 23, 8)],
)
def test_greedy_color_counts_match_report(data, scenario, edges_added, final_colors):
    # Angka sama dengan Bab 4: S1 (R = 42) membentuk klik 6 zona, S2 (R = 46) klik 8 zona.
    for policy in POLICIES:
        trace = run_from_data(data, scenario, GreedyColoring(), policy)
        assert trace["steps"][-1]["n_colors"] == final_colors
        if edges_added is not None:
            assert len(trace["steps"][-1]["edges_added"]) == edges_added


def test_local_repair_recolors_fewer_nodes_than_full_recolor(data):
    for scenario in ("S1", "S2"):
        local = run_from_data(data, scenario, GreedyColoring(), "local_repair")["steps"][-1]
        full = run_from_data(data, scenario, GreedyColoring(), "full_recolor")["steps"][-1]
        assert len(local["recolored"]) < len(full["recolored"])


def test_vertex_trace_present_and_follows_id_order(data):
    first = run_from_data(data, "S0", GreedyColoring(), "local_repair")["steps"][0]["vertex_trace"]
    names = [item["node"] for item in first]
    assert names == sorted(names)
    assert len(names) == 24
    assert all(item["chosen_color"] not in item["forbidden_colors"] for item in first)


def test_runner_exports_trace_file(data, tmp_path):
    trace = run_from_data(data, "S1", GreedyColoring(), "local_repair")
    path = export_trace(trace, tmp_path)
    assert json.loads(path.read_text(encoding="utf-8"))["summary"]["all_valid"] is True