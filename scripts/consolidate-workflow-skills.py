#!/usr/bin/env python3
"""Preview/apply seven first-party skill selections, keeping exact-path rollback."""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import tempfile
import tomllib


ROOT = Path(__file__).resolve().parents[1]
SHARED = ("continuous-clean-code-refactor", "debug-fix-with-subagents",
          "implement-plan-with-subagents", "plan-with-subagents", "qa-e2e-sweep")
PERSONAL = ("obsidian-project-brain", "ruflo-orchestration")
NAMES = SHARED + PERSONAL


def regular(path):
    if path.is_symlink() or not path.is_file() or path.resolve() != path.absolute():
        raise ValueError(f"Expected a regular path without symlinks: {path}")
    return path.read_bytes()


def frontmatter(path, name):
    text = regular(path).decode()
    parts = text.split("---\n", 2)
    if len(parts) != 3 or parts[0] or not re.search(r"^name:\s*[\"']?" + re.escape(name) + r"[\"']?\s*$", parts[1], re.M):
        raise ValueError(f"Unexpected skill name: {path}")


def desired(home, projects):
    if not projects or len(projects) != len(set(projects)):
        raise ValueError("Pass distinct project roots.")
    codex = home / ".codex"
    patch = {}
    for name in NAMES:
        installed = home / (".agents/skills" if name in SHARED else ".codex/skills") / name
        source = ROOT / ("continuous-clean-code-refactor" if name == NAMES[0] else f"workflow-skills/{name}")
        frontmatter(source / "SKILL.md", name)
        frontmatter(installed / "SKILL.md", name)
        # Obsidian is already installed and Kit-owned. Check its entry, do not touch the asset.
        if name == "obsidian-project-brain":
            if regular(installed / "SKILL.md") != regular(source / "SKILL.md"):
                raise ValueError("Obsidian differs from the canonical entry.")
            continue
        for entry in sorted(source.rglob("*")):
            if entry.is_symlink():
                raise ValueError(f"Unexpected symlink in source: {entry}")
            if entry.is_file():
                path = installed / entry.relative_to(source)
                patch[path] = regular(entry)
    legacy = codex / "skills/playwright-interactive/agents/openai.yaml"
    yaml = regular(legacy)
    if not re.search(rb"(?m)^policy:", yaml):
        patch[legacy] = yaml.rstrip(b"\n") + b"\n\npolicy:\n  allow_implicit_invocation: false\n"
    elif not re.search(rb"(?m)^\s*allow_implicit_invocation:\s*false\s*$", yaml):
        raise ValueError("Existing Playwright policy needs manual review.")
    legacy_entry = legacy.parent.parent / "SKILL.md"
    old = regular(legacy_entry)
    if b"# Playwright Interactive (legacy)" not in old:
        if old.count(b"# Playwright Interactive Skill") != 1:
            raise ValueError("Unexpected Playwright legacy workflow.")
        start = old.decode().split("---\n", 2)
        if len(start) != 3 or start[0]:
            raise ValueError("Unexpected Playwright metadata.")
        status = """# Playwright Interactive (legacy)

This is a legacy compatibility entry, not a runnable workflow on this setup. Do not enable disabled tools, weaken the sandbox, or install dependencies just to run it.

Use the connected Browser for interactive inspection. Use the Playwright regression skill for maintained tests, the harness setup skill only when the project lacks a working harness, and terminal Playwright only when specifically needed. If no approved browser capability is available, report the blocker rather than changing permissions.
"""
        meta = re.sub(r"(?m)^description: .+$", 'description: "Legacy compatibility entry only. Use the connected Browser for interactive QA without broadening permissions."', start[1])
        patch[legacy_entry] = ("---\n" + meta + "---\n\n" + status).encode()
    config = codex / "config.toml"
    previous = regular(config)
    parsed = tomllib.loads(previous.decode())
    wanted = set()
    for project in projects:
        for name in NAMES:
            candidate = project / ".agents/skills" / name / "SKILL.md"
            frontmatter(candidate, name)
            wanted.add(str(candidate))
    by_path = {}
    for entry in parsed.get("skills", {}).get("config", []):
        if "path" in entry:
            path = str(Path(entry["path"]).expanduser())
            by_path.setdefault(path, []).append(entry)
    lines = []
    for path in sorted(wanted):
        entries = by_path.get(path, [])
        if entries:
            if len(entries) != 1 or entries[0].get("enabled") is not False:
                raise ValueError(f"Conflicting explicit selector: {path}")
            continue
        lines.append(f'[[skills.config]]\npath = {json.dumps(path, ensure_ascii=False)}\nenabled = false')
    if lines:
        patch[config] = previous + b"\n# First-party skill migration: prefer the shared canonical copies.\n" + "\n\n".join(lines).encode() + b"\n"
        result = tomllib.loads(patch[config].decode())
        skill_settings = result["skills"]
        if "config" in parsed.get("skills", {}):
            skill_settings["config"] = skill_settings["config"][:-len(lines)]
        else:
            del skill_settings["config"]
            if "skills" not in parsed and not skill_settings:
                del result["skills"]
        if result != parsed:
            raise ValueError("Non-skill configuration would change.")
    return patch


def atomic(path, data, mode):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        tmp = Path(handle.name)
        os.fchmod(handle.fileno(), mode)
        handle.write(data)
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def run(home, projects, apply, expected_plan=None):
    patch = desired(home, projects)
    records = []
    for path, data in patch.items():
        if path.resolve() != path.absolute():
            raise ValueError(f"Symlink in target path: {path}")
        old = regular(path) if path.exists() else None
        if old != data:
            records.append((path, old, data, stat.S_IMODE(path.stat().st_mode) if old is not None else 0o644))
    manifest = [(str(path), sha256(old).hexdigest() if old is not None else None, sha256(data).hexdigest())
                for path, old, data, _ in records]
    plan = sha256(json.dumps(manifest).encode()).hexdigest()
    result = {"mode": "apply" if apply else "preview", "plan": plan, "changed": [str(r[0]) for r in records]}
    if apply and expected_plan != plan:
        raise ValueError("Apply requires the current preview hash (--expected-plan).")
    if not apply or not records:
        return result
    backup = Path(tempfile.mkdtemp(prefix="phase3-skills-", dir=home / ".codex/.codex-kit"))
    journal = []
    for i, (path, old, data, mode) in enumerate(records):
        if old is not None:
            (backup / str(i)).write_bytes(old)
        journal.append({"path": str(path), "backup": str(i) if old is not None else None,
                        "mode": mode, "after_sha256": sha256(data).hexdigest()})
    (backup / "restore.json").write_text(json.dumps(journal, indent=2) + "\n")
    completed = []
    try:
        for path, old, data, mode in records:
            current = regular(path) if path.exists() else None
            if current != old:
                raise ValueError(f"Concurrent edit: {path}")
            atomic(path, data, mode)
            completed.append((path, old, data, mode))
    except BaseException:
        for path, old, data, mode in reversed(completed):
            if regular(path) == data:
                if old is None:
                    path.unlink()
                else:
                    atomic(path, old, mode)
        raise
    return {**result, "backup": str(backup)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, default=Path.home())
    parser.add_argument("--project", action="append", type=Path, required=True)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--expected-plan")
    args = parser.parse_args()
    try:
        print(json.dumps(run(args.home.resolve(), list(map(Path.resolve, args.project)), args.apply, args.expected_plan)))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Not applied: {error}\n")


if __name__ == "__main__":
    main()
