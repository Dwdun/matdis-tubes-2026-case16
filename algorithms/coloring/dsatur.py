"""Algoritma DSATUR dan pewarnaan ulang lokalnya."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import AbstractSet
from itertools import count

from core.coloring_base import Adjacency, Coloring, ColoringAlgorithm


def _all_nodes(adj: Adjacency, extra_nodes: Sequence[str] = ()) -> set[str]:
    """Ambil semua simpul, termasuk tetangga yang tidak menjadi key adjacency."""

    nodes = set(adj)
    nodes.update(extra_nodes)
    for neighbors in adj.values():
        nodes.update(neighbors)
    return nodes


def _saturation(node: str, adj: Adjacency, colors: Mapping[str, int]) -> int:
    """Jumlah warna berbeda yang sudah dipakai tetangga node."""

    return len({colors[n] for n in adj.get(node, ()) if n in colors})


def _remaining_degree(node: str, adj: Adjacency, uncolored: AbstractSet[str]) -> int:
    """Derajat node pada subgraf yang simpulnya belum diwarnai."""

    return sum(1 for neighbor in adj.get(node, ()) if neighbor in uncolored)


def _choose_dsatur_node(
    adj: Adjacency,
    colors: Mapping[str, int],
    uncolored: set[str],
) -> str:
    """Pilih saturasi terbesar, derajat sisa terbesar, lalu ID terkecil."""

    if not uncolored:
        raise ValueError("Tidak ada simpul yang belum diwarnai")

    return min(
        uncolored,
        key=lambda node: (
            -_saturation(node, adj, colors),
            -_remaining_degree(node, adj, uncolored),
            node,
        ),
    )


def _smallest_available_color(
    node: str,
    adj: Adjacency,
    colors: Mapping[str, int],
) -> int:
    """Ambil bilangan bulat positif terkecil yang belum dipakai tetangga."""

    forbidden = {colors[n] for n in adj.get(node, ()) if n in colors}
    return next(color for color in count(1) if color not in forbidden)


class DSATUR(ColoringAlgorithm):
    """Pewarnaan dengan urutan berdasarkan degree of saturation.

    ``order`` tetap diterima agar antarmuka sama dengan Greedy. Pada DSATUR,
    prioritas pemilihan ditentukan oleh aturan saturasi/derajat/ID yang
    disepakati, bukan urutan masukan.
    """

    name = "dsatur"

    def color(self, adj: Adjacency, order: Sequence[str]) -> dict[str, int]:
        nodes = _all_nodes(adj, order)
        uncolored = set(nodes)
        colors: dict[str, int] = {}

        while uncolored:
            node = _choose_dsatur_node(adj, colors, uncolored)
            colors[node] = _smallest_available_color(node, adj, colors)
            uncolored.remove(node)

        return colors

    def recolor(
        self,
        adj: Adjacency,
        colors: Coloring,
        uncolored: Sequence[str],
    ) -> dict[str, int]:
        targets = set(uncolored)
        graph_nodes = _all_nodes(adj)
        unknown = targets - graph_nodes
        if unknown:
            raise ValueError(
                "Simpul untuk recolor tidak ada di graf: " + ", ".join(sorted(unknown))
            )

        # Warna simpul di luar targets dipertahankan persis seperti semula.
        result = {node: color for node, color in colors.items() if node not in targets}
        remaining = set(targets)

        while remaining:
            node = _choose_dsatur_node(adj, result, remaining)
            result[node] = _smallest_available_color(node, adj, result)
            remaining.remove(node)

        return result

