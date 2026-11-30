"""Benchmark perbandingan Greedy dan DSATUR."""

from __future__ import annotations

import argparse
import statistics
from pathlib import Path
from typing import Any, Iterable

import yaml

from algorithms.coloring.dsatur import DSATUR
from algorithms.coloring.greedy_coloring import GreedyColoring
from algorithms.coloring.order_policy import waiting_metrics
from core.coloring_runner import run_from_data
from core.conflict_model import ConflictModel
from tracer.exporter import validate_trace


# Lokasi proyek dan berkas
PROJECT_ROOT = Path(__file__).resolve().parents[1]

DEFAULT_SCENARIO = (
    PROJECT_ROOT
    / "cases"
    / "scenarios"
    / "case_16_tawon_vespa.yaml"
)
DEFAULT_BENCHMARK_DIR = PROJECT_ROOT / "cases" / "benchmarks"
DEFAULT_OUTPUT = PROJECT_ROOT / "output" / "benchmark.md"

ALGORITHMS = {
    "greedy": GreedyColoring,
    "dsatur": DSATUR,
}

POLICIES = ("local_repair", "full_recolor")


def load_yaml(path: Path) -> dict[str, Any]:
    """Membaca dan memvalidasi struktur dasar berkas YAML."""
    try:
        with path.open("r", encoding="utf-8") as file:
            data = yaml.safe_load(file)
    except OSError as exc:
        raise ValueError(f"Gagal membaca {path}: {exc}") from exc
    except yaml.YAMLError as exc:
        raise ValueError(f"Format YAML tidak valid: {path}") from exc

    if not isinstance(data, dict):
        raise ValueError(f"Isi {path} harus berupa mapping YAML")

    if not isinstance(data.get("scenarios"), list):
        raise ValueError(f"{path} tidak memiliki daftar scenarios")

    return data


def _dataset_name(data: dict[str, Any], path: Path) -> str:
    """Mengambil nama graf dari metadata atau nama file."""
    meta = data.get("meta") or {}
    return str(meta.get("title") or path.stem)


def discover_datasets(
    scenario_file: Path = DEFAULT_SCENARIO,
    benchmarks_dir: Path = DEFAULT_BENCHMARK_DIR,
) -> list[tuple[str, Path, dict[str, Any]]]:
    """Menemukan graf kasus utama dan graf benchmark tambahan."""
    if not scenario_file.is_file():
        raise FileNotFoundError(
            f"File skenario utama tidak ditemukan: {scenario_file}"
        )

    paths = [scenario_file]

    if benchmarks_dir.is_dir():
        extra_paths = sorted(
            list(benchmarks_dir.glob("*.yaml"))
            + list(benchmarks_dir.glob("*.yml"))
        )
        paths.extend(extra_paths)

    datasets = []
    seen: set[Path] = set()

    for path in paths:
        resolved = path.resolve()

        if resolved in seen:
            continue

        seen.add(resolved)
        data = load_yaml(path)

        if not data["scenarios"]:
            raise ValueError(f"Tidak ada skenario pada {path}")

        datasets.append((_dataset_name(data, path), path, data))

    return datasets


def scenario_radius(
    data: dict[str, Any],
    scenario_id: str,
) -> float | None:
    """Mendapatkan radius efektif dari suatu skenario."""
    scenario = next(
        (
            item
            for item in data["scenarios"]
            if str(item.get("id")) == scenario_id
        ),
        None,
    )

    if scenario is None:
        raise ValueError(f"Skenario {scenario_id} tidak ditemukan")

    if scenario.get("radius") is not None:
        return float(scenario["radius"])

    event_ids = {str(value) for value in scenario.get("events", [])}
    event_by_id = {
        str(event["id"]): event
        for event in data.get("events", [])
    }

    radii = [
        float(event_by_id[event_id]["radius"])
        for event_id in event_ids
        if event_id in event_by_id
        and event_by_id[event_id].get("radius") is not None
    ]

    return radii[-1] if radii else None


def benchmark_one(
    dataset_name: str,
    data: dict[str, Any],
    scenario_id: str,
    algorithm_name: str,
    policy: str,
    repeat: int = 5,
) -> dict[str, Any]:
    """Mengukur satu kombinasi algoritma, skenario, dan kebijakan."""
    if repeat < 1:
        raise ValueError("repeat minimal 1")

    if algorithm_name not in ALGORITHMS:
        raise ValueError(f"Algoritma tidak dikenal: {algorithm_name}")

    if policy not in POLICIES:
        raise ValueError(f"Kebijakan tidak dikenal: {policy}")

    algorithm_class = ALGORITHMS[algorithm_name]
    model = ConflictModel.from_dict(data, scenario_id)
    radius = scenario_radius(data, scenario_id)

    # Pemanasan agar pengukuran tidak hanya berdasarkan eksekusi pertama.
    warmup = run_from_data(
        data, scenario_id, algorithm_class(), policy
    )
    validate_trace(warmup)

    elapsed_samples: list[float] = []
    final_trace: dict[str, Any] = {}

    for _ in range(repeat):
        trace = run_from_data(
            data, scenario_id, algorithm_class(), policy
        )
        validate_trace(trace)

        if not trace["summary"]["all_valid"]:
            raise RuntimeError(
                f"Pewarnaan tidak valid: {dataset_name}, "
                f"{scenario_id}, {algorithm_name}, {policy}"
            )

        if not all(step["valid"] for step in trace["steps"]):
            raise RuntimeError("Ditemukan step dengan pewarnaan tidak valid")

        # Durasi seluruh step yang dicatat oleh runner.
        elapsed = sum(float(step["ms"]) for step in trace["steps"])
        elapsed_samples.append(elapsed)
        final_trace = trace

    final_step = final_trace["steps"][-1]
    final_colors = final_step["colors"]

    wait = waiting_metrics(
        final_colors,
        model,
        radius,
    )

    return {
        "dataset": dataset_name,
        "scenario": scenario_id,
        "algorithm": algorithm_name,
        "policy": policy,
        "n_colors": final_step["n_colors"],
        "recolored": final_trace["summary"]["total_recolored"],
        "elapsed_ms": statistics.median(elapsed_samples),
        "tunggu_terdekat": wait["tunggu_terdekat"],
        "tunggu_zona_bahaya": wait["tunggu_zona_bahaya"],
        "tunggu_zona_bahaya_nomor_warna":
            wait["tunggu_zona_bahaya_nomor_warna"],
        "radius": radius,
        "valid": True,
    }


def collect_results(
    datasets: Iterable[tuple[str, Path, dict[str, Any]]],
    repeat: int = 5,
    policies: Iterable[str] = POLICIES,
) -> list[dict[str, Any]]:
    """Menjalankan benchmark seluruh graf dan skenario."""
    if repeat < 1:
        raise ValueError("repeat minimal 1")

    results = []

    for dataset_name, _path, data in datasets:
        scenarios = sorted(
            data["scenarios"],
            key=lambda item: str(item.get("id", "")),
        )

        for scenario in scenarios:
            scenario_id = str(scenario["id"])

            for algorithm_name in ALGORITHMS:
                for policy in policies:
                    results.append(
                        benchmark_one(
                            dataset_name=dataset_name,
                            data=data,
                            scenario_id=scenario_id,
                            algorithm_name=algorithm_name,
                            policy=policy,
                            repeat=repeat,
                        )
                    )

    return results


def _format_number(value: Any, digits: int = 2) -> str:
    if value is None:
        return "—"

    if isinstance(value, float):
        return f"{value:.{digits}f}"

    return str(value)


def render_markdown(
    results: list[dict[str, Any]],
    repeat: int,
) -> str:
    """Membentuk tabel hasil benchmark dalam Markdown."""
    lines = [
        "# Benchmark Greedy vs DSATUR",
        "",
        f"Jumlah pengulangan pengukuran: {repeat}.",
        "Setiap kombinasi mendapatkan satu pemanasan sebelum pengukuran.",
        "Waktu merupakan median jumlah durasi step yang dicatat runner.",
        "",
        "| Graf | Skenario | Algoritma | Kebijakan | Warna "
        "| Node berubah | Waktu (ms) | Tunggu terdekat "
        "| Tunggu zona bahaya | Pembanding nomor warna | Valid |",
        "|---|---|---|---|---:|---:|---:|---:|---:|---:|---|",
    ]

    for row in results:
        lines.append(
            "| {dataset} | {scenario} | {algorithm} | {policy} "
            "| {colors} | {recolored} | {elapsed} | {nearest} "
            "| {danger} | {baseline} | {valid} |".format(
                dataset=row["dataset"],
                scenario=row["scenario"],
                algorithm=row["algorithm"],
                policy=row["policy"],
                colors=row["n_colors"],
                recolored=row["recolored"],
                elapsed=_format_number(row["elapsed_ms"]),
                nearest=_format_number(row["tunggu_terdekat"]),
                danger=_format_number(row["tunggu_zona_bahaya"]),
                baseline=_format_number(
                    row["tunggu_zona_bahaya_nomor_warna"]
                ),
                valid="Ya" if row["valid"] else "Tidak",
            )
        )

    lines.extend([
        "",
        "## Keterangan",
        "",
        "- Warna: jumlah warna pada step terakhir.",
        "- Node berubah: total simpul yang berubah warna selama simulasi.",
        "- Waktu: median jumlah durasi step runner dalam milidetik.",
        "- Tunggu terdekat: nomor urut sesi zona terdekat dengan hazard.",
        "- Tunggu zona bahaya: rata-rata urutan sesi zona dalam radius.",
        "- Pembanding nomor warna: rata-rata nomor warna zona dalam radius.",
        "- Tanda `—` menunjukkan metrik radius tidak berlaku.",
        "- Waktu merupakan pengukuran lokal dan dapat berbeda antar komputer.",
        "",
    ])

    return "\n".join(lines)


def print_table(results: list[dict[str, Any]]) -> None:
    """Menampilkan ringkasan hasil benchmark di terminal."""
    headers = [
        "Graf", "Skenario", "Algoritma", "Kebijakan",
        "Warna", "Node berubah", "Waktu (ms)",
        "Tunggu dekat", "Tunggu bahaya", "Valid",
    ]

    rows = [
        [
            str(row["dataset"]),
            str(row["scenario"]),
            str(row["algorithm"]),
            str(row["policy"]),
            str(row["n_colors"]),
            str(row["recolored"]),
            _format_number(row["elapsed_ms"]),
            _format_number(row["tunggu_terdekat"]),
            _format_number(row["tunggu_zona_bahaya"]),
            "Ya" if row["valid"] else "Tidak",
        ]
        for row in results
    ]

    widths = [
        max(len(headers[i]), *(len(row[i]) for row in rows))
        for i in range(len(headers))
    ]

    print(" | ".join(
        headers[i].ljust(widths[i])
        for i in range(len(headers))
    ))
    print("-+-".join("-" * width for width in widths))

    for row in rows:
        print(" | ".join(
            row[i].ljust(widths[i])
            for i in range(len(headers))
        ))


def run_benchmark(
    scenario_file: Path = DEFAULT_SCENARIO,
    benchmarks_dir: Path = DEFAULT_BENCHMARK_DIR,
    output_file: Path = DEFAULT_OUTPUT,
    repeat: int = 5,
    policies: Iterable[str] = POLICIES,
) -> list[dict[str, Any]]:
    """Menjalankan benchmark dan menyimpan laporan Markdown."""
    datasets = discover_datasets(scenario_file, benchmarks_dir)
    results = collect_results(
        datasets,
        repeat=repeat,
        policies=policies,
    )

    print_table(results)

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text(
        render_markdown(results, repeat),
        encoding="utf-8",
    )

    print(f"\nLaporan benchmark tersimpan di: {output_file}")

    benchmark_paths = [
        path for _name, path, _data in datasets
        if path.parent.resolve() == benchmarks_dir.resolve()
    ]

    if not benchmark_paths:
        print(
            "Catatan: belum ada YAML graf uji di cases/benchmarks. "
            "Hasil saat ini hanya mencakup graf kasus utama."
        )

    return results


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Benchmark algoritma Greedy dan DSATUR."
    )

    parser.add_argument(
        "--scenario-file",
        type=Path,
        default=DEFAULT_SCENARIO,
    )
    parser.add_argument(
        "--benchmarks-dir",
        type=Path,
        default=DEFAULT_BENCHMARK_DIR,
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
    )
    parser.add_argument(
        "--repeat",
        type=int,
        default=5,
        help="Jumlah pengulangan pengukuran (default: 5).",
    )
    parser.add_argument(
        "--policy",
        choices=POLICIES,
        action="append",
        help="Kebijakan yang diuji; dapat digunakan lebih dari sekali.",
    )

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.repeat < 1:
        parser.error("--repeat harus minimal 1")

    try:
        run_benchmark(
            scenario_file=args.scenario_file,
            benchmarks_dir=args.benchmarks_dir,
            output_file=args.output,
            repeat=args.repeat,
            policies=args.policy or POLICIES,
        )
    except (FileNotFoundError, ValueError, RuntimeError) as exc:
        parser.exit(2, f"Benchmark gagal: {exc}\n")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
