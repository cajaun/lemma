"""Cells, units and candidates for a 9x9 grid stored as 81 ints, 0 for empty"""
from __future__ import annotations

import re

DIGITS = range(1, 10)


def row_of(cell: int) -> int:
    return cell // 9


def col_of(cell: int) -> int:
    return cell % 9


def box_of(cell: int) -> int:
    return (cell // 27) * 3 + (cell % 9) // 3


def cell_name(cell: int) -> str:
    return f"r{cell // 9 + 1}c{cell % 9 + 1}"


_CELL = re.compile(r"\s*r\s*([1-9])\s*c\s*([1-9])\s*$", re.I)


def parse_cell(text) -> int:
    """r3c5 style, 1-indexed"""
    if not isinstance(text, str):
        raise ValueError(f"cell must be a string like r3c5, got {text!r}")
    m = _CELL.match(text)
    if not m:
        raise ValueError(f"bad cell {text!r}")
    return (int(m.group(1)) - 1) * 9 + int(m.group(2)) - 1


# units are named "row 1".."row 9", "col 1".."col 9", "box 1".."box 9" with boxes counted left to right, top to bottom
UNITS: dict[str, list[int]] = {}
for _i in range(9):
    UNITS[f"row {_i + 1}"] = [_i * 9 + c for c in range(9)]
    UNITS[f"col {_i + 1}"] = [r * 9 + _i for r in range(9)]
    UNITS[f"box {_i + 1}"] = [((_i // 3) * 3 + k // 3) * 9 + (_i % 3) * 3 + k % 3 for k in range(9)]

UNIT_LIST = list(UNITS.values())
CELL_UNITS = [[name for name, cells in UNITS.items() if c in cells] for c in range(81)]
PEERS = [sorted({p for name in CELL_UNITS[c] for p in UNITS[name]} - {c}) for c in range(81)]

_UNIT = re.compile(r"\s*(row|r|column|col|c|box|block|b)\s*([1-9])\s*$", re.I)
_KIND = {"row": "row", "r": "row", "column": "col", "col": "col", "c": "col", "box": "box", "block": "box", "b": "box"}


def parse_unit(text) -> str:
    if not isinstance(text, str):
        raise ValueError(f"unit must be a string like 'row 3', got {text!r}")
    m = _UNIT.match(text)
    if not m:
        raise ValueError(f"bad unit {text!r}")
    return f"{_KIND[m.group(1).lower()]} {m.group(2)}"


def parse_grid(text: str) -> list[int]:
    """81 characters with 0 or . for empty, other whitespace ignored"""
    chars = [ch for ch in text if ch in "0123456789."]
    if len(chars) != 81:
        raise ValueError(f"grid needs 81 cells, got {len(chars)}")
    return [0 if ch in "0." else int(ch) for ch in chars]


def grid_string(grid: list[int]) -> str:
    return "".join(str(v) for v in grid)


def render_grid(grid: list[int]) -> str:
    """the board as the models see it: 9 lines, dots for empty, bars between boxes"""
    lines = []
    for r in range(9):
        if r and r % 3 == 0:
            lines.append("------+-------+------")
        row = [str(grid[r * 9 + c]) if grid[r * 9 + c] else "." for c in range(9)]
        lines.append(" | ".join(" ".join(row[i:i + 3]) for i in (0, 3, 6)))
    return "\n".join(lines)


class State:
    """a grid plus candidate eliminations made so far"""

    def __init__(self, grid: list[int], eliminated: set[tuple[int, int]] | None = None):
        self.grid = list(grid)
        self.eliminated = set(eliminated or ())

    def copy(self) -> "State":
        return State(self.grid, self.eliminated)

    def candidates(self, cell: int) -> set[int]:
        if self.grid[cell]:
            return set()
        taken = {self.grid[p] for p in PEERS[cell]}
        return {d for d in DIGITS if d not in taken and (cell, d) not in self.eliminated}

    def placed_in(self, unit: str, digit: int) -> bool:
        return any(self.grid[c] == digit for c in UNITS[unit])
