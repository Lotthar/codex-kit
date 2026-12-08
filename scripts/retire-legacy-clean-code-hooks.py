#!/usr/bin/env python3
"""Preview or retire the four known legacy global clean-code hook registrations."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import tempfile


LEGACY = {
    "SessionStart": ("startup|resume", "session_start", "Loading clean-code repo patterns"),
    "SubagentStart": (None, "subagent_start", "Passing clean-code context to subagent"),
    "PreToolUse": ("apply_patch|Edit|Write", "pre_edit_context", "Checking clean-code edit context"),
    "Stop": (None, "stop_continue", "Checking clean-code completion state"),
}


def retire(config):
    if not isinstance(config, dict) or not isinstance(config.get("hooks"), dict):
        raise ValueError("Expected a hooks object in hooks.json.")
    actions = []
    for event, (matcher, stem, label) in LEGACY.items():
        groups = config["hooks"].get(event)
        if groups is None and event not in config["hooks"]:
            continue
        if not isinstance(groups, list) or any(
            not isinstance(group, dict) or not isinstance(group.get("hooks"), list)
            for group in groups
        ):
            raise ValueError(f"Invalid hook groups: {event}")
        command = f"python3 ~/.codex/hooks/clean_code_{stem}.py"
        expected = {"hooks": [{"type": "command", "command": command, "timeout": 10, "statusMessage": label}]}
        if matcher is not None:
            expected["matcher"] = matcher
        found = [g for g in groups if any(isinstance(h, dict) and h.get("command") == command for h in g["hooks"])]
        if not found:
            continue
        # Changing indices of another handler could change its native trust identity.
        if found != [expected] or groups[-1] != expected:
            raise ValueError(f"Customized, repeated or followed by another {event} group; review manually.")
        if len(groups) == 1:
            del config["hooks"][event]
        else:
            config["hooks"][event] = groups[:-1]
        actions.append(event)
    return actions


def migrate(home, apply=False):
    path = home / "hooks.json"
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("Expected a regular hooks.json; refusing to replace a symlink.")
    original = path.read_bytes()
    config = json.loads(original)
    actions = retire(config)
    result = {"mode": "apply" if apply else "preview", "removed": actions}
    if not apply or not actions:
        return result
    digest = hashlib.sha256(original).hexdigest()
    backup = home / f"hooks.json.pre-clean-code-retirement.{digest}.bak"
    try:
        with os.fdopen(os.open(backup, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as file:
            file.write(original)
    except FileExistsError:
        if backup.is_symlink() or backup.read_bytes() != original:
            raise ValueError("Existing backup is not an exact copy.")
    temp = None
    try:
        with tempfile.NamedTemporaryFile(dir=home, delete=False) as file:
            temp = Path(file.name)
            os.fchmod(file.fileno(), stat.S_IMODE(info.st_mode))
            file.write((json.dumps(config, indent=2) + "\n").encode())
        if path.is_symlink() or path.read_bytes() != original:
            raise ValueError("hooks.json changed during migration; no replacement made.")
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)
    return {**result, "backup": str(backup), "before_sha256": digest,
            "after_sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, default=Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex"))
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    try:
        print(json.dumps(migrate(args.home, args.apply)))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Not applied: {error}\n")


if __name__ == "__main__":
    main()
