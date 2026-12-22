"""A small generator for unique-solution puzzles, used when the Kaggle file is not on disk"""
from __future__ import annotations

import random

from .grid import PEERS


def count_solutions(grid: list[int], limit: int = 2) -> int:
    g = list(grid)
    count = 0

    def search() -> bool:
        nonlocal count
        best, best_cands = -1, None
        for c in range(81):
            if g[c]:
                continue
            cands = [d for d in range(1, 10) if all(g[p] != d for p in PEERS[c])]
            if not cands:
                return False
            if best_cands is None or len(cands) < len(best_cands):
                best, best_cands = c, cands
                if len(cands) == 1:
                    break
        if best_cands is None:
            count += 1
            return count >= limit
        for d in best_cands:
            g[best] = d
            if search():
                return True
        g[best] = 0
        return False

    search()
    return count


def full_grid(rng: random.Random) -> list[int]:
    g = [0] * 81

    def fill(i: int) -> bool:
        if i == 81:
            return True
        digits = list(range(1, 10))
        rng.shuffle(digits)
        for d in digits:
            if all(g[p] != d for p in PEERS[i]):
                g[i] = d
                if fill(i + 1):
                    return True
        g[i] = 0
        return False

    fill(0)
    return g


def make_puzzle(rng: random.Random) -> tuple[list[int], list[int]]:
    """removes clues in random order while the solution stays unique"""
    solution = full_grid(rng)
    grid = list(solution)
    order = list(range(81))
    rng.shuffle(order)
    for c in order:
        keep = grid[c]
        grid[c] = 0
        if count_solutions(grid) != 1:
            grid[c] = keep
    return grid, solution
