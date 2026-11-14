"""Tes model graf konflik dan event radius menggunakan fixture mini."""

from pathlib import Path

import pytest
import yaml

from core.conflict_model import ConflictModel


@pytest.fixture
def mini_data():
    with Path("cases/fixtures/mini.yaml").open(encoding="utf-8") as stream:
        return yaml.safe_load(stream)


@pytest.fixture
def model(mini_data):
    return ConflictModel.from_dict(mini_data, "S1")


def test_initial_adj_contains_only_rule_one_conflicts(model):
    adj = model.initial_adj()
    edges = {
        frozenset((a, b))
        for a, neighbors in adj.items()
        for b in neighbors
    }
    assert len(adj) == 6
    assert len(edges) == 4  # empat sisi unik meskipun adjacency dua arah
    assert frozenset(("Z01", "Z04")) in edges
    assert frozenset(("Z01", "Z02")) not in edges


def test_radius_three_adds_three_new_edges(mini_data, model):
    adj = model.initial_adj()
    event = next(item for item in mini_data["events"] if item["id"] == "EV1")

    added = model.apply_event(adj, event)

    assert added == [
        ("Z01", "Z02"),
        ("Z01", "Z03"),
        ("Z02", "Z03"),
    ]
    assert all(b in adj[a] and a in adj[b] for a, b in added)


def test_radius_zero_adds_no_edges(mini_data, model):
    adj = model.initial_adj()
    event = dict(next(item for item in mini_data["events"] if item["id"] == "EV1"))
    event["radius"] = 0

    assert model.apply_event(adj, event) == []


def test_large_radius_adds_all_missing_zone_pairs(mini_data, model):
    adj = model.initial_adj()
    event = dict(next(item for item in mini_data["events"] if item["id"] == "EV1"))
    event["radius"] = 1000

    added = model.apply_event(adj, event)

    assert len(added) == 11  # K6 memiliki 15 sisi; 4 sisi awal sudah ada


def test_distance_to_hazard_matches_fixture_coordinates(model):
    assert model.distance_to_hazard("Z01") == pytest.approx(1.0)
    assert model.distance_to_hazard("Z02") == pytest.approx(2.12132034)
    assert model.distance_to_hazard("Z03") == pytest.approx(2.5)


def test_from_dict_rejects_unknown_scenario(mini_data):
    with pytest.raises(ValueError, match="tidak ditemukan"):
        ConflictModel.from_dict(mini_data, "S99")
