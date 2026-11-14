"""Pemuat skenario YAML: conflict, hazards, edge dua arah, goal_node (tempat berlindung)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any
import yaml


class ScenarioLoadError(ValueError):
    """Error saat memuat atau memvalidasi berkas skenario YAML."""
    pass


@dataclass
class ScenarioData:
    """Objek data skenario lengkap yang dimuat dari berkas YAML."""

    meta: dict[str, Any]
    goal_node: str
    zones: list[str]
    nodes: dict[str, dict[str, Any]]
    edges: dict[str, set[str]]
    conflict: dict[str, set[str]]
    hazards: dict[str, dict[str, Any]]
    events: dict[int, list[dict[str, Any]]]
    events_by_id: dict[str, dict[str, Any]]
    scenarios: dict[str, dict[str, Any]]
    raw: dict[str, Any]

    @property
    def pos(self) -> dict[str, tuple[float, float]]:
        """Dictionary koordinat (x, y) untuk seluruh node."""
        res: dict[str, tuple[float, float]] = {}
        for nid, node in self.nodes.items():
            p = node.get("pos")
            if isinstance(p, (list, tuple)) and len(p) == 2:
                res[nid] = (float(p[0]), float(p[1]))
        return res

    @property
    def zone_pos(self) -> dict[str, tuple[float, float]]:
        """Dictionary koordinat (x, y) khusus untuk node zona evakuasi."""
        all_pos = self.pos
        return {zid: all_pos[zid] for zid in self.zones if zid in all_pos}

    @property
    def hazard_pos(self) -> dict[str, tuple[float, float]]:
        """Dictionary koordinat (x, y) untuk hazard / sarang."""
        res: dict[str, tuple[float, float]] = {}
        for hid, hazard in self.hazards.items():
            p = hazard.get("pos")
            if isinstance(p, (list, tuple)) and len(p) == 2:
                res[hid] = (float(p[0]), float(p[1]))
        return res

    def get_conflict_edges(self) -> list[tuple[str, str]]:
        """Mengembalikan daftar pasangan sisi konflik unik (u, v) dengan u < v."""
        pairs: set[tuple[str, str]] = set()
        for u, neighbors in self.conflict.items():
            for v in neighbors:
                pairs.add((min(u, v), max(u, v)))
        return sorted(pairs)

    def get_physical_edges(self) -> list[tuple[str, str]]:
        """Mengembalikan daftar pasangan sisi jalur fisik unik (u, v) dengan u < v."""
        pairs: set[tuple[str, str]] = set()
        for u, neighbors in self.edges.items():
            for v in neighbors:
                pairs.add((min(u, v), max(u, v)))
        return sorted(pairs)

    def get_scenario(self, scenario_id: str) -> dict[str, Any]:
        """Mengambil konfigurasi skenario tertentu berdasarkan ID (misal 'S0', 'S1')."""
        if scenario_id not in self.scenarios:
            known = ", ".join(sorted(self.scenarios.keys()))
            raise KeyError(f"Skenario '{scenario_id}' tidak ditemukan. Pilihan: {known}")
        return self.scenarios[scenario_id]


def load_scenario(path: str | Path) -> ScenarioData:
    """Membaca file YAML skenario dan mengembalikan objek ScenarioData terstruktur.

    Memvalidasi integritas data:
    - Keberadaan file dan format YAML.
    - Kunci-kunci wajib skenario.
    - Tepat satu node tujuan (goal_node).
    - Keberadaan hazard dan zona.
    - Sisi jalur fisik dan konflik disimpan dua arah (tak berarah).
    - Konsistensi referensi (event -> hazard, scenario -> event, edge/conflict -> nodes).
    """
    file_path = Path(path)
    if not file_path.is_file():
        raise FileNotFoundError(f"File skenario tidak ditemukan: {file_path}")

    try:
        with file_path.open("r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
    except yaml.YAMLError as err:
        raise ScenarioLoadError(f"Gagal parse file YAML '{file_path}': {err}")

    if not isinstance(data, dict):
        raise ScenarioLoadError(f"Root data skenario harus berupa mapping/dictionary, didapat {type(data)}")

    # 1. Validasi kunci wajib
    required_keys = (
        "meta",
        "goal_node",
        "nodes",
        "edges",
        "conflict",
        "hazards",
        "events",
        "scenarios",
    )
    for req in required_keys:
        if req not in data:
            raise ScenarioLoadError(f"Kunci wajib '{req}' tidak ditemukan dalam skenario")

    meta = data["meta"]
    if not isinstance(meta, dict):
        raise ScenarioLoadError(f"Bagian 'meta' harus berupa dictionary, didapat {type(meta)}")

    # 2. Parsing dan validasi nodes
    raw_nodes = data["nodes"]
    if not isinstance(raw_nodes, list):
        raise ScenarioLoadError(f"Bagian 'nodes' harus berupa list, didapat {type(raw_nodes)}")

    nodes_dict: dict[str, dict[str, Any]] = {}
    zones: list[str] = []
    tujuan_nodes: list[str] = []

    for n in raw_nodes:
        if not isinstance(n, dict):
            raise ScenarioLoadError(f"Elemen node harus berupa dictionary: {n}")
        if "id" not in n or "kind" not in n:
            raise ScenarioLoadError(f"Node tidak memiliki atribut 'id' atau 'kind': {n}")

        nid = str(n["id"])
        if nid in nodes_dict:
            raise ScenarioLoadError(f"ID node duplicate: '{nid}'")
        nodes_dict[nid] = n

        kind = n["kind"]
        if kind == "zone":
            zones.append(nid)
        elif kind == "tujuan":
            tujuan_nodes.append(nid)

    if not zones:
        raise ScenarioLoadError("Skenario tidak memuat satu pun node dengan kind='zone'")

    # 3. Validasi goal_node
    if len(tujuan_nodes) != 1:
        raise ScenarioLoadError(
            f"Harus ada tepat satu node kind='tujuan', ditemukan {len(tujuan_nodes)}: {tujuan_nodes}"
        )
    expected_goal = tujuan_nodes[0]
    declared_goal = str(data["goal_node"])
    if declared_goal != expected_goal:
        raise ScenarioLoadError(
            f"Nilai 'goal_node' ('{declared_goal}') tidak cocok dengan node tujuan yang ada ('{expected_goal}')"
        )

    # 4. Parsing dan validasi hazards
    raw_hazards = data["hazards"]
    if not isinstance(raw_hazards, list):
        raise ScenarioLoadError(f"Bagian 'hazards' harus berupa list, didapat {type(raw_hazards)}")
    if not raw_hazards:
        raise ScenarioLoadError("Skenario harus memuat sekurangnya satu hazard")

    hazards_dict: dict[str, dict[str, Any]] = {}
    for h in raw_hazards:
        if not isinstance(h, dict) or "id" not in h:
            raise ScenarioLoadError(f"Elemen hazard tidak valid: {h}")
        hid = str(h["id"])
        if hid in hazards_dict:
            raise ScenarioLoadError(f"ID hazard duplicate: '{hid}'")
        hazards_dict[hid] = h

    # 5. Parsing edges (jalur fisik, tak berarah disimpan dua arah)
    raw_edges = data["edges"]
    if not isinstance(raw_edges, list):
        raise ScenarioLoadError(f"Bagian 'edges' harus berupa list, didapat {type(raw_edges)}")

    edges_adj: dict[str, set[str]] = {nid: set() for nid in nodes_dict}
    for e in raw_edges:
        if not isinstance(e, dict) or "a" not in e or "b" not in e:
            raise ScenarioLoadError(f"Elemen edge tidak valid: {e}")
        a, b = str(e["a"]), str(e["b"])
        if a not in nodes_dict:
            raise ScenarioLoadError(f"Edge merujuk node a='{a}' yang tidak ada dalam daftar nodes")
        if b not in nodes_dict:
            raise ScenarioLoadError(f"Edge merujuk node b='{b}' yang tidak ada dalam daftar nodes")
        if a == b:
            raise ScenarioLoadError(f"Edge tidak boleh self-loop: {a}")
        edges_adj[a].add(b)
        edges_adj[b].add(a)

    # 6. Parsing conflict (sisi konflik Aturan 1, disimpan dua arah)
    raw_conflicts = data["conflict"]
    if not isinstance(raw_conflicts, list):
        raise ScenarioLoadError(f"Bagian 'conflict' harus berupa list, didapat {type(raw_conflicts)}")

    conflict_adj: dict[str, set[str]] = {zid: set() for zid in zones}
    for c in raw_conflicts:
        if not isinstance(c, dict) or "a" not in c or "b" not in c:
            raise ScenarioLoadError(f"Elemen conflict tidak valid: {c}")
        a, b = str(c["a"]), str(c["b"])
        if a not in conflict_adj:
            raise ScenarioLoadError(f"Conflict merujuk zona a='{a}' yang tidak terdaftar sebagai zone")
        if b not in conflict_adj:
            raise ScenarioLoadError(f"Conflict merujuk zona b='{b}' yang tidak terdaftar sebagai zone")
        if a == b:
            raise ScenarioLoadError(f"Conflict tidak boleh self-loop: {a}")
        conflict_adj[a].add(b)
        conflict_adj[b].add(a)

    # 7. Parsing events (disimpan per step & by id)
    raw_events = data["events"]
    if not isinstance(raw_events, list):
        raise ScenarioLoadError(f"Bagian 'events' harus berupa list, didapat {type(raw_events)}")

    events_by_id: dict[str, dict[str, Any]] = {}
    events_by_step: dict[int, list[dict[str, Any]]] = {}

    for ev in raw_events:
        if not isinstance(ev, dict) or "id" not in ev or "step" not in ev:
            raise ScenarioLoadError(f"Elemen event tidak valid: {ev}")
        eid = str(ev["id"])
        if eid in events_by_id:
            raise ScenarioLoadError(f"ID event duplicate: '{eid}'")

        try:
            step_val = int(ev["step"])
        except (ValueError, TypeError):
            raise ScenarioLoadError(f"Step pada event '{eid}' harus berupa integer: {ev['step']}")

        target = ev.get("target")
        if target and str(target) not in hazards_dict and str(target) not in nodes_dict:
            raise ScenarioLoadError(
                f"Target '{target}' pada event '{eid}' tidak ditemukan di hazards atau nodes"
            )

        events_by_id[eid] = ev
        events_by_step.setdefault(step_val, []).append(ev)

    # 8. Parsing scenarios
    raw_scenarios = data["scenarios"]
    if not isinstance(raw_scenarios, list):
        raise ScenarioLoadError(f"Bagian 'scenarios' harus berupa list, didapat {type(raw_scenarios)}")

    scenarios_dict: dict[str, dict[str, Any]] = {}
    for sc in raw_scenarios:
        if not isinstance(sc, dict) or "id" not in sc:
            raise ScenarioLoadError(f"Elemen scenario tidak valid: {sc}")
        sid = str(sc["id"])
        if sid in scenarios_dict:
            raise ScenarioLoadError(f"ID scenario duplicate: '{sid}'")

        sc_events = sc.get("events", [])
        if not isinstance(sc_events, list):
            raise ScenarioLoadError(f"Atribut 'events' pada scenario '{sid}' harus berupa list")

        for ref_ev in sc_events:
            if str(ref_ev) not in events_by_id:
                raise ScenarioLoadError(
                    f"Scenario '{sid}' merujuk event '{ref_ev}' yang tidak terdaftar di daftar events"
                )

        scenarios_dict[sid] = sc

    return ScenarioData(
        meta=meta,
        goal_node=declared_goal,
        zones=zones,
        nodes=nodes_dict,
        edges=edges_adj,
        conflict=conflict_adj,
        hazards=hazards_dict,
        events=events_by_step,
        events_by_id=events_by_id,
        scenarios=scenarios_dict,
        raw=data,
    )
