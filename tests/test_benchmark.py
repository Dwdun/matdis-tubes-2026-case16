"""Pengujian untuk skrip benchmark Greedy dan DSATUR."""

import shutil
from pathlib import Path

from scripts.benchmark import (
    collect_results,
    discover_datasets,
    render_markdown,
    run_benchmark,
    scenario_radius,
)

ROOT = Path(__file__).resolve().parents[1]
SCENARIO_FILE = (
    ROOT / "cases" / "scenarios" / "case_16_tawon_vespa.yaml"
)
BENCHMARK_DIR = ROOT / "cases" / "benchmarks"


def get_main_dataset():
    """Mengambil graf kasus utama saja."""
    datasets = discover_datasets(
        SCENARIO_FILE,
        BENCHMARK_DIR,
    )
    return [
        dataset
        for dataset in datasets
        if dataset[1].resolve() == SCENARIO_FILE.resolve()
    ]


def test_discover_datasets_includes_benchmark_yaml(tmp_path):
    """Graf utama dan YAML tambahan berhasil ditemukan."""
    main_file = tmp_path / "main.yaml"
    shutil.copyfile(SCENARIO_FILE, main_file)

    benchmark_dir = tmp_path / "benchmarks"
    benchmark_dir.mkdir()

    benchmark_file = benchmark_dir / "graf_uji.yaml"
    shutil.copyfile(SCENARIO_FILE, benchmark_file)

    datasets = discover_datasets(main_file, benchmark_dir)

    assert len(datasets) == 2
    assert datasets[0][1] == main_file
    assert datasets[1][1] == benchmark_file


def test_case16_benchmark_all_algorithms():
    """Greedy dan DSATUR berjalan valid pada ketiga skenario."""
    datasets = get_main_dataset()

    assert len(datasets) == 1

    results = collect_results(
        datasets,
        repeat=1,
        policies=("local_repair",),
    )

    assert len(results) == 6
    assert {row["scenario"] for row in results} == {
        "S0", "S1", "S2"
    }
    assert {row["algorithm"] for row in results} == {
        "greedy", "dsatur"
    }

    for row in results:
        assert row["valid"] is True
        assert row["n_colors"] >= 1
        assert row["elapsed_ms"] >= 0


def test_scenario_radius_matches_project_configuration():
    """Radius S0, S1, dan S2 mengikuti konfigurasi YAML."""
    datasets = get_main_dataset()
    assert len(datasets) == 1

    _name, _path, data = datasets[0]

    assert scenario_radius(data, "S0") is None
    assert scenario_radius(data, "S1") == 42.0
    assert scenario_radius(data, "S2") == 46.0


def test_render_markdown_contains_benchmark_metrics():
    """Laporan memuat kolom perbandingan yang diperlukan."""
    datasets = get_main_dataset()

    results = collect_results(
        datasets,
        repeat=1,
        policies=("local_repair",),
    )

    report = render_markdown(results, repeat=1)

    assert "# Benchmark Greedy vs DSATUR" in report
    assert "Waktu (ms)" in report
    assert "Node berubah" in report
    assert "Tunggu zona bahaya" in report
    assert "Pembanding nomor warna" in report
    assert "S1" in report
    assert "S2" in report


def test_run_benchmark_writes_output_file(tmp_path):
    """Benchmark menghasilkan file laporan Markdown."""
    output = tmp_path / "output" / "benchmark.md"

    results = run_benchmark(
        scenario_file=SCENARIO_FILE,
        benchmarks_dir=tmp_path / "empty_benchmarks",
        output_file=output,
        repeat=1,
        policies=("local_repair",),
    )

    assert len(results) == 6
    assert output.is_file()

    content = output.read_text(encoding="utf-8")
    assert "# Benchmark Greedy vs DSATUR" in content
    assert "local_repair" in content
