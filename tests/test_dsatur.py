"""Tes algoritma DSATUR sesuai aturan seri yang disepakati tim."""

import yaml

from algorithms.coloring.dsatur import DSATUR
from algorithms.registry import get_algorithm
from core.coloring_base import is_valid


def _mini_scenario():
    with open("cases/fixtures/mini.yaml", encoding="utf-8") as stream:
        return yaml.safe_load(stream)


def _mini_adj(data):
    zones = [node["id"] for node in data["nodes"] if node["kind"] == "zone"]
    adj = {zone: set() for zone in zones}
    for edge in data["conflict"]:
        a, b = edge["a"], edge["b"]
        adj[a].add(b)
        adj[b].add(a)
    return adj


def test_dsatur_colors_mini_fixture_deterministically():
    data = _mini_scenario()
    adj = _mini_adj(data)
    algorithm = DSATUR()

    first = algorithm.color(adj, list(adj))
    second = algorithm.color(adj, list(reversed(list(adj))))

    assert first == second
    assert first == {
        "Z04": 1,
        "Z01": 2,
        "Z03": 2,
        "Z05": 2,
        "Z02": 1,
        "Z06": 2,
    }
    assert is_valid(adj, first)


def test_recolor_only_changes_requested_nodes():
    adj = {
        "A": {"B", "C"},
        "B": {"A", "C"},
        "C": {"A", "B"},
        "D": set(),
    }
    original = {"A": 1, "B": 2, "C": 1, "D": 4}

    updated = DSATUR().recolor(adj, original, ["C"])

    assert updated["A"] == 1
    assert updated["B"] == 2
    assert updated["D"] == 4
    assert updated["C"] == 3
    assert is_valid(adj, updated)
    assert original["C"] == 1  # input tidak dimutasi


def test_registry_can_create_dsatur():
    algorithm = get_algorithm("dsatur")
    assert isinstance(algorithm, DSATUR)


def test_recolor_rejects_unknown_node():
    import pytest

    with pytest.raises(ValueError, match="tidak ada di graf"):
        DSATUR().recolor({"A": set()}, {"A": 1}, ["MISSING"])
