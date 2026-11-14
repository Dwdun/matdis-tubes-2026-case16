"""Registri algoritma pewarnaan berdasarkan nama.

Kelas bawaan dimuat secara malas (lazy), supaya modul Greedy milik Orang 4
boleh diselesaikan terpisah tanpa membuat impor DSATUR ikut gagal, dan
sebaliknya.
"""

from __future__ import annotations

from importlib import import_module
from typing import Type

from core.coloring_base import ColoringAlgorithm

# Nama kelas merupakan kontrak integrasi antarangggota:
# Orang 4 menyediakan GreedyColoring, Orang 3 menyediakan DSATUR.
_BUILTIN_CLASSES: dict[str, tuple[str, str]] = {
    "greedy": ("algorithms.coloring.greedy_coloring", "GreedyColoring"),
    "dsatur": ("algorithms.coloring.dsatur", "DSATUR"),
}
_REGISTRY: dict[str, Type[ColoringAlgorithm]] = {}


def register_algorithm(
    name: str,
    algorithm_class: Type[ColoringAlgorithm],
    *,
    replace: bool = False,
) -> None:
    """Daftarkan kelas algoritma dengan nama yang tidak peka huruf besar-kecil."""

    key = name.strip().lower()
    if not key:
        raise ValueError("Nama algoritma tidak boleh kosong")
    if not isinstance(algorithm_class, type) or not issubclass(
        algorithm_class, ColoringAlgorithm
    ):
        raise TypeError("Kelas algoritma harus merupakan turunan ColoringAlgorithm")
    if key in _REGISTRY and not replace:
        raise ValueError(f"Algoritma '{key}' sudah terdaftar")
    _REGISTRY[key] = algorithm_class


def get_algorithm(name: str) -> ColoringAlgorithm:
    """Buat instance algoritma berdasarkan nama, misalnya ``'dsatur'``.

    Untuk algoritma bawaan, kelas diimpor ketika pertama kali diminta.
    ``ImportError`` dan ``AttributeError`` sengaja diteruskan agar modul yang
    belum diselesaikan memberi pesan yang jelas saat integrasi.
    """

    key = name.strip().lower()
    if not key:
        raise ValueError("Nama algoritma tidak boleh kosong")

    algorithm_class = _REGISTRY.get(key)
    if algorithm_class is None and key in _BUILTIN_CLASSES:
        module_name, class_name = _BUILTIN_CLASSES[key]
        module = import_module(module_name)
        algorithm_class = getattr(module, class_name)
        register_algorithm(key, algorithm_class)

    if algorithm_class is None:
        known = sorted(set(_BUILTIN_CLASSES) | set(_REGISTRY))
        raise KeyError(f"Algoritma '{key}' tidak dikenal. Pilihan: {', '.join(known)}")

    return algorithm_class()


def available_algorithms() -> tuple[str, ...]:
    """Kembalikan nama algoritma bawaan dan algoritma yang sudah didaftarkan."""

    return tuple(sorted(set(_BUILTIN_CLASSES) | set(_REGISTRY)))
