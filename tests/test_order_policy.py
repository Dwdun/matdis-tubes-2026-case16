"""Tes kebijakan urutan sesi berdasarkan jarak ke sarang."""

from pathlib import Path

import pytest
import yaml

from algorithms.coloring.order_policy import (
    order_by_color_number,
    order_sessions,
    waiting_metrics,
)
from core.conflict_model import ConflictModel


@pytest.fixture
def mini_data():
    with Path("cases/fixtures/mini.yaml").open(encoding="utf-8") as stream:
        return yaml.safe_load(stream)


@pytest.fixture
def mini_model(mini_data):
    return ConflictModel.from_dict(mini_data, "S1")


@pytest.fixture
def mini_colors():
    return {"Z01": 2, "Z02": 1, "Z03": 2, "Z04": 1, "Z05": 2, "Z06": 2}


@pytest.fixture
def event_colors():
    return {"Z01": 2, "Z02": 1, "Z03": 3, "Z04": 1, "Z05": 2, "Z06": 2}


def test_order_sessions_prioritizes_nearest_hazard_zone(mini_model, mini_colors):
    assert order_sessions(mini_colors, mini_model) == [2, 1]


def test_order_sessions_has_stable_tiebreaks(mini_model):
    # Z01-Z04 distance min = 1; Z02-Z03 distance min = 2.12; so no close tie.
    colors = {"Z01": 2, "Z02": 1, "Z03": 3, "Z04": 1, "Z05": 3, "Z06": 2}
    assert order_sessions(colors, mini_model) == [2, 1, 3]


def test_waiting_metrics_for_radius_three(mini_model, event_colors):
    metrics = waiting_metrics(event_colors, mini_model, radius=3.0)
    assert metrics["tunggu_terdekat"] == 1
    assert metrics["tunggu_zona_bahaya"] == pytest.approx(2.0)
    assert metrics["tunggu_zona_bahaya_nomor_warna"] == pytest.approx(2.0)


def test_waiting_metrics_without_event_radius(mini_model, mini_colors):
    metrics = waiting_metrics(mini_colors, mini_model)
    assert metrics["tunggu_terdekat"] == 1
    assert metrics["tunggu_zona_bahaya"] is None
    assert metrics["tunggu_zona_bahaya_nomor_warna"] is None


def test_color_number_baseline():
    assert order_by_color_number({"A": 3, "B": 1, "C": 2, "D": 1}) == [1, 2, 3]
