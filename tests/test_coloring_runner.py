"""Tes runner dinamis pada fixture mini (dihitung tangan), tanpa bergantung pada YAML kasus 16."""

from pathlib import Path

import pytest
import yaml

from algorithms.coloring.dsatur import DSATUR
from algorithms.coloring.greedy_coloring import GreedyColoring
from core.coloring_base import ColoringAlgorithm, is_valid
from core.coloring_runner import run_coloring, run_from_data
from core.conflict_model import ConflictModel
from tracer.exporter import validate_trace

MINI = Path("cases/fixtures/mini.yaml")
COMBOS = [(GreedyColoring, "local_repair"), (GreedyColoring, "full_recolor"),
          (DSATUR, "local_repair"), (DSATUR, "full_recolor")]


@pytest.fixture()
def mini():
    return yaml.safe_load(MINI.read_text(encoding="utf-8"))


class _PlainGreedy(ColoringAlgorithm):
    """Algoritma yang hanya memenuhi kontrak dasar (tanpa metode *_with_trace)."""

    name = "plain"

    def color(self, adj, order):
        return GreedyColoring().color(adj, order)

    def recolor(self, adj, colors, uncolored):
        return GreedyColoring().recolor(adj, colors, uncolored)


def test_initial_coloring_matches_hand_trace(mini):
    trace = run_from_data(mini, "S0", GreedyColoring(), "local_repair")
    assert trace["steps"][0]["colors"] == {"Z01": 1, "Z02": 1, "Z03": 1, "Z04": 2, "Z05": 1, "Z06": 2}


def test_s0_has_single_step_without_event(mini):
    trace = run_from_data(mini, "S0", GreedyColoring(), "local_repair")
    assert len(trace["steps"]) == 1
    assert trace["steps"][0]["event"] is None
    assert trace["steps"][0]["recolored"] == []


def test_s1_event_adds_triangle_of_close_zones(mini):
    trace = run_from_data(mini, "S1", GreedyColoring(), "local_repair")
    event_step = trace["steps"][1]
    assert event_step["event"] == "EV1"
    assert event_step["step"] == 3
    assert event_step["edges_added"] == [["Z01", "Z02"], ["Z01", "Z03"], ["Z02", "Z03"]]


def test_greedy_local_repair_hand_trace(mini):
    # Konflik baru: Z01-Z02, Z01-Z03, Z02-Z03 (semuanya berwarna 1). Derajat ketiganya 3,
    # seri, jadi simpul ber-ID lebih besar dilepas: Z02 dan Z03. Recolor menurut ID:
    # Z02 (tetangga Z06=2, Z01=1) -> 3; Z03 (tetangga Z04=2, Z01=1, Z02=3) -> 4.
    final = run_from_data(mini, "S1", GreedyColoring(), "local_repair")["steps"][-1]
    assert final["colors"] == {"Z01": 1, "Z02": 3, "Z03": 4, "Z04": 2, "Z05": 1, "Z06": 2}
    assert final["recolored"] == ["Z02", "Z03"]
    assert final["n_colors"] == 4


def test_greedy_full_recolor_hand_trace(mini):
    # Z01=1, Z02=2, Z03=3, Z04=2, Z05=1, Z06=1. Berubah dari warna awal: Z02, Z03, Z06.
    final = run_from_data(mini, "S1", GreedyColoring(), "full_recolor")["steps"][-1]
    assert final["colors"] == {"Z01": 1, "Z02": 2, "Z03": 3, "Z04": 2, "Z05": 1, "Z06": 1}
    assert final["recolored"] == ["Z02", "Z03", "Z06"]
    assert final["n_colors"] == 3


@pytest.mark.parametrize("algorithm_cls,policy", COMBOS)
def test_all_four_combinations_produce_valid_traces(mini, algorithm_cls, policy):
    for scenario in ("S0", "S1"):
        trace = run_from_data(mini, scenario, algorithm_cls(), policy)
        validate_trace(trace)
        assert all(step["valid"] for step in trace["steps"])
        assert trace["policy"] == policy
        assert trace["algorithm"] == algorithm_cls.name


@pytest.mark.parametrize("algorithm_cls", [GreedyColoring, DSATUR])
def test_local_repair_only_touches_released_nodes(mini, algorithm_cls):
    final = run_from_data(mini, "S1", algorithm_cls(), "local_repair")["steps"][-1]
    assert set(final["recolored"]) <= {"Z02", "Z03"}


def test_final_coloring_has_no_conflict_edge_with_same_color(mini):
    model = ConflictModel.from_dict(mini, "S1")
    adj = model.initial_adj()
    added = model.apply_event(adj, mini["events"][0])
    assert len(added) == 3
    for algorithm_cls, policy in COMBOS:
        final = run_from_data(mini, "S1", algorithm_cls(), policy)["steps"][-1]
        assert is_valid(adj, final["colors"])


def test_runner_works_with_algorithm_without_trace_methods(mini):
    trace = run_from_data(mini, "S1", _PlainGreedy(), "local_repair")
    validate_trace(trace)
    assert all(step["vertex_trace"] == [] for step in trace["steps"])
    assert trace["steps"][-1]["n_colors"] == 4

def test_invalid_policy_is_rejected(mini):
    with pytest.raises(ValueError, match="policy"):
        run_from_data(mini, "S1", GreedyColoring(), "random_policy")
    with pytest.raises(ValueError, match="policy"):
        run_coloring(ConflictModel.from_dict(mini, "S0"), GreedyColoring(), "random_policy")


def test_unknown_scenario_is_rejected(mini):
    with pytest.raises(ValueError, match="tidak ditemukan"):
        run_from_data(mini, "S9", GreedyColoring(), "local_repair")


def test_input_data_is_not_mutated(mini):
    before = yaml.safe_dump(mini)
    run_from_data(mini, "S1", GreedyColoring(), "local_repair")
    assert yaml.safe_dump(mini) == before