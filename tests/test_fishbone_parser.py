"""Test suite untuk fishbone draw.io parser."""

from pathlib import Path
import pytest
import yaml

from cases.fishbone_parser import FishboneParseError, parse_fishbone, write_scenario_yaml


FIXTURE_MINI_DRAWIO = Path("cases/fixtures/mini.drawio")
FIXTURE_MINI_YAML = Path("cases/fixtures/mini.yaml")


def _create_minimal_drawio(content_cells: list[tuple[str, str]], page_name: str = "Page-1") -> str:
    """Helper untuk generate XML draw.io uncompressed."""
    cell_elements = ['<mxCell id="0" />', '<mxCell id="1" parent="0" />']
    for cid, val in content_cells:
        # Ganti newline dengan <br> sesuai format penyimpanan asli draw.io
        val_with_br = val.replace("\r\n", "<br>").replace("\n", "<br>")
        safe_val = (
            val_with_br.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace('"', "&quot;")
        )
        cell_elements.append(
            f'<mxCell id="{cid}" parent="1" vertex="1" value="{safe_val}">'
            f'<mxGeometry x="0" y="0" width="100" height="100" as="geometry" />'
            f"</mxCell>"
        )

    cells_xml = "\n        ".join(cell_elements)
    return f"""<mxfile host="app.diagrams.net" pages="1">
  <diagram name="{page_name}" id="test-diag">
    <mxGraphModel>
      <root>
        {cells_xml}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>"""


def test_mini_fixture_success(tmp_path):
    """Kasus sukses: mini.drawio menghasilkan data identik dengan mini.yaml."""
    assert FIXTURE_MINI_DRAWIO.is_file(), "mini.drawio harus ada"
    assert FIXTURE_MINI_YAML.is_file(), "mini.yaml harus ada"

    parsed = parse_fishbone(FIXTURE_MINI_DRAWIO)
    with open(FIXTURE_MINI_YAML, "r", encoding="utf-8") as f:
        expected = yaml.safe_load(f)

    assert parsed == expected

    # Test write YAML file
    out_yaml = tmp_path / "mini_out.yaml"
    write_scenario_yaml(parsed, out_yaml)
    with open(out_yaml, "r", encoding="utf-8") as f:
        loaded = yaml.safe_load(f)

    assert loaded == expected


def test_error_duplicate_id(tmp_path):
    """Kasus error 1: Duplicate ID harus ditolak dan menyebut cell ID serta teksnya."""
    xml = _create_minimal_drawio(
        [
            (
                "cell-meta",
                'Peta acuan\n#meta case_id=test title="Test" ref_lat=1.2 ref_lon=103.8',
            ),
            ("cell-z1", 'Zona 1 di pintu masuk\n#node id=Z01 label="Zona 1" kind=zone pos=0,0 basis=asumsi'),
            (
                "cell-z2-dup",
                'Zona 2 memakai ID Z01 yang sama\n#node id=Z01 label="Zona Duplikat" kind=zone pos=5,5 basis=asumsi',
            ),
            ("cell-t", 'Tujuan\n#node id=T01 label="Tempat Berlindung" kind=tujuan pos=10,10 basis=asumsi'),
            ("cell-h", 'Hazard\n#hazard id=H01 pos=1,1 basis=asumsi'),
        ]
    )
    p = tmp_path / "dup_id.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=1)

    err = str(exc_info.value)
    assert "[cell-z2-dup]" in err
    assert "Z01" in err
    assert "ganda" in err.lower() or "duplicate" in err.lower()
    assert "Zona 2 memakai ID Z01 yang sama" in err


def test_error_less_than_20_zones(tmp_path):
    """Kasus error 2: Kurang dari 20 zona harus ditolak."""
    nodes = [
        (
            f"cell-z{i:02d}",
            f'Zona {i}\n#node id=Z{i:02d} label="Z{i}" kind=zone pos={i},{i} basis=asumsi',
        )
        for i in range(1, 15)  # Hanya 14 zona
    ]
    nodes.insert(
        0,
        (
            "cell-meta",
            'Peta acuan\n#meta case_id=case16 title="Kasus 16" ref_lat=1.2 ref_lon=103.8',
        ),
    )
    nodes.append(("cell-t", 'Tujuan\n#node id=T01 label="Tujuan" kind=tujuan pos=50,50 basis=asumsi'))
    nodes.append(("cell-h", 'Sarang\n#hazard id=H01 pos=0,0 basis=asumsi'))

    xml = _create_minimal_drawio(nodes)
    p = tmp_path / "few_zones.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=20)

    err = str(exc_info.value)
    assert "kurang dari batas minimum" in err.lower()
    assert "14" in err


def test_error_edge_to_tujuan(tmp_path):
    """Kasus error 3: Sisi sempit (konflik) ke node tujuan dilarang."""
    xml = _create_minimal_drawio(
        [
            (
                "cell-meta",
                'Peta\n#meta case_id=mini title="Mini" ref_lat=1.2 ref_lon=103.8',
            ),
            ("cell-z1", 'Zona 1\n#node id=Z01 label="Z1" kind=zone pos=0,0 basis=asumsi'),
            ("cell-t", 'Tujuan\n#node id=T01 label="T01" kind=tujuan pos=10,0 basis=asumsi'),
            ("cell-h", 'Sarang\n#hazard id=H01 pos=1,1 basis=asumsi'),
            (
                "cell-edge-bad",
                'Jalur sempit langsung ke tempat berlindung\n#edge a=Z01 b=T01 narrow=ya basis=asumsi',
            ),
        ]
    )
    p = tmp_path / "edge_tujuan.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=1)

    err = str(exc_info.value)
    assert "[cell-edge-bad]" in err
    assert "tujuan" in err.lower()
    assert "narrow=ya" in err
    assert "Jalur sempit langsung ke tempat berlindung" in err


def test_error_compressed_diagram(tmp_path):
    """Kasus error 4: File draw.io compressed ditolak dengan instruksi jelas."""
    compressed_xml = """<mxfile host="app.diagrams.net" pages="1">
  <diagram name="Halaman-1" id="diag-comp">
    7VbZcts4EP0an31A8w0xOcfXyXimVFaSipKduqwAicVUSoE0JduZXz8gCRA3u+rUksoh52B3o9H
  </diagram>
</mxfile>"""
    p = tmp_path / "compressed.drawio"
    p.write_text(compressed_xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p)

    err = str(exc_info.value)
    assert "terkompresi" in err.lower()
    assert "simpan ulang tanpa kompresi" in err.lower()


def test_error_unknown_basis(tmp_path):
    """Kasus error 5: Nilai basis tidak dikenal ditolak dan menyebut cell ID serta teksnya."""
    xml = _create_minimal_drawio(
        [
            (
                "cell-meta",
                'Meta\n#meta case_id=mini title="Mini" ref_lat=1.2 ref_lon=103.8',
            ),
            (
                "cell-z-unknown-basis",
                'Zona dengan basis invalid\n#node id=Z01 label="Z1" kind=zone pos=0,0 basis=karangan_sendiri',
            ),
            ("cell-t", 'Tujuan\n#node id=T01 label="T01" kind=tujuan pos=10,0 basis=asumsi'),
            ("cell-h", 'Sarang\n#hazard id=H01 pos=1,1 basis=asumsi'),
        ]
    )
    p = tmp_path / "bad_basis.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=1)

    err = str(exc_info.value)
    assert "[cell-z-unknown-basis]" in err
    assert "karangan_sendiri" in err
    assert "basis" in err.lower()
    assert "Zona dengan basis invalid" in err


def test_error_overlapping_positions(tmp_path):
    """Dua node tidak boleh berada pada coordinate pos yang overlap / persis sama."""
    xml = _create_minimal_drawio(
        [
            (
                "cell-meta",
                'Meta\n#meta case_id=mini title="Mini" ref_lat=1.2 ref_lon=103.8',
            ),
            ("cell-z1", 'Zona 1\n#node id=Z01 label="Z1" kind=zone pos=2.5,3.0 basis=asumsi'),
            ("cell-z2", 'Zona 2 bertumpuk\n#node id=Z02 label="Z2" kind=zone pos=2.5,3.0 basis=asumsi'),
            ("cell-t", 'Tujuan\n#node id=T01 label="T01" kind=tujuan pos=10,0 basis=asumsi'),
            ("cell-h", 'Sarang\n#hazard id=H01 pos=1,1 basis=asumsi'),
        ]
    )
    p = tmp_path / "overlap.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=1)

    err = str(exc_info.value)
    assert "persis sama" in err.lower() or "overlap" in err.lower()
    assert "Z01" in err or "Z02" in err


def test_error_duplicate_edge(tmp_path):
    """Edge tak berarah yang sama tidak boleh duplicate."""
    xml = _create_minimal_drawio(
        [
            ("cell-meta", 'Meta\n#meta case_id=mini title="Mini" ref_lat=1.2 ref_lon=103.8'),
            ("cell-z1", 'Zona 1\n#node id=Z01 label="Z1" kind=zone pos=0,0 basis=asumsi'),
            ("cell-z2", 'Zona 2\n#node id=Z02 label="Z2" kind=zone pos=5,0 basis=asumsi'),
            ("cell-t", 'Tujuan\n#node id=T01 label="T01" kind=tujuan pos=10,0 basis=asumsi'),
            ("cell-h", 'Sarang\n#hazard id=H01 pos=1,1 basis=asumsi'),
            ("cell-e1", 'Sisi pertama\n#edge a=Z01 b=Z02 narrow=tidak basis=asumsi'),
            ("cell-e2", 'Sisi terbalik ganda\n#edge a=Z02 b=Z01 narrow=tidak basis=asumsi'),
        ]
    )
    p = tmp_path / "dup_edge.drawio"
    p.write_text(xml, encoding="utf-8")

    with pytest.raises(FishboneParseError) as exc_info:
        parse_fishbone(p, min_zones=1)

    err = str(exc_info.value)
    assert "ganda" in err.lower() or "duplicate" in err.lower()


def test_cli_execution(tmp_path):
    """Test interface CLI fishbone_parser."""
    import subprocess
    import sys

    out_file = tmp_path / "cli_mini.yaml"
    cmd = [
        sys.executable,
        "-m",
        "cases.fishbone_parser",
        str(FIXTURE_MINI_DRAWIO),
        str(out_file),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    assert res.returncode == 0
    assert out_file.is_file()

    with open(out_file, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    assert data["goal_node"] == "T01"
