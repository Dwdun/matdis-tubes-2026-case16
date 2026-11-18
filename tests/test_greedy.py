"""Tes Greedy: urutan ID menaik, recolor lokal, dan kasus Redhill (R = 42 m)."""

import pytest
import yaml

from algorithms.coloring.dsatur import DSATUR
from algorithms.coloring.greedy_coloring import GreedyColoring
from algorithms.registry import get_algorithm
from core.coloring_base import is_valid

# Sisi S0 (Aturan 1) dan sisi tambahan S1 (R = 42 m) dari daftar_node_v2.md.
S0_EDGES = [
    ("Z02", "Z03"), ("Z02", "Z04"), ("Z03", "Z05"), ("Z04", "Z05"), ("Z04", "Z06"),
    ("Z07", "Z08"), ("Z07", "Z23"), ("Z07", "Z25"), ("Z08", "Z09"), ("Z08", "Z22"),
    ("Z09", "Z10"), ("Z10", "Z13"), ("Z13", "Z14"), ("Z14", "Z15"), ("Z14", "Z18"),
    ("Z15", "Z16"), ("Z15", "Z18"), ("Z19", "Z21"), ("Z20", "Z24"), ("Z21", "Z23"),
    ("Z23", "Z24"),
]
S1_EXTRA = [
    ("Z01", "Z02"), ("Z01", "Z06"), ("Z01", "Z07"), ("Z01", "Z08"), ("Z01", "Z25"),
    ("Z02", "Z06"), ("Z02", "Z07"), ("Z02", "Z08"), ("Z02", "Z25"), ("Z06", "Z07"),
    ("Z06", "Z08"), ("Z06", "Z25"), ("Z08", "Z25"),
]
REDHILL_ZONES = [f"Z{i:02d}" for i in range(1, 26) if i != 17]


def _adj(zones, edges):
    adj = {zone: set() for zone in zones}
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
    return adj


def _mini_adj():
    with open("cases/fixtures/mini.yaml", encoding="utf-8") as stream:
        data = yaml.safe_load(stream)
    zones = [node["id"] for node in data["nodes"] if node["kind"] == "zone"]
    return _adj(zones, [(e["a"], e["b"]) for e in data["conflict"]])


def test_greedy_matches_hand_trace_on_mini_fixture():
    # Tracing tangan, urutan ID: Z01=1, Z02=1, Z03=1, Z04=2 (tetangga Z01 dan
    # Z03 berwarna 1), Z05=1, Z06=2 (tetangga Z02 berwarna 1).
    adj = _mini_adj()
    colors = GreedyColoring().color(adj, list(adj))
    assert colors == {"Z01": 1, "Z02": 1, "Z03": 1, "Z04": 2, "Z05": 1, "Z06": 2}
    assert is_valid(adj, colors)


def test_greedy_ignores_input_order():
    adj = _mini_adj()
    algorithm = GreedyColoring()
    assert algorithm.color(adj, list(adj)) == algorithm.color(adj, list(reversed(list(adj))))


def test_greedy_follows_id_order_not_graph_structure():
    # Graf bipartit (cukup 2 warna), tetapi urutan V1..V4 memaksa Greedy
    # memakai 3 warna. DSATUR memakai 2 warna pada graf yang sama.
    adj = _adj(["V1", "V2", "V3", "V4"], [("V1", "V4"), ("V3", "V2"), ("V3", "V4")])
    greedy = GreedyColoring().color(adj, list(adj))
    assert greedy == {"V1": 1, "V2": 1, "V3": 2, "V4": 3}
    assert is_valid(adj, greedy)
    dsatur = DSATUR().color(adj, list(adj))
    assert max(dsatur.values()) == 2


def test_greedy_includes_isolated_and_order_only_nodes():
    colors = GreedyColoring().color({"A": {"B"}, "B": {"A"}, "C": set()}, ["A", "B", "C", "D"])
    assert colors == {"A": 1, "B": 2, "C": 1, "D": 1}


def test_greedy_s0_redhill_uses_three_colors():
    adj = _adj(REDHILL_ZONES, S0_EDGES)
    colors = GreedyColoring().color(adj, REDHILL_ZONES)
    assert is_valid(adj, colors)
    assert max(colors.values()) == 3
    # Z14-Z15-Z18 membentuk segitiga, jadi minimal 3 warna.
    assert len({colors["Z14"], colors["Z15"], colors["Z18"]}) == 3


def test_greedy_s1_redhill_r42_uses_six_colors():
    edges = S0_EDGES + S1_EXTRA
    adj = _adj(REDHILL_ZONES, edges)
    colors = GreedyColoring().color(adj, REDHILL_ZONES)
    assert len(edges) == 34
    assert is_valid(adj, colors)
    # Klik enam simpul (Z01, Z02, Z06, Z07, Z08, Z25) memaksa minimal 6 warna.
    assert max(colors.values()) == 6
    clique = ["Z01", "Z02", "Z06", "Z07", "Z08", "Z25"]
    assert len({colors[z] for z in clique}) == 6


def test_recolor_only_changes_requested_nodes():
    adj = {"A": {"B", "C"}, "B": {"A", "C"}, "C": {"A", "B"}, "D": set()}
    original = {"A": 1, "B": 2, "C": 1, "D": 4}

    updated = GreedyColoring().recolor(adj, original, ["C"])

    assert updated == {"A": 1, "B": 2, "C": 3, "D": 4}
    assert is_valid(adj, updated)
    assert original["C"] == 1  # input tidak dimutasi


def test_recolor_processes_targets_in_id_order():
    adj = {"A": {"B"}, "B": {"A"}}
    # Keduanya terlepas dan urutan masukan ["B", "A"]: tetap A lebih dulu, lalu B.
    assert GreedyColoring().recolor(adj, {}, ["B", "A"]) == {"A": 1, "B": 2}


def test_recolor_after_new_s1_edges_keeps_other_colors():
    adj = _adj(REDHILL_ZONES, S0_EDGES)
    algorithm = GreedyColoring()
    before = algorithm.color(adj, REDHILL_ZONES)
    for a, b in S1_EXTRA:
        adj[a].add(b)
        adj[b].add(a)
    assert not is_valid(adj, before)  # event menimbulkan konflik baru

    untouched = {"Z03", "Z05", "Z11", "Z12", "Z20", "Z24"}
    after = algorithm.recolor(adj, before, ["Z01", "Z02", "Z06", "Z07", "Z08", "Z25"])
    assert is_valid(adj, after)
    assert all(after[z] == before[z] for z in untouched)


def test_recolor_rejects_unknown_node():
    with pytest.raises(ValueError, match="tidak ditemukan dalam graf"):
        GreedyColoring().recolor({"A": set()}, {"A": 1}, ["MISSING"])


def test_registry_can_create_greedy():
    algorithm = get_algorithm("greedy")
    assert isinstance(algorithm, GreedyColoring)
    assert algorithm.name == "greedy"