"""Tes integrasi penuh: fixture/skenario -> loader -> model -> runner -> tracer."""
from pathlib import Path
import pytest
import yaml

from algorithms.registry import get_algorithm
from cases.scenario_loader import load_scenario
from core.coloring_runner import run_from_data
from tracer.exporter import export_trace, validate_trace

ROOT = Path(__file__).resolve().parent.parent
ALGORITHMS = ("greedy", "dsatur")
BENCHMARK_FILES = sorted((ROOT / "cases" / "benchmarks").glob("*.yaml"))
SCENARIO_FILES = [
    ROOT / "cases" / "fixtures" / "mini.yaml",
    ROOT / "cases" / "scenarios" / "case_16_tawon_vespa.yaml",
]


@pytest.mark.parametrize("yaml_path", SCENARIO_FILES, ids=lambda p: p.name)
def test_full_pipeline_scenarios(yaml_path: Path, tmp_path: Path) -> None:
    loaded = load_scenario(yaml_path)
    assert len(loaded.zones) >= 6
    assert loaded.goal_node is not None

    raw = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))
    for sc in raw["scenarios"]:
        sc_id = str(sc["id"])
        for algo_name in ALGORITHMS:
            for policy in ("local_repair", "full_recolor"):
                trace = run_from_data(raw, sc_id, get_algorithm(algo_name), policy)
                validate_trace(trace)
                assert trace["summary"]["all_valid"] is True
                for step in trace["steps"]:
                    assert step["valid"] is True
                    assert step["n_colors"] >= 1
                out_file = export_trace(trace, tmp_path)
                assert out_file.exists()


@pytest.mark.parametrize("bench_path", BENCHMARK_FILES, ids=lambda p: p.name)
def test_benchmark_graphs_valid_both_algorithms(bench_path: Path) -> None:
    raw = yaml.safe_load(bench_path.read_text(encoding="utf-8"))
    for sc in raw["scenarios"]:
        sc_id = str(sc["id"])
        for algo_name in ALGORITHMS:
            for policy in ("local_repair", "full_recolor"):
                trace = run_from_data(raw, sc_id, get_algorithm(algo_name), policy)
                validate_trace(trace)
                assert trace["summary"]["all_valid"] is True


def test_ujian_menjebak_dsatur_beats_greedy() -> None:
    trap_path = ROOT / "cases" / "benchmarks" / "ujian_menjebak.yaml"
    raw = yaml.safe_load(trap_path.read_text(encoding="utf-8"))
    greedy_trace = run_from_data(raw, "S0", get_algorithm("greedy"), "local_repair")
    dsatur_trace = run_from_data(raw, "S0", get_algorithm("dsatur"), "local_repair")
    assert greedy_trace["summary"]["max_colors"] == 3
    assert dsatur_trace["summary"]["max_colors"] == 2
