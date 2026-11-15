"""Runner pewarnaan dinamis: initial coloring, event, repair, dan trace."""

from __future__ import annotations

from copy import deepcopy
from time import perf_counter
from typing import Any, Iterable

from core.coloring_base import ColoringAlgorithm, is_valid


def _changed_nodes(before: dict[str, int], after: dict[str, int]) -> list[str]:
    return sorted(
        node for node in set(before) | set(after)
        if before.get(node) != after.get(node)
    )


def _repair_targets(adj: dict[str, set[str]], colors: dict[str, int],
                    added_edges: Iterable[tuple[str, str]]) -> list[str]:
    """Pilih endpoint yang dilepas pada konflik baru.

    Endpoint berderajat lebih kecil dilepas; jika seri, ID yang lebih besar.
    """
    targets: set[str] = set()
    for a, b in added_edges:
        if colors.get(a) != colors.get(b):
            continue
        da, db = len(adj.get(a, ())), len(adj.get(b, ()))
        loser = a if da < db else b if db < da else max(a, b)
        targets.add(loser)
    return sorted(targets)


def run_coloring(
    model: Any,
    algorithm: ColoringAlgorithm,
    policy: str = "local_repair",
    events: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Jalankan model untuk satu skenario dan kembalikan objek trace.

    ``events`` berisi definisi event dari YAML (bukan hanya ID referensinya).
    Untuk memudahkan pemanggilan, gunakan ``run_from_data`` jika data YAML
    mentah masih tersedia.
    """
    if policy not in {"local_repair", "full_recolor"}:
        raise ValueError("policy harus 'local_repair' atau 'full_recolor'")

    adj = model.initial_adj()
    order = sorted(model.zones)
    steps: list[dict[str, Any]] = []

    started = perf_counter()
    if hasattr(algorithm, "color_with_trace"):
        colors, vertex_trace = algorithm.color_with_trace(adj, order)
    else:
        colors, vertex_trace = algorithm.color(adj, order), []
    elapsed = (perf_counter() - started) * 1000
    if not is_valid(adj, colors):
        raise RuntimeError("Pewarnaan awal tidak valid")

    steps.append({
        "step": 0, "event": None, "edges_added": [],
        "colors": dict(colors), "n_colors": len(set(colors.values())),
        "recolored": [], "valid": True, "ms": elapsed, "order": order,
        "vertex_trace": vertex_trace,
    })

    for event in events or []:
        before = dict(colors)
        started = perf_counter()
        added = model.apply_event(adj, event)

        if policy == "full_recolor":
            if hasattr(algorithm, "color_with_trace"):
                colors, vertex_trace = algorithm.color_with_trace(adj, order)
            else:
                colors, vertex_trace = algorithm.color(adj, order), []
            processing_order = order
        else:
            targets = _repair_targets(adj, colors, added)
            if targets and hasattr(algorithm, "color_with_trace"):
                # Catat trace untuk subset yang dilepas, sambil mempertahankan warna lain.
                colors, vertex_trace = algorithm.recolor_with_trace(adj, colors, targets)
            else:
                if targets:
                    colors = algorithm.recolor(adj, colors, targets)
                vertex_trace = []
            processing_order = targets

        elapsed = (perf_counter() - started) * 1000
        valid = is_valid(adj, colors)
        if not valid:
            # Jika perbaikan lokal berantai menimbulkan konflik, fallback aman
            # ke pewarnaan ulang penuh agar trace tidak pernah mengklaim valid.
            if policy == "local_repair":
                started = perf_counter()
                if hasattr(algorithm, "color_with_trace"):
                    colors, vertex_trace = algorithm.color_with_trace(adj, order)
                else:
                    colors, vertex_trace = algorithm.color(adj, order), []
                elapsed += (perf_counter() - started) * 1000
                processing_order = order
                valid = is_valid(adj, colors)
        if not valid:
            raise RuntimeError(f"Pewarnaan tidak valid setelah event {event.get('id')}")

        steps.append({
            "step": int(event.get("step", len(steps))),
            "event": str(event.get("id", "event")),
            "edges_added": [list(edge) for edge in added],
            "colors": dict(colors),
            "n_colors": len(set(colors.values())),
            "recolored": _changed_nodes(before, colors),
            "valid": valid,
            "ms": elapsed,
            "order": list(processing_order),
            "vertex_trace": vertex_trace,
        })

    from tracer.exporter import build_summary
    trace = {
        "scenario": str(model.scenario_id),
        "algorithm": str(algorithm.name),
        "policy": policy,
        "steps": steps,
        "summary": build_summary(steps),
    }
    return trace


def run_from_data(
    data: dict[str, Any],
    scenario_id: str,
    algorithm: ColoringAlgorithm,
    policy: str = "local_repair",
) -> dict[str, Any]:
    """Bentuk ConflictModel dan resolve event dari dokumen YAML mentah."""
    from core.conflict_model import ConflictModel

    model = ConflictModel.from_dict(data, scenario_id)
    scenario = next(s for s in data.get("scenarios", []) if str(s.get("id")) == scenario_id)
    event_by_id = {str(e["id"]): e for e in data.get("events", [])}
    events = [deepcopy(event_by_id[str(eid)]) for eid in scenario.get("events", [])]
    if scenario.get("radius") is not None:
        for event in events:
            event["radius"] = float(scenario["radius"])
    events.sort(key=lambda item: int(item.get("step", 0)))
    return run_coloring(model, algorithm, policy, events)
