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


def _decide(
    node: str,
    adj: Adjacency,
    colors: dict[str, int],
) -> dict:
    """Warnai satu simpul pada ``colors`` dan kembalikan catatan keputusannya."""

    colored_neighbors = {
        neighbor: colors[neighbor]
        for neighbor in sorted(adj.get(node, ()))
        if neighbor in colors
    }
    chosen = _smallest_available_color(node, adj, colors)
    colors[node] = chosen

    return {
        "node": node,
        "colored_neighbors": colored_neighbors,
        "forbidden_colors": sorted(set(colored_neighbors.values())),
        "chosen_color": chosen,
    }


class GreedyColoring(ColoringAlgorithm):
    """Algoritma Greedy dengan urutan simpul berdasarkan ID menaik."""

    name = "greedy"

    def color_with_trace(
        self,
        adj: Adjacency,
        order: Sequence[str] = (),
    ) -> tuple[dict[str, int], list[dict]]:
        """Seperti ``color``, sekaligus mencatat keputusan tiap simpul."""

        nodes = sorted(_all_nodes(adj, order))
        colors: dict[str, int] = {}
        trace: list[dict] = []

        for node in nodes:
            trace.append(_decide(node, adj, colors))

        return colors, trace

    def color(
        self,
        adj: Adjacency,
        order: Sequence[str],
    ) -> dict[str, int]:
        """Mewarnai semua simpul dengan algoritma Greedy."""

        colors, _trace = self.color_with_trace(adj, order)
        return colors

    def recolor_with_trace(
        self,
        adj: Adjacency,
        colors: Coloring,
        uncolored: Sequence[str],
    ) -> tuple[dict[str, int], list[dict]]:
        """Seperti ``recolor``, sekaligus mencatat keputusan tiap simpul."""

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
        trace: list[dict] = []

        for node in sorted(targets):
            trace.append(_decide(node, adj, result))

        return result, trace

    def recolor(
        self,
        adj: Adjacency,
        colors: Coloring,
        uncolored: Sequence[str],
    ) -> dict[str, int]:
        """Mewarnai ulang simpul tertentu tanpa mengubah warna lainnya."""

        result, _trace = self.recolor_with_trace(adj, colors, uncolored)
        return result