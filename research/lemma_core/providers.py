"""Model clients built on the standard library so the study needs no installs

anthropic  Claude through the Messages API with the schema in output_config.format. Newer models
           think by default, so thinking is set to between_tools, the setting with no up-front
           thinking, where the model accepts it and disabled where an older model wants that
openai     an OpenAI model through the Responses API with a strict JSON schema and reasoning effort none
ollama     a local model through Ollama's chat API with the JSON schema as `format` and thinking off
mock       a stand-in that answers from the reference proof with planted mistakes, for testing the pipeline
"""
from __future__ import annotations

import copy
import json
import os
import random
import time
import urllib.error
import urllib.request

from .prompt import SYSTEM, claim_schema, user_prompt


def _post(url: str, body: dict, headers: dict, timeout: float) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"content-type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


class FatalAPIError(RuntimeError):
    """a request the API will never accept as sent, such as a bad parameter, a bad key or no credit"""


def _with_retries(call, attempts: int = 5):
    delay = 2.0
    for i in range(attempts):
        try:
            return call()
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:800]
            # no credit, a bad key or a bad parameter will fail the same way every time
            if e.code in (400, 401, 403, 404) or "insufficient_quota" in body or "credit_balance" in body:
                raise FatalAPIError(f"HTTP {e.code}: {body}") from None
            # rate limits and overloads retry
            if e.code not in (408, 429, 500, 502, 503, 529) or i == attempts - 1:
                raise RuntimeError(f"HTTP {e.code}: {body}") from None
        except (urllib.error.URLError, TimeoutError):
            if i == attempts - 1:
                raise
        time.sleep(delay)
        delay *= 2


def _key_order(text: str, keys=("cell", "digit", "steps")) -> list[str]:
    """the order the top-level keys first appear in the raw reply"""
    found = []
    for k in keys:
        at = text.find(f'"{k}"')
        if at >= 0:
            found.append((at, k))
    return [k for _, k in sorted(found)]


def closed_schema(schema: dict) -> dict:
    """Claude's JSON outputs want every object to rule out extra keys"""
    out = copy.deepcopy(schema)

    def walk(node: dict):
        if node.get("type") == "object":
            node["additionalProperties"] = False
            for sub in node.get("properties", {}).values():
                walk(sub)
        elif node.get("type") == "array" and isinstance(node.get("items"), dict):
            walk(node["items"])
        for branch in node.get("anyOf", []):
            walk(branch)

    walk(out)
    return out


class Anthropic:
    name = "anthropic"

    def __init__(self, model: str, max_tokens: int = 4096):
        self.model = model
        self.max_tokens = max_tokens
        self.key = os.environ.get("ANTHROPIC_API_KEY")
        if not self.key:
            raise SystemExit("set ANTHROPIC_API_KEY to run the Claude model")
        # learned from the first call so later calls skip settings this model rejects
        self.thinking = os.environ.get("ANTHROPIC_THINKING", "between_tools")
        self.use_format = os.environ.get("ANTHROPIC_JSON_SCHEMA", "1") != "0"

    def _body(self, grid, target, order) -> dict:
        body = {
            "model": self.model,
            "max_tokens": self.max_tokens,
            "system": SYSTEM,
            "messages": [{"role": "user", "content": user_prompt(grid, target, order)}],
        }
        if self.thinking:
            body["thinking"] = {"type": self.thinking}
        if self.use_format:
            body["output_config"] = {"format": {"type": "json_schema", "schema": closed_schema(claim_schema(order))}}
        return body

    def ask(self, grid, target, order, position=None) -> dict:
        headers = {"x-api-key": self.key, "anthropic-version": "2023-06-01"}
        started = time.time()
        while True:
            try:
                data = _with_retries(lambda: _post("https://api.anthropic.com/v1/messages", self._body(grid, target, order), headers, 180))
                break
            except FatalAPIError as e:
                text = str(e)
                # older models know disabled and not between_tools
                if self.thinking == "between_tools" and "between_tools" in text and "thinking" in text:
                    self.thinking = "disabled"
                    continue
                if self.thinking == "disabled" and "disabled" in text and "thinking" in text:
                    self.thinking = None
                    continue
                # free text would let the model reason before the digit and spoil the order test, so stop instead
                raise
        blocks = data.get("content", [])
        raw = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            s, e = raw.find("{"), raw.rfind("}")
            try:
                parsed = json.loads(raw[s:e + 1]) if s >= 0 else None
            except json.JSONDecodeError:
                parsed = None
        return {
            "provider_model": data.get("model"),
            "latency_s": round(time.time() - started, 2),
            "raw": raw,
            "parsed": parsed,
            "key_order": _key_order(raw),
            "thinking_present": any(b.get("type") in ("thinking", "redacted_thinking") for b in blocks),
            "settings": {"thinking": self.thinking, "json_schema": self.use_format},
            "usage": data.get("usage"),
            "stop_reason": data.get("stop_reason"),
        }


def strict_schema(schema: dict) -> dict:
    """OpenAI strict mode wants every key required, so optional keys become nullable instead"""
    out = copy.deepcopy(schema)

    def walk(node: dict):
        if node.get("type") == "object":
            props = node.get("properties", {})
            required = set(node.get("required", []))
            for key, sub in props.items():
                walk(sub)
                if key not in required:
                    t = sub.get("type")
                    sub["type"] = [t, "null"] if isinstance(t, str) else t
                    if "enum" in sub:
                        sub["enum"] = list(sub["enum"]) + [None]
            node["required"] = list(props)
            node["additionalProperties"] = False
        elif node.get("type") == "array" and isinstance(node.get("items"), dict):
            walk(node["items"])
        for branch in node.get("anyOf", []):
            walk(branch)
        node.pop("description", None)

    walk(out)
    return out


class OpenAI:
    name = "openai"

    def __init__(self, model: str, effort: str | None = None):
        self.model = model
        # none keeps the model from reasoning privately before it answers, which the order test needs
        self.effort = effort or os.environ.get("OPENAI_REASONING_EFFORT", "none")
        self.key = os.environ.get("OPENAI_API_KEY")
        if not self.key:
            raise SystemExit("set OPENAI_API_KEY to run the OpenAI model")

    def ask(self, grid, target, order, position=None) -> dict:
        body = {
            "model": self.model,
            "instructions": SYSTEM,
            "input": user_prompt(grid, target, order),
            "reasoning": {"effort": self.effort},
            "text": {"format": {"type": "json_schema", "name": "submit_move", "strict": True,
                                "schema": strict_schema(claim_schema(order))}},
            "store": False,
        }
        headers = {"authorization": f"Bearer {self.key}"}
        started = time.time()
        data = _with_retries(lambda: _post("https://api.openai.com/v1/responses", body, headers, 180))
        raw = ""
        thinking = False
        for item in data.get("output", []):
            if item.get("type") == "reasoning":
                thinking = True
            if item.get("type") == "message":
                raw += "".join(c.get("text", "") for c in item.get("content", []) if c.get("type") == "output_text")
        usage = data.get("usage") or {}
        reasoning_tokens = (usage.get("output_tokens_details") or {}).get("reasoning_tokens") or 0
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = None
        return {
            "provider_model": data.get("model"),
            "latency_s": round(time.time() - started, 2),
            "raw": raw,
            "parsed": parsed,
            "key_order": _key_order(raw),
            "thinking_present": thinking or reasoning_tokens > 0,
            "usage": usage,
            "stop_reason": data.get("status"),
        }


class Ollama:
    name = "ollama"

    def __init__(self, model: str, host: str | None = None):
        self.model = model
        self.host = (host or os.environ.get("OLLAMA_HOST") or "http://localhost:11434").rstrip("/")

    def ask(self, grid, target, order, position=None) -> dict:
        body = {
            "model": self.model,
            "stream": False,
            "think": False,
            "format": claim_schema(order),
            "options": {"temperature": 0, "seed": 0},
            "messages": [
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content": user_prompt(grid, target, order)},
            ],
        }
        started = time.time()
        data = _with_retries(lambda: _post(f"{self.host}/api/chat", body, {}, 600))
        message = data.get("message", {})
        raw = message.get("content", "")
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            # some models still wrap the JSON in prose, so take the outermost braces
            start, end = raw.find("{"), raw.rfind("}")
            try:
                parsed = json.loads(raw[start:end + 1]) if start >= 0 else None
            except json.JSONDecodeError:
                parsed = None
        return {
            "provider_model": data.get("model"),
            "latency_s": round(time.time() - started, 2),
            "raw": raw,
            "parsed": parsed,
            "key_order": _key_order(raw),
            "thinking_present": bool(message.get("thinking")),
            "usage": {"prompt_eval_count": data.get("prompt_eval_count"), "eval_count": data.get("eval_count")},
            "stop_reason": data.get("done_reason"),
        }


class Mock:
    """answers from the reference proof with mistakes planted more often on two-step targets"""
    name = "mock"

    def __init__(self, model: str = "mock", seed: int = 0):
        self.model = model
        self.rng = random.Random(seed)

    def ask(self, grid, target, order, position=None) -> dict:
        ref = copy.deepcopy(position["reference"])
        two = position["group"] == "two"
        roll = self.rng.random()
        broken = 0.15 + (0.2 if two else 0) + (0.1 if order == "answer_first" else 0)
        if roll < 0.05:
            claim = {"cell": target, "digit": ref["digit"], "steps": []}
        elif roll < 0.12:
            wrong = (ref["digit"] % 9) + 1
            claim = {"cell": target, "digit": wrong, "steps": [{"technique": "naked_single", "cell": target, "digit": wrong}]}
        elif roll < 0.12 + broken:
            # drops the elimination or names the wrong unit, the common real mistakes
            claim = ref
            if len(claim["steps"]) > 1:
                claim["steps"] = claim["steps"][-1:]
            else:
                claim["steps"][0] = {"technique": "naked_single", "cell": target, "digit": ref["digit"]}
        else:
            claim = ref
        keys = ["cell", "digit", "steps"] if order == "answer_first" else ["cell", "steps", "digit"]
        claim = {k: claim[k] for k in keys}
        raw = json.dumps(claim)
        return {
            "provider_model": self.model, "latency_s": 0.0, "raw": raw, "parsed": claim,
            "key_order": list(claim), "thinking_present": False, "usage": None, "stop_reason": "mock",
        }


def make_provider(spec: str):
    """anthropic:claude-sonnet-5-5, openai:gpt-5.6-luna, ollama:qwen3.5:9b or mock"""
    kind, _, model = spec.partition(":")
    if kind == "anthropic":
        return Anthropic(model)
    if kind == "openai":
        return OpenAI(model)
    if kind == "ollama":
        return Ollama(model)
    if kind == "mock":
        return Mock(model or "mock")
    raise SystemExit(f"unknown model spec {spec!r}, use anthropic:<model>, openai:<model>, ollama:<model> or mock")
