"""Tes kontrak dasar pewarnaan dan registry."""

import pytest

from algorithms.registry import (
    available_algorithms,
    get_algorithm,
    register_algorithm,
)
from core.coloring_base import ColoringAlgorithm, is_valid


class _DummyColoring(ColoringAlgorithm):
    name = "dummy"

    def color(self, adj, order):
        return {node: 1 for node in order}

    def recolor(self, adj, colors, uncolored):
        result = dict(colors)
        for node in uncolored:
            result[node] = 2
        return result


def test_is_valid_accepts_proper_coloring():
    adj = {"A": {"B"}, "B": {"A", "C"}, "C": {"B"}}
    assert is_valid(adj, {"A": 1, "B": 2, "C": 1}) is True


def test_is_valid_rejects_same_color_on_conflict_edge():
    adj = {"A": {"B"}, "B": {"A"}}
    assert is_valid(adj, {"A": 1, "B": 1}) is False


def test_is_valid_supports_partial_coloring():
    adj = {"A": {"B"}, "B": {"A", "C"}, "C": {"B"}}
    assert is_valid(adj, {"A": 1, "B": 2}) is True


def test_is_valid_checks_one_sided_adjacency_too():
    adj = {"A": {"B"}, "B": set()}
    assert is_valid(adj, {"A": 3, "B": 3}) is False


def test_registry_registers_and_creates_algorithm():
    register_algorithm("test-dummy", _DummyColoring)
    instance = get_algorithm("TEST-DUMMY")
    assert isinstance(instance, _DummyColoring)
    assert instance.color({"A": set()}, ["A"]) == {"A": 1}


def test_registry_lists_builtin_names():
    names = available_algorithms()
    assert "greedy" in names
    assert "dsatur" in names


def test_register_rejects_non_algorithm_class():
    with pytest.raises(TypeError):
        register_algorithm("not-an-algorithm", object)


def test_registry_rejects_unknown_name():
    with pytest.raises(KeyError):
        get_algorithm("unknown-algorithm")
