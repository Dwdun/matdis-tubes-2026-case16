"""Model graf konflik tak berarah dan penambahan konflik akibat event radius."""

from __future__ import annotations

from itertools import combinations
from math import hypot
from typing import Any


Adjacency = dict[str, set[str]]
Position = tuple[float, float]


class ConflictModel:
    """Representasi zona, posisi, konflik awal, hazard, dan skenario terpilih."""

    def __init__(
        self,
        zones: list[str],
        pos: dict[str, Position],
        initial_conflicts: list[tuple[str, str]],
        hazards: dict[str, Position],
        scenario_id: str,
        scenario: dict[str, Any],
    ) -> None:
        self.zones = list(zones)
        self.pos = dict(pos)
        self._initial_conflicts = list(initial_conflicts)
        self._hazards = dict(hazards)
        self.scenario_id = scenario_id
        self.scenario = dict(scenario)

    @classmethod
    def from_dict(cls, scenario: dict, scenario_id: str) -> "ConflictModel":
        """Buat model dari dict hasil ``yaml.safe_load`` dan ID skenario.

        Hanya node ``kind: zone`` yang diwarnai. Node tujuan dan hazard tidak
        dimasukkan ke daftar zona.
        """

        if not isinstance(scenario, dict):
            raise TypeError("Skenario harus berupa dictionary")

        nodes = scenario.get("nodes", [])
        zones: list[str] = []
        pos: dict[str, Position] = {}
        all_zone_ids: set[str] = set()

        for node in nodes:
            if node.get("kind") != "zone":
                continue
            node_id = str(node["id"])
            coordinates = node.get("pos")
            if not isinstance(coordinates, (list, tuple)) or len(coordinates) != 2:
                raise ValueError(f"Posisi zona {node_id} harus berupa [x, y]")
            if node_id in all_zone_ids:
                raise ValueError(f"ID zona ganda: {node_id}")
            all_zone_ids.add(node_id)
            zones.append(node_id)
            pos[node_id] = (float(coordinates[0]), float(coordinates[1]))

        if not zones:
            raise ValueError("Skenario tidak memiliki node dengan kind 'zone'")

        initial_conflicts: list[tuple[str, str]] = []
        seen_pairs: set[frozenset[str]] = set()
        for edge in scenario.get("conflict", []):
            a, b = str(edge["a"]), str(edge["b"])
            if a == b:
                raise ValueError(f"Konflik tidak boleh berupa self-loop: {a}")
            if a not in all_zone_ids or b not in all_zone_ids:
                raise ValueError(f"Konflik harus menghubungkan dua zona: {a}, {b}")
            pair = frozenset((a, b))
            if pair in seen_pairs:
                continue
            seen_pairs.add(pair)
            initial_conflicts.append((a, b))

        hazards: dict[str, Position] = {}
        for hazard in scenario.get("hazards", []):
            hazard_id = str(hazard["id"])
            coordinates = hazard.get("pos")
            if not isinstance(coordinates, (list, tuple)) or len(coordinates) != 2:
                raise ValueError(f"Posisi hazard {hazard_id} harus berupa [x, y]")
            hazards[hazard_id] = (float(coordinates[0]), float(coordinates[1]))

        if not hazards:
            raise ValueError("Skenario tidak memiliki hazard")

        selected = next(
            (item for item in scenario.get("scenarios", []) if str(item.get("id")) == scenario_id),
            None,
        )
        if selected is None:
            known = [str(item.get("id")) for item in scenario.get("scenarios", [])]
            raise ValueError(
                f"Skenario '{scenario_id}' tidak ditemukan. Pilihan: {', '.join(known)}"
            )

        return cls(zones, pos, initial_conflicts, hazards, scenario_id, selected)

    def initial_adj(self) -> Adjacency:
        """Kembalikan graf awal yang hanya berisi konflik dari Aturan 1."""

        adj: Adjacency = {zone: set() for zone in self.zones}
        for a, b in self._initial_conflicts:
            adj[a].add(b)
            adj[b].add(a)
        return adj

    def apply_event(self, adj: Adjacency, event: dict) -> list[tuple[str, str]]:
        """Terapkan ``hazard_disturbed`` dan tambahkan clique dalam radius.

        ``adj`` dimutasi secara in-place. Nilai kembali hanya memuat sisi baru,
        sekali per pasangan dan dengan urutan zona mengikuti YAML.
        """

        if not isinstance(event, dict):
            raise TypeError("Event harus berupa dictionary")
        event_type = event.get("type")
        if event_type != "hazard_disturbed":
            raise NotImplementedError(f"Jenis event belum didukung: {event_type}")

        hazard_id = str(event.get("target", ""))
        if hazard_id not in self._hazards:
            raise ValueError(f"Hazard event tidak ditemukan: {hazard_id}")
        try:
            radius = float(event["radius"])
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError("Event hazard_disturbed harus memiliki radius numerik") from exc
        if radius < 0:
            raise ValueError("Radius event tidak boleh negatif")

        # Pastikan simpul zona tersedia sebagai key dan adjacency tetap simetris.
        for zone in self.zones:
            adj.setdefault(zone, set())

        hx, hy = self._hazards[hazard_id]
        affected = [
            zone
            for zone in self.zones
            if hypot(self.pos[zone][0] - hx, self.pos[zone][1] - hy) <= radius
        ]

        added: list[tuple[str, str]] = []
        for a, b in combinations(affected, 2):
            already_exists = b in adj[a] or a in adj[b]
            if already_exists:
                # Pulihkan simetri jika adjacency masukan hanya satu arah.
                adj[a].add(b)
                adj[b].add(a)
                continue
            adj[a].add(b)
            adj[b].add(a)
            added.append((a, b))

        return added

    def distance_to_hazard(self, zone_id: str) -> float:
        """Jarak Euclid zona ke hazard terdekat, dalam meter."""

        if zone_id not in self.pos:
            raise KeyError(f"Zona tidak ditemukan: {zone_id}")
        if not self._hazards:
            raise ValueError("Tidak ada hazard untuk menghitung jarak")

        x, y = self.pos[zone_id]
        return min(hypot(x - hx, y - hy) for hx, hy in self._hazards.values())
