"""Tes catatan keputusan per simpul (color_with_trace dan recolor_with_trace) pada Greedy."""

import pytest
import yaml

from algorithms.coloring.greedy_coloring import GreedyColoring


def _mini_adj():
    with open("cases/fixtures/mini.yaml", encoding="utf-8") as stream:
        data = yaml.safe_load(stream)
    adj = {n["id"]: set() for n in data["nodes"] if n["kind"] == "zone"}
    for edge in data["conflict"]:
        adj[edge["a"]].add(edge["b"])
        adj[edge["b"]].add(edge["a"])
    return adj


def test_color_with_trace_matches_color():
    adj = _mini_adj()
    colors, _ = GreedyColoring().color_with_trace(adj, list(adj))
    assert colors == GreedyColoring().color(adj, list(adj))


def test_trace_follows_id_order_and_hand_trace():
    _, trace = GreedyColoring().color_with_trace(_mini_adj(), [])
    assert [item["node"] for item in trace] == ["Z01", "Z02", "Z03", "Z04", "Z05", "Z06"]
    z01, z04, z06 = trace[0], trace[3], trace[5]
    assert z01 == {"node": "Z01", "colored_neighbors": {}, "forbidden_colors": [], "chosen_color": 1}
    assert z04["colored_neighbors"] == {"Z01": 1, "Z03": 1}
    assert z04["forbidden_colors"] == [1]
    assert z04["chosen_color"] == 2
    assert z06["chosen_color"] == 2


def test_trace_only_lists_already_colored_neighbors():
    _, trace = GreedyColoring().color_with_trace({"A": {"B"}, "B": {"A"}}, [])
    assert trace[0]["colored_neighbors"] == {}
    assert trace[1]["colored_neighbors"] == {"A": 1}
    assert trace[1]["chosen_color"] == 2


def test_recolor_with_trace_covers_only_targets():
    adj = {"A": {"B", "C"}, "B": {"A", "C"}, "C": {"A", "B"}, "D": set()}
    original = {"A": 1, "B": 2, "C": 1, "D": 4}
    updated, trace = GreedyColoring().recolor_with_trace(adj, original, ["C"])
    assert updated == {"A": 1, "B": 2, "C": 3, "D": 4}
    assert [item["node"] for item in trace] == ["C"]
    assert trace[0]["colored_neighbors"] == {"A": 1, "B": 2}
    assert trace[0]["forbidden_colors"] == [1, 2]
    assert trace[0]["chosen_color"] == 3
    assert original["C"] == 1  # masukan tidak dimutasi


def test_recolor_with_trace_matches_recolor():
    adj = {"A": {"B"}, "B": {"A"}}
    algorithm = GreedyColoring()
    assert algorithm.recolor_with_trace(adj, {}, ["B", "A"])[0] == algorithm.recolor(adj, {}, ["B", "A"])


def test_recolor_with_trace_rejects_unknown_node():
    with pytest.raises(ValueError, match="tidak ditemukan dalam graf"):
        GreedyColoring().recolor_with_trace({"A": set()}, {"A": 1}, ["MISSING"])