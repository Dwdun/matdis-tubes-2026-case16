"""Test suite untuk loader skenario YAML."""

from pathlib import Path
import pytest
import yaml

from cases.fishbone_parser import parse_fishbone, write_scenario_yaml
from cases.scenario_loader import ScenarioData, ScenarioLoadError, load_scenario


FIXTURE_MINI_YAML = Path("cases/fixtures/mini.yaml")
FIXTURE_MINI_DRAWIO = Path("cases/fixtures/mini.drawio")


def test_load_mini_fixture_success():
    """Kasus sukses: Memuat mini.yaml dan memvalidasi seluruh atribut ScenarioData."""
    assert FIXTURE_MINI_YAML.is_file(), "mini.yaml harus ada"

    data = load_scenario(FIXTURE_MINI_YAML)
    assert isinstance(data, ScenarioData)

    # 1. Metadata & goal node
    assert data.meta["case_id"] == "mini"
    assert data.goal_node == "T01"

    # 2. Zones & Nodes
    assert len(data.zones) == 6
    assert "Z01" in data.zones
    assert "T01" not in data.zones  # Tempat berlindung bukan zona yang diwarnai
    assert "T01" in data.nodes

    # 3. Edges (dua arah / simetris)
    assert "Z02" in data.edges["Z01"]
    assert "Z01" in data.edges["Z02"]
    assert "T01" in data.edges["Z05"]
    assert "Z05" in data.edges["T01"]

    # 4. Conflict Aturan 1 (dua arah / simetris)
    assert "Z04" in data.conflict["Z01"]
    assert "Z01" in data.conflict["Z04"]
    assert "Z02" not in data.conflict["Z01"]  # Jalur lebar bukan konflik

    # 5. Hazards & Pos
    assert "H01" in data.hazards
    assert data.hazard_pos["H01"] == (0.0, 0.0)
    assert data.zone_pos["Z01"] == (1.0, 0.0)

    # 6. Events per step
    assert 3 in data.events
    assert len(data.events[3]) == 1
    assert data.events[3][0]["id"] == "EV1"
    assert "EV1" in data.events_by_id

    # 7. Scenarios
    assert "S0" in data.scenarios
    assert "S1" in data.scenarios
    sc1 = data.get_scenario("S1")
    assert sc1["events"] == ["EV1"]

    with pytest.raises(KeyError):
        data.get_scenario("S99")

    # 8. Helper pairs
    conflict_pairs = data.get_conflict_edges()
    assert ("Z01", "Z04") in conflict_pairs
    assert len(conflict_pairs) == 4


def test_load_from_parser_output(tmp_path):
    """Memuat file YAML hasil parser fishbone tanpa error."""
    out_yaml = tmp_path / "parsed_mini.yaml"
    parsed_dict = parse_fishbone(FIXTURE_MINI_DRAWIO)
    write_scenario_yaml(parsed_dict, out_yaml)

    loaded = load_scenario(out_yaml)
    assert loaded.goal_node == "T01"
    assert len(loaded.zones) == 6
    assert loaded.get_conflict_edges() == [
        ("Z01", "Z04"),
        ("Z02", "Z06"),
        ("Z03", "Z04"),
        ("Z04", "Z05"),
    ]


def test_error_file_not_found():
    """Kasus error: File tidak ada harus raise FileNotFoundError."""
    with pytest.raises(FileNotFoundError):
        load_scenario("cases/fixtures/tidak_ada_berkas_ini.yaml")


def test_error_invalid_yaml(tmp_path):
    """Kasus error: Format YAML rusak harus raise ScenarioLoadError."""
    p = tmp_path / "bad.yaml"
    p.write_text("nodes: [invalid: yaml: string", encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "gagal parse" in str(exc_info.value).lower()


def test_error_missing_required_key(tmp_path):
    """Kasus error: Kunci wajib skenario hilang."""
    with FIXTURE_MINI_YAML.open("r", encoding="utf-8") as f:
        doc = yaml.safe_load(f)

    del doc["goal_node"]
    p = tmp_path / "no_goal.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "goal_node" in str(exc_info.value)


def test_error_goal_node_mismatch(tmp_path):
    """Kasus error: Nilai goal_node tidak sesuai dengan node kind=tujuan."""
    with FIXTURE_MINI_YAML.open("r", encoding="utf-8") as f:
        doc = yaml.safe_load(f)

    doc["goal_node"] = "T99"  # Tidak ada di nodes
    p = tmp_path / "mismatch_goal.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "tidak cocok" in str(exc_info.value).lower()


def test_error_event_target_missing(tmp_path):
    """Kasus error: Target event tidak ditemukan di hazards maupun nodes."""
    with FIXTURE_MINI_YAML.open("r", encoding="utf-8") as f:
        doc = yaml.safe_load(f)

    doc["events"][0]["target"] = "H99"  # Hazard hantu
    p = tmp_path / "missing_target.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "h99" in str(exc_info.value).lower()


def test_error_scenario_ref_missing_event(tmp_path):
    """Kasus error: Skenario merujuk event ID yang tidak terdaftar."""
    with FIXTURE_MINI_YAML.open("r", encoding="utf-8") as f:
        doc = yaml.safe_load(f)

    doc["scenarios"][1]["events"] = ["EV_TIDAK_ADA"]
    p = tmp_path / "bad_event_ref.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "ev_tidak_ada" in str(exc_info.value).lower()


def test_error_conflict_self_loop(tmp_path):
    """Kasus error: Sisi konflik menghubungkan node ke dirinya sendiri."""
    with FIXTURE_MINI_YAML.open("r", encoding="utf-8") as f:
        doc = yaml.safe_load(f)

    doc["conflict"].append({"a": "Z01", "b": "Z01", "rule": "R1"})
    p = tmp_path / "self_loop_conflict.yaml"
    p.write_text(yaml.safe_dump(doc), encoding="utf-8")

    with pytest.raises(ScenarioLoadError) as exc_info:
        load_scenario(p)
    assert "self-loop" in str(exc_info.value).lower()
