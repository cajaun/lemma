"""The prompt and output schema the models get, in the two orders the study compares"""
from __future__ import annotations

from .grid import render_grid

ORDERS = ("answer_first", "reasoning_first")

def _step(technique: str, props: dict) -> dict:
    return {
        "type": "object",
        "properties": {"technique": {"type": "string", "enum": [technique]}, **props},
        "required": ["technique", *props],
    }


_CELL = {"type": "string"}
_DIGIT = {"type": "integer"}
_UNIT = {"type": "string"}
_ELIMS = {
    "type": "array",
    "items": {"type": "object", "properties": {"cell": _CELL, "digit": _DIGIT}, "required": ["cell", "digit"]},
}

# one shape per technique, each with its own fields required, so a step cannot leave out what it needs
STEP_SCHEMA = {
    "anyOf": [
        _step("naked_single", {"cell": _CELL, "digit": _DIGIT}),
        _step("hidden_single", {"unit": _UNIT, "cell": _CELL, "digit": _DIGIT}),
        _step("locked_candidates", {"digit": _DIGIT, "from": _UNIT, "to": _UNIT, "eliminates": _ELIMS}),
        _step("naked_pair", {
            "unit": _UNIT,
            "cells": {"type": "array", "items": _CELL},
            "digits": {"type": "array", "items": _DIGIT},
            "eliminates": _ELIMS,
        }),
    ]
}


def claim_schema(order: str) -> dict:
    """the field order is the manipulation: the digit comes before or after the steps"""
    cell = {"type": "string", "description": "the target cell, for example r3c5"}
    digit = {"type": "integer", "description": "the digit that goes in the target cell"}
    steps = {"type": "array", "items": STEP_SCHEMA, "description": "the deduction, one technique per step"}
    if order == "answer_first":
        props = {"cell": cell, "digit": digit, "steps": steps}
    elif order == "reasoning_first":
        props = {"cell": cell, "steps": steps, "digit": digit}
    else:
        raise ValueError(order)
    return {"type": "object", "properties": props, "required": list(props)}


SYSTEM = (
    "You solve one Sudoku move at a time and explain it with named techniques. "
    "Reply only with the JSON object the instructions describe."
)

RULES = """Cells are named r<row>c<column>, both 1 to 9, with r1c1 at the top left.
Units are named "row N", "col N" or "box N", with boxes numbered 1 to 9 left to right, top to bottom.

Explain the move as a list of steps. Each step uses one technique:

naked_single      {"technique": "naked_single", "cell": "r4c6", "digit": 2}
                  every other digit is already ruled out in that cell
hidden_single     {"technique": "hidden_single", "unit": "box 5", "cell": "r4c6", "digit": 2}
                  no other cell in the unit can take the digit
locked_candidates {"technique": "locked_candidates", "digit": 7, "from": "box 1", "to": "row 2",
                   "eliminates": [{"cell": "r2c5", "digit": 7}, {"cell": "r2c8", "digit": 7}]}
                  inside "from" the digit can only go where it meets "to", so the rest of "to" loses it.
                  One of the two units is a box and the other a row or column
naked_pair        {"technique": "naked_pair", "unit": "col 3", "cells": ["r1c3", "r5c3"], "digits": [4, 9],
                   "eliminates": [{"cell": "r7c3", "digit": 4}]}
                  two cells in the unit can only hold the same two digits, so the rest of the unit loses them

Singles place their digit and later steps can use it. Only list eliminations the technique allows.
The last step must be a naked_single or hidden_single that places your digit in the target cell."""

ORDER_NOTE = {
    "answer_first": "Give the digit first, then the steps that prove it.",
    "reasoning_first": "Give the steps first, then the digit they prove.",
}


def user_prompt(grid: list[int], target: str, order: str) -> str:
    return (
        f"{RULES}\n\nPosition (dots are empty):\n\n{render_grid(grid)}\n\n"
        f"Which digit goes in {target}? {ORDER_NOTE[order]}\n"
        f"Reply with a JSON object with the keys in this order: "
        + ", ".join(claim_schema(order)["properties"])
    )
