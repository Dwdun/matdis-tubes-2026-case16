"""Antarmuka bersama untuk algoritma pewarnaan graf.

Semua algoritma menerima graf konflik sebagai adjacency dictionary:
``adj[u]`` berisi himpunan simpul yang berkonflik dengan ``u``.
Nilai warna berupa bilangan bulat positif; warna yang sama berarti sesi
(atau gelombang evakuasi) yang sama.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Mapping, Sequence
from typing import AbstractSet

Adjacency = Mapping[str, AbstractSet[str]]
Coloring = Mapping[str, int]


class ColoringAlgorithm(ABC):
    """Kontrak dasar yang harus dipenuhi Greedy dan DSATUR."""

    name: str = "unnamed"

    @abstractmethod
    def color(self, adj: Adjacency, order: Sequence[str]) -> dict[str, int]:
        """Warnai seluruh simpul pada ``adj`` dan kembalikan peta simpul-warna.

        ``order`` adalah urutan simpul yang disediakan pemanggil. Algoritma
        yang mempunyai aturan urutan sendiri boleh menerapkan aturan tersebut.
        """

    @abstractmethod
    def recolor(
        self,
        adj: Adjacency,
        colors: Coloring,
        uncolored: Sequence[str],
    ) -> dict[str, int]:
        """Warnai hanya simpul ``uncolored`` dengan mempertahankan warna lain.

        Implementasi mengembalikan peta warna lengkap (warna lama ditambah
        warna baru). Simpul di luar ``uncolored`` tidak boleh diubah warnanya.
        """


def is_valid(adj: Adjacency, colors: Coloring) -> bool:
    """Periksa apakah tidak ada dua ujung sisi konflik yang berwarna sama.

    Pewarnaan parsial diperbolehkan: sisi diabaikan bila salah satu ujungnya
    belum ada di ``colors``. Pemeriksaan dilakukan untuk setiap sisi tanpa
    bergantung pada apakah adjacency disimpan satu atau dua arah.
    """

    for node, neighbors in adj.items():
        if node not in colors:
            continue
        node_color = colors[node]
        for neighbor in neighbors:
            if neighbor in colors and colors[neighbor] == node_color:
                return False
    return True
