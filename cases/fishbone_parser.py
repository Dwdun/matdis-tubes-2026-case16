"""Parser diagram fishbone Redhill: convert file .drawio menjadi YAML scenario."""

from __future__ import annotations

import argparse
import html
import json
from pathlib import Path
import re
import shlex
import sys
import xml.etree.ElementTree as ET
import yaml


# ==============================================================================
# 1. ERROR CLASS (EXCEPTION)
# ==============================================================================


class FishboneParseError(ValueError):
    """Error saat membaca atau memvalidasi file fishbone draw.io."""

    def __init__(
        self,
        message: str,
        cell_id: str | None = None,
        cell_text: str | None = None,
    ):
        prefix = f"[{cell_id}] " if cell_id else ""
        text_context = f"\nTeks kotak: {cell_text.strip()!r}" if cell_text else ""
        super().__init__(f"{prefix}{message}{text_context}")
        self.cell_id = cell_id
        self.cell_text = cell_text


# ==============================================================================
# 2. EXTRACT XML DRAW.IO & CLEAN TEXT
# ==============================================================================


def _clean_html_text(raw_html: str) -> str:
    """Clean format HTML draw.io menjadi plain text per baris."""
    if not raw_html:
        return ""
    # Ganti tag pemisah baris dengan newline
    text = re.sub(r"(?i)<br\s*/?>|</div>|</p>", "\n", raw_html)
    # Strip semua tag HTML lain
    text = re.sub(r"<[^>]+>", "", text)
    return html.unescape(text)


def _extract_cells_from_drawio(path: str | Path) -> list[tuple[str, str]]:
    """Extract list (cell_id, raw_text) dari XML file draw.io."""
    file_path = Path(path)
    if not file_path.is_file():
        raise FileNotFoundError(f"File draw.io tidak ditemukan: {file_path}")

    try:
        tree = ET.parse(file_path)
    except ET.ParseError as err:
        raise FishboneParseError(f"Gagal parse XML: {err}")

    root = tree.getroot()
    diagrams = root.findall(".//diagram")

    models: list[ET.Element] = []
    if not diagrams:
        if root.tag == "mxGraphModel":
            models.append(root)
        else:
            found_model = root.find(".//mxGraphModel")
            if found_model is not None:
                models.append(found_model)
            else:
                raise FishboneParseError("File tidak memuat mxGraphModel atau diagram draw.io")
    else:
        for diag in diagrams:
            model = diag.find(".//mxGraphModel")
            if model is None:
                diag_name = diag.get("name", "page")
                raise FishboneParseError(
                    f"Page '{diag_name}' terkompresi. Simpan ulang tanpa kompresi "
                    "(File -> Properties -> hilangkan centang Compressed)."
                )
            models.append(model)

    cells: list[tuple[str, str]] = []
    seen_ids: set[str] = set()

    for model in models:
        for elem in model.iter():
            cid = elem.get("id")
            if not cid or cid in seen_ids:
                continue

            val = elem.get("label") if elem.tag == "object" else elem.get("value")
            if val:
                seen_ids.add(cid)
                cells.append((cid, val))

    return cells


def _extract_tag_records(
    cells: list[tuple[str, str]],
) -> list[tuple[str, str, str, dict[str, str]]]:
    """Extract baris bertag (#...) dari tiap cell draw.io."""
    valid_tags = {"meta", "node", "edge", "rule", "hazard", "event", "scenario"}
    records: list[tuple[str, str, str, dict[str, str]]] = []

    for cid, raw_val in cells:
        text = _clean_html_text(raw_val)
        for line in text.splitlines():
            line_str = line.strip()
            if not line_str.startswith("#"):
                continue

            try:
                tokens = shlex.split(line_str)
            except ValueError as err:
                raise FishboneParseError(
                    f"Syntax tag tidak valid pada baris '{line_str}': {err}",
                    cell_id=cid,
                    cell_text=raw_val,
                )

            if not tokens:
                continue

            tag_name = tokens[0][1:].lower()
            if tag_name not in valid_tags:
                raise FishboneParseError(
                    f"Tag '#{tag_name}' tidak dikenal",
                    cell_id=cid,
                    cell_text=raw_val,
                )

            attrs: dict[str, str] = {}
            for item in tokens[1:]:
                if "=" in item:
                    k, v = item.split("=", 1)
                    attrs[k] = v
                else:
                    attrs[item] = "true"

            records.append((cid, raw_val, tag_name, attrs))

    return records


# ==============================================================================
# 3. HELPER VALIDATION & TIPE DATA PRIMITIF
# ==============================================================================


def _require_attributes(
    attrs: dict[str, str],
    required_keys: tuple[str, ...],
    tag: str,
    cid: str,
    raw_val: str,
) -> None:
    """Validasi attribute wajib pada tag."""
    for req in required_keys:
        if req not in attrs:
            raise FishboneParseError(
                f"Attribute wajib '{req}' hilang pada tag #{tag}",
                cell_id=cid,
                cell_text=raw_val,
            )


def _validate_choice(
    value: str,
    allowed_choices: set[str],
    field_name: str,
    cid: str,
    raw_val: str,
) -> None:
    """Validasi nilai pilihan sesuai allowed whitelist."""
    if value not in allowed_choices:
        raise FishboneParseError(
            f"{field_name} '{value}' tidak valid / tidak dikenal. "
            f"Harus salah satu dari: {sorted(allowed_choices)}",
            cell_id=cid,
            cell_text=raw_val,
        )


def _parse_coordinates(pos_str: str, cid: str, raw_val: str) -> list[float]:
    """Parse string coordinate 'x,y' menjadi [float(x), float(y)]."""
    coords = pos_str.split(",")
    if len(coords) != 2:
        raise FishboneParseError(
            f"pos '{pos_str}' harus berupa dua angka x,y",
            cell_id=cid,
            cell_text=raw_val,
        )
    try:
        return [float(coords[0].strip()), float(coords[1].strip())]
    except ValueError:
        raise FishboneParseError(
            f"pos '{pos_str}' bukan float valid",
            cell_id=cid,
            cell_text=raw_val,
        )


def _register_unique_id(
    item_id: str,
    defined_ids: dict[str, tuple[str, str]],
    cid: str,
    raw_val: str,
) -> None:
    """Register ID elemen dan pastikan tidak ada ID duplicate."""
    if item_id in defined_ids:
        prev_cid, _ = defined_ids[item_id]
        raise FishboneParseError(
            f"ID '{item_id}' duplicate / ganda (sudah didefinisikan sebelumnya di cell {prev_cid})",
            cell_id=cid,
            cell_text=raw_val,
        )
    defined_ids[item_id] = (cid, raw_val)


# ==============================================================================
# 4. PARSER SPESIFIK PER TAG
# ==============================================================================

ALLOWED_BASES = {"fakta", "data_tambahan", "asumsi"}


def _parse_meta_tag(attrs: dict[str, str], cid: str, raw_val: str) -> dict:
    """Parse dan validasi tag #meta."""
    _require_attributes(attrs, ("case_id", "title", "ref_lat", "ref_lon"), "meta", cid, raw_val)

    try:
        ref_lat = float(attrs["ref_lat"])
    except ValueError:
        raise FishboneParseError(
            f"ref_lat '{attrs['ref_lat']}' bukan float valid",
            cell_id=cid,
            cell_text=raw_val,
        )
    if not (-90.0 <= ref_lat <= 90.0):
        raise FishboneParseError(
            f"ref_lat {ref_lat} di luar range [-90, 90]",
            cell_id=cid,
            cell_text=raw_val,
        )

    try:
        ref_lon = float(attrs["ref_lon"])
    except ValueError:
        raise FishboneParseError(
            f"ref_lon '{attrs['ref_lon']}' bukan float valid",
            cell_id=cid,
            cell_text=raw_val,
        )
    if not (-180.0 <= ref_lon <= 180.0):
        raise FishboneParseError(
            f"ref_lon {ref_lon} di luar range [-180, 180]",
            cell_id=cid,
            cell_text=raw_val,
        )

    case_id_val = int(attrs["case_id"]) if attrs["case_id"].isdigit() else attrs["case_id"]
    meta = {
        "case_id": case_id_val,
        "title": attrs["title"],
        "version": str(attrs.get("version", "0.1")),
        "ref_lat": ref_lat,
        "ref_lon": ref_lon,
    }
    if "source" in attrs:
        meta["source"] = attrs["source"]
    return meta


def _parse_node_tag(
    attrs: dict[str, str],
    cid: str,
    raw_val: str,
    defined_ids: dict[str, tuple[str, str]],
) -> dict:
    """Parse dan validasi tag #node."""
    _require_attributes(attrs, ("id", "label", "kind", "pos", "basis"), "node", cid, raw_val)
    nid = attrs["id"]
    _register_unique_id(nid, defined_ids, cid, raw_val)
    _validate_choice(attrs["kind"], {"zone", "tujuan"}, "kind", cid, raw_val)
    _validate_choice(attrs["basis"], ALLOWED_BASES, "basis", cid, raw_val)
    pos = _parse_coordinates(attrs["pos"], cid, raw_val)

    node = {
        "id": nid,
        "label": attrs["label"],
        "kind": attrs["kind"],
        "pos": pos,
        "basis": attrs["basis"],
        "src": cid,
    }
    if "group" in attrs:
        node["group"] = attrs["group"]
    if "people" in attrs:
        try:
            node["people"] = int(attrs["people"])
        except ValueError:
            raise FishboneParseError(
                f"people '{attrs['people']}' harus integer",
                cell_id=cid,
                cell_text=raw_val,
            )
    return node


def _parse_edge_tag(attrs: dict[str, str], cid: str, raw_val: str) -> dict:
    """Parse dan validasi tag #edge."""
    _require_attributes(attrs, ("a", "b", "narrow", "basis"), "edge", cid, raw_val)
    _validate_choice(attrs["narrow"], {"ya", "tidak"}, "narrow", cid, raw_val)
    _validate_choice(attrs["basis"], ALLOWED_BASES, "basis", cid, raw_val)

    edge = {
        "a": attrs["a"],
        "b": attrs["b"],
        "narrow": attrs["narrow"],
        "basis": attrs["basis"],
        "src": cid,
    }
    if "width" in attrs:
        try:
            edge["width"] = float(attrs["width"])
        except ValueError:
            raise FishboneParseError(
                f"width '{attrs['width']}' bukan float valid",
                cell_id=cid,
                cell_text=raw_val,
            )
    return edge


def _parse_rule_tag(attrs: dict[str, str], cid: str, raw_val: str) -> dict:
    """Parse dan validasi tag #rule."""
    _require_attributes(attrs, ("id", "type"), "rule", cid, raw_val)
    _validate_choice(attrs["type"], {"jalur_sempit", "radius_bahaya"}, "rule type", cid, raw_val)

    rule = {"id": attrs["id"], "type": attrs["type"]}
    if "narrow_max" in attrs:
        try:
            rule["narrow_max"] = float(attrs["narrow_max"])
        except ValueError:
            raise FishboneParseError(
                f"narrow_max '{attrs['narrow_max']}' bukan float valid",
                cell_id=cid,
                cell_text=raw_val,
            )
    return rule


def _parse_hazard_tag(
    attrs: dict[str, str],
    cid: str,
    raw_val: str,
    defined_ids: dict[str, tuple[str, str]],
) -> dict:
    """Parse dan validasi tag #hazard."""
    _require_attributes(attrs, ("id", "pos", "basis"), "hazard", cid, raw_val)
    hid = attrs["id"]
    _register_unique_id(hid, defined_ids, cid, raw_val)
    _validate_choice(attrs["basis"], ALLOWED_BASES, "basis", cid, raw_val)
    pos = _parse_coordinates(attrs["pos"], cid, raw_val)

    hazard = {
        "id": hid,
        "pos": pos,
        "basis": attrs["basis"],
        "src": cid,
    }
    if "label" in attrs:
        hazard["label"] = attrs["label"]
    return hazard


def _parse_event_tag(
    attrs: dict[str, str],
    cid: str,
    raw_val: str,
    defined_ids: dict[str, tuple[str, str]],
) -> dict:
    """Parse dan validasi tag #event."""
    _require_attributes(attrs, ("id", "type", "step", "basis"), "event", cid, raw_val)
    eid = attrs["id"]
    _register_unique_id(eid, defined_ids, cid, raw_val)
    _validate_choice(attrs["type"], {"hazard_disturbed", "node_trigger"}, "event type", cid, raw_val)
    _validate_choice(attrs["basis"], ALLOWED_BASES, "basis", cid, raw_val)

    try:
        step_val = int(attrs["step"])
    except ValueError:
        raise FishboneParseError(
            f"step '{attrs['step']}' harus integer",
            cell_id=cid,
            cell_text=raw_val,
        )

    event = {
        "id": eid,
        "type": attrs["type"],
        "step": step_val,
        "basis": attrs["basis"],
        "src": cid,
    }
    if "target" in attrs:
        event["target"] = attrs["target"]
    if "radius" in attrs:
        try:
            event["radius"] = float(attrs["radius"])
        except ValueError:
            raise FishboneParseError(
                f"radius '{attrs['radius']}' bukan float valid",
                cell_id=cid,
                cell_text=raw_val,
            )
    if "spread" in attrs:
        _validate_choice(attrs["spread"], {"radius", "neighbors", "locked"}, "spread", cid, raw_val)
        event["spread"] = attrs["spread"]
    if "rule" in attrs:
        event["rule"] = attrs["rule"]

    return event


def _parse_scenario_tag(
    attrs: dict[str, str],
    cid: str,
    raw_val: str,
    defined_ids: dict[str, tuple[str, str]],
) -> dict:
    """Parse dan validasi tag #scenario."""
    _require_attributes(attrs, ("id", "events", "basis"), "scenario", cid, raw_val)
    sc_id = attrs["id"]
    _register_unique_id(sc_id, defined_ids, cid, raw_val)
    _validate_choice(attrs["basis"], ALLOWED_BASES, "basis", cid, raw_val)

    evs_raw = attrs["events"]
    evs_list = [] if evs_raw == "none" else [x.strip() for x in evs_raw.split(",") if x.strip()]

    scenario = {
        "id": sc_id,
        "events": evs_list,
    }
    if "radius" in attrs:
        try:
            scenario["radius"] = float(attrs["radius"])
        except ValueError:
            raise FishboneParseError(
                f"radius '{attrs['radius']}' bukan float valid",
                cell_id=cid,
                cell_text=raw_val,
            )
    return scenario


# ==============================================================================
# 5. VALIDASI SEMANTIK GLOBAL (CROSS-ENTITY)
# ==============================================================================


def _validate_global_constraints(
    meta: dict | None,
    nodes: list[dict],
    edges: list[dict],
    hazards: list[dict],
    events: list[dict],
    scenarios: list[dict],
    min_zones: int,
    cell_texts: dict[str, str],
) -> tuple[str, list[dict]]:
    """Validasi relasi semantik global dan generate list conflict Aturan 1."""
    if meta is None:
        raise FishboneParseError("Tag #meta tidak ditemukan dalam diagram")

    # 1. Validasi kuota zone dan goal_node (tujuan)
    nodes_by_id = {n["id"]: n for n in nodes}
    zone_count = sum(1 for n in nodes if n["kind"] == "zone")
    tujuan_nodes = [n for n in nodes if n["kind"] == "tujuan"]

    if zone_count < min_zones:
        raise FishboneParseError(
            f"Jumlah kind=zone ({zone_count}) kurang dari batas minimum ({min_zones})"
        )

    if len(tujuan_nodes) != 1:
        raise FishboneParseError(
            f"Harus ada tepat satu kind=tujuan sebagai goal_node, ditemukan {len(tujuan_nodes)}"
        )
    goal_node_id = tujuan_nodes[0]["id"]

    # 2. Validasi keunikan coordinate node (larangan overlap)
    seen_positions: dict[tuple[float, float], str] = {}
    for n in nodes:
        pos_key = (round(n["pos"][0], 4), round(n["pos"][1], 4))
        if pos_key in seen_positions:
            prev_id = seen_positions[pos_key]
            cid = n["src"]
            raise FishboneParseError(
                f"Dua node berada pada posisi persis sama / overlap {n['pos']}: '{prev_id}' dan '{n['id']}'",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )
        seen_positions[pos_key] = n["id"]

    # 3. Validasi hazard
    if not hazards:
        raise FishboneParseError("Tidak ada hazard (#hazard) yang terdefinisi")
    hazard_ids = {h["id"] for h in hazards}

    # 4. Validasi edges dan generate conflict Aturan 1
    seen_edges: set[tuple[str, str]] = set()
    conflicts: list[dict] = []

    for e in edges:
        cid = e["src"]
        a, b = e["a"], e["b"]

        if a not in nodes_by_id:
            raise FishboneParseError(
                f"Edge menunjuk node a='{a}' yang tidak ada",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )
        if b not in nodes_by_id:
            raise FishboneParseError(
                f"Edge menunjuk node b='{b}' yang tidak ada",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )
        if a == b:
            raise FishboneParseError(
                f"Edge menghubungkan node ke dirinya sendiri / self-loop ({a})",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )

        edge_key = (min(a, b), max(a, b))
        if edge_key in seen_edges:
            raise FishboneParseError(
                f"Pair edge {edge_key} duplicate / ditulis ganda",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )
        seen_edges.add(edge_key)

        is_a_tujuan = nodes_by_id[a]["kind"] == "tujuan"
        is_b_tujuan = nodes_by_id[b]["kind"] == "tujuan"

        if is_a_tujuan and is_b_tujuan:
            raise FishboneParseError(
                f"Edge menghubungkan dua node tujuan ({a} dan {b})",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )

        if (is_a_tujuan or is_b_tujuan) and e["narrow"] == "ya":
            target_tujuan = a if is_a_tujuan else b
            raise FishboneParseError(
                f"Sisi ke tujuan '{target_tujuan}' tidak boleh narrow=ya (tujuan tidak berkonflik)",
                cell_id=cid,
                cell_text=cell_texts.get(cid),
            )

        if e["narrow"] == "ya":
            conflicts.append({"a": a, "b": b, "rule": "R1"})

    # 5. Validasi relasi event dan scenario
    event_ids = {ev["id"] for ev in events}
    for ev in events:
        if "target" in ev:
            target = ev["target"]
            if target not in hazard_ids and target not in nodes_by_id:
                cid = ev["src"]
                raise FishboneParseError(
                    f"Target event '{target}' tidak ditemukan di hazards atau nodes",
                    cell_id=cid,
                    cell_text=cell_texts.get(cid),
                )

    for sc in scenarios:
        for ev_id in sc["events"]:
            if ev_id not in event_ids:
                raise FishboneParseError(
                    f"Scenario '{sc['id']}' merujuk event '{ev_id}' yang tidak terdefinisi"
                )

    return goal_node_id, conflicts


# ==============================================================================
# 6. YAML SERIALIZATION
# ==============================================================================


def dump_scenario_yaml(data: dict) -> str:
    """Format dictionary scenario menjadi teks YAML yang rapi."""
    lines: list[str] = []

    # 1. meta
    m = data["meta"]
    meta_parts = [
        f"case_id: {m['case_id']}",
        f"title: {json.dumps(m['title'])}",
        f"version: {json.dumps(str(m['version']))}",
        f"ref_lat: {m['ref_lat']}",
        f"ref_lon: {m['ref_lon']}",
    ]
    if "source" in m:
        meta_parts.append(f"source: {json.dumps(m['source'])}")
    lines.append("meta: {" + ", ".join(meta_parts) + "}")
    lines.append(f"goal_node: {data['goal_node']}")

    # 2. nodes
    lines.append("nodes:")
    for n in data["nodes"]:
        parts = [
            f"id: {n['id']}",
            f"label: {json.dumps(n['label'])}",
            f"kind: {n['kind']}",
            f"pos: [{n['pos'][0]}, {n['pos'][1]}]",
        ]
        if "group" in n:
            parts.append(f"group: {n['group']}")
        if "people" in n:
            parts.append(f"people: {n['people']}")
        parts.append(f"basis: {n['basis']}")
        parts.append(f"src: {json.dumps(n['src'])}")
        lines.append("  - {" + ", ".join(parts) + "}")

    # 3. edges
    lines.append("edges:")
    for e in data["edges"]:
        parts = [
            f"a: {e['a']}",
            f"b: {e['b']}",
            f"narrow: {e['narrow']}",
        ]
        if "width" in e:
            parts.append(f"width: {e['width']}")
        parts.append(f"basis: {e['basis']}")
        parts.append(f"src: {json.dumps(e['src'])}")
        lines.append("  - {" + ", ".join(parts) + "}")

    # 4. conflict
    lines.append("conflict:")
    for c in data["conflict"]:
        parts = [
            f"a: {c['a']}",
            f"b: {c['b']}",
            f"rule: {c['rule']}",
        ]
        lines.append("  - {" + ", ".join(parts) + "}")

    # 5. hazards
    lines.append("hazards:")
    for h in data["hazards"]:
        parts = [
            f"id: {h['id']}",
            f"pos: [{h['pos'][0]}, {h['pos'][1]}]",
        ]
        if "label" in h:
            parts.append(f"label: {json.dumps(h['label'])}")
        parts.append(f"basis: {h['basis']}")
        parts.append(f"src: {json.dumps(h['src'])}")
        lines.append("  - {" + ", ".join(parts) + "}")

    # 6. events
    lines.append("events:")
    for ev in data["events"]:
        parts = [
            f"id: {ev['id']}",
            f"type: {ev['type']}",
        ]
        if "target" in ev:
            parts.append(f"target: {ev['target']}")
        parts.append(f"step: {ev['step']}")
        if "radius" in ev:
            parts.append(f"radius: {ev['radius']}")
        if "spread" in ev:
            parts.append(f"spread: {ev['spread']}")
        if "rule" in ev:
            parts.append(f"rule: {ev['rule']}")
        parts.append(f"basis: {ev['basis']}")
        parts.append(f"src: {json.dumps(ev['src'])}")
        lines.append("  - {" + ", ".join(parts) + "}")

    # 7. scenarios
    lines.append("scenarios:")
    for sc in data["scenarios"]:
        ev_str = "[" + ", ".join(sc["events"]) + "]"
        parts = [
            f"id: {sc['id']}",
            f"events: {ev_str}",
        ]
        if "radius" in sc:
            parts.append(f"radius: {sc['radius']}")
        lines.append("  - {" + ", ".join(parts) + "}")

    return "\n".join(lines) + "\n"


def write_scenario_yaml(data: dict, out_path: str | Path) -> None:
    """Save dictionary scenario ke file YAML."""
    out_file = Path(out_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(dump_scenario_yaml(data), encoding="utf-8")


# ==============================================================================
# 7. MAIN PARSER & CLI
# ==============================================================================


def parse_fishbone(
    path: str | Path,
    min_zones: int | None = None,
) -> dict:
    """Parse dan validasi diagram fishbone .drawio menjadi dictionary scenario."""
    cells = _extract_cells_from_drawio(path)
    cell_texts = {cid: raw_val for cid, raw_val in cells}
    tag_records = _extract_tag_records(cells)

    meta_dict: dict | None = None
    nodes_list: list[dict] = []
    edges_list: list[dict] = []
    rules_list: list[dict] = []
    hazards_list: list[dict] = []
    events_list: list[dict] = []
    scenarios_list: list[dict] = []
    defined_ids: dict[str, tuple[str, str]] = {}

    for cid, raw_val, tag, attrs in tag_records:
        if tag == "meta":
            meta_dict = _parse_meta_tag(attrs, cid, raw_val)
        elif tag == "node":
            nodes_list.append(_parse_node_tag(attrs, cid, raw_val, defined_ids))
        elif tag == "edge":
            edges_list.append(_parse_edge_tag(attrs, cid, raw_val))
        elif tag == "rule":
            rules_list.append(_parse_rule_tag(attrs, cid, raw_val))
        elif tag == "hazard":
            hazards_list.append(_parse_hazard_tag(attrs, cid, raw_val, defined_ids))
        elif tag == "event":
            events_list.append(_parse_event_tag(attrs, cid, raw_val, defined_ids))
        elif tag == "scenario":
            scenarios_list.append(_parse_scenario_tag(attrs, cid, raw_val, defined_ids))

    if min_zones is None:
        min_zones = 1 if (meta_dict and meta_dict.get("case_id") == "mini") else 20

    goal_node_id, conflict_list = _validate_global_constraints(
        meta=meta_dict,
        nodes=nodes_list,
        edges=edges_list,
        hazards=hazards_list,
        events=events_list,
        scenarios=scenarios_list,
        min_zones=min_zones,
        cell_texts=cell_texts,
    )

    return {
        "meta": meta_dict,
        "goal_node": goal_node_id,
        "nodes": nodes_list,
        "edges": edges_list,
        "conflict": conflict_list,
        "hazards": hazards_list,
        "events": events_list,
        "scenarios": scenarios_list,
    }


def main() -> None:
    """CLI runner untuk fishbone_parser."""
    parser = argparse.ArgumentParser(
        description="Convert diagram fishbone .drawio menjadi YAML scenario."
    )
    parser.add_argument("input", help="Path file input (.drawio)")
    parser.add_argument("output", help="Path file output (.yaml)")
    parser.add_argument(
        "--min-zones",
        type=int,
        default=None,
        help="Batas minimum node zona (default: 20, atau 1 bila case_id=mini)",
    )

    args = parser.parse_args()

    try:
        data = parse_fishbone(args.input, min_zones=args.min_zones)
        write_scenario_yaml(data, args.output)
        print(f"Berhasil generate YAML: {args.output}")
    except (FishboneParseError, FileNotFoundError) as err:
        print(f"Error: {err}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
