
"""Algoritma Greedy untuk pewarnaan graf konflik."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from itertools import count

from core.coloring_base import (
    Adjacency,
    Coloring,
    ColoringAlgorithm,
)


def _all_nodes(
    adj: Adjacency,
    extra_nodes: Sequence[str] = (),
) -> set[str]:
    """Mengambil semua simpul dalam graf."""

    nodes = set(adj)
    nodes.update(extra_nodes)

    for neighbors in adj.values():
        nodes.update(neighbors)

    return nodes


def _smallest_available_color(
    node: str,
    adj: Adjacency,
    colors: Mapping[str, int],
) -> int:
    """Memilih warna positif terkecil yang belum digunakan tetangga."""

    forbidden = {
        colors[neighbor]
        for neighbor in adj.get(node, ())
        if neighbor in colors
    }

    return next(
        color
        for color in count(1)
        if color not in forbidden
    )


class GreedyColoring(ColoringAlgorithm):
    """Algoritma Greedy dengan urutan simpul berdasarkan ID menaik."""

    name = "greedy"

    def color(
        self,
        adj: Adjacency,
        order: Sequence[str],
    ) -> dict[str, int]:
        """Mewarnai semua simpul dengan algoritma Greedy."""

        nodes = sorted(_all_nodes(adj, order))
        colors: dict[str, int] = {}

        for node in nodes:
            colors[node] = _smallest_available_color(
                node,
                adj,
                colors,
            )

        return colors

    def recolor(
        self,
        adj: Adjacency,
        colors: Coloring,
        uncolored: Sequence[str],
    ) -> dict[str, int]:
        """Mewarnai ulang simpul tertentu tanpa mengubah warna lainnya."""

        targets = set(uncolored)
        graph_nodes = _all_nodes(adj)

        unknown = targets - graph_nodes

        if unknown:
            raise ValueError(
                "Simpul tidak ditemukan dalam graf: "
                + ", ".join(sorted(unknown))
            )

        result = {
            node: color
            for node, color in colors.items()
            if node not in targets
        }

        for node in sorted(targets):
            result[node] = _smallest_available_color(
                node,
                adj,
                result,
            )

        return result
