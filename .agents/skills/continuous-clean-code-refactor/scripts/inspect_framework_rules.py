#!/usr/bin/env python3
"""Inspect project stack evidence and a local framework-rule cache without writing or networking."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from datetime import date
from pathlib import Path

MANIFESTS = (
    "package.json", "pyproject.toml", "requirements.txt", "pom.xml", "build.gradle",
    "build.gradle.kts", "pubspec.yaml", "Cargo.toml", "go.mod", "Gemfile", "composer.json",
    "Package.swift",
)
LOCKS = {
    "package-lock.json": "npm", "npm-shrinkwrap.json": "npm", "pnpm-lock.yaml": "pnpm",
    "yarn.lock": "yarn", "bun.lock": "bun", "bun.lockb": "bun",
}
OTHER_LOCKS = (
    "uv.lock", "poetry.lock", "Pipfile.lock", "gradle.lockfile", "pubspec.lock",
    "Cargo.lock", "go.sum", "Gemfile.lock", "composer.lock", "Package.resolved",
)
CONFIGS = (
    "AGENTS.md", "tsconfig.json", "jsconfig.json", "next.config.js", "next.config.mjs",
    "next.config.ts", "nuxt.config.ts", "nuxt.config.js", "vite.config.ts", "vite.config.js",
    "eslint.config.js", "eslint.config.mjs", "eslint.config.ts", ".eslintrc",
    ".eslintrc.json", ".prettierrc", ".prettierrc.json", "prettier.config.mjs",
    ".nvmrc", ".node-version", ".python-version", "rust-toolchain.toml",
    "gradle.properties", "settings.gradle", "settings.gradle.kts", "analysis_options.yaml",
    "pnpm-workspace.yaml", ".github/workflows/ci.yml", ".github/workflows/ci.yaml",
)
DEPENDENCY_SECTIONS = ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies")
MAX_BYTES = 16 * 1024 * 1024
PROBE_VERSION = 1
VERSION = re.compile(r"^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$")
# Evidence-only specs: do not emit URLs or arbitrary manifest strings.
SAFE_SPEC = re.compile(r"^[\dA-Za-z.*~^<>=| +!-]{1,100}$")
NAME = re.compile(r"^(?:@[a-z0-9_.-]+/)?[a-z0-9_.-]+$")


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def read_evidence(path, root):
    if path.is_symlink() or not path.resolve().is_relative_to(root) or not path.is_file():
        raise ValueError("non-regular or out-of-project evidence")
    with path.open("rb") as handle:
        content = handle.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise ValueError("evidence exceeds size limit")
    return content


def project_root(start):
    for directory in (start, *start.parents):
        if (directory / ".git").exists():
            return directory
    raise ValueError("no Git repository; choose the actual project root")


def ancestors(scope, root):
    return [directory for directory in (scope, *scope.parents)
            if directory == root or directory.is_relative_to(root)]


def collect_evidence(directories, root):
    result, errors = {}, []
    for directory in directories:
        for name in (*MANIFESTS, *LOCKS, *OTHER_LOCKS, *CONFIGS):
            path = directory / name
            if not path.exists() and not path.is_symlink():
                continue
            key = path.relative_to(root).as_posix()
            try:
                result[key] = read_evidence(path, root)
            except (OSError, ValueError):
                errors.append(key)
    return result, errors


def path_key(directory, name, root):
    return (directory / name).relative_to(root).as_posix()


def nearest_scope(directories, evidence, root):
    return next((directory for directory in directories
                 if any(path_key(directory, name, root) in evidence for name in MANIFESTS)), root)


def parse_json(evidence, key, issues):
    try:
        value = json.loads(evidence[key], object_pairs_hook=unique_object)
        if not isinstance(value, dict):
            raise ValueError("expected JSON object")
        return value
    except (KeyError, UnicodeError, ValueError):
        issues.append(f"invalid or missing JSON: {key}")
        return {}


def declared_dependencies(package, issues):
    result = {}
    for section in DEPENDENCY_SECTIONS:
        values = package.get(section, {})
        if not isinstance(values, dict):
            issues.append(f"invalid dependency section: {section}")
            continue
        for name, spec in values.items():
            if not NAME.fullmatch(name) or not isinstance(spec, str):
                issues.append("dependency name or spec not understood")
                continue
            if name in result and result[name] != spec:
                issues.append(f"conflicting declarations: {name}")
                result[name] = None
            else:
                result[name] = spec
    return result


def nearest_lock(directories, evidence, root):
    for directory in directories:
        matches = [path_key(directory, name, root) for name in LOCKS
                   if path_key(directory, name, root) in evidence]
        if matches:
            return matches
    return []


def npm_versions(evidence, lock_key, scope, root, declared, issues):
    lock = parse_json(evidence, lock_key, issues)
    packages = lock.get("packages")
    if not isinstance(packages, dict):
        issues.append("npm lockfile has no modern packages map")
        return {}
    lock_dir = root / Path(lock_key).parent
    scope_key = scope.relative_to(lock_dir).as_posix()
    scope_key = "" if scope_key == "." else scope_key
    package_entry = packages.get(scope_key)
    if not isinstance(package_entry, dict):
        issues.append("npm workspace missing from lockfile")
        return {}
    lock_declarations = declared_dependencies(package_entry, issues)
    known = {}
    for name, spec in declared.items():
        if spec is None or lock_declarations.get(name) != spec:
            issues.append(f"declaration and lock disagree: {name}")
            continue
        # npm dependency resolution checks the nearest scope first, then ancestor hoists.
        for directory in ancestors(scope, lock_dir):
            key = path_key(directory, f"node_modules/{name}", lock_dir)
            if key not in packages:
                continue
            entry = packages[key]
            version = entry.get("version") if isinstance(entry, dict) else None
            if isinstance(version, str) and VERSION.fullmatch(version) and not entry.get("link"):
                known[name] = version
            else:
                issues.append(f"unresolved linked or invalid package: {name}")
            break
        else:
            issues.append(f"package absent from lock: {name}")
    return known


def node_stack(scope, root, evidence, issues):
    key = path_key(scope, "package.json", root)
    if key not in evidence:
        return None
    package = parse_json(evidence, key, issues)
    declared = declared_dependencies(package, issues)
    locks = nearest_lock(ancestors(scope, root), evidence, root)
    manager_field = package.get("packageManager")
    manager = LOCKS.get(Path(locks[0]).name) if len(locks) == 1 else None
    if not locks or len(locks) > 1:
        issues.append("package-manager lock absent or ambiguous")
    if manager_field is not None and (
        not isinstance(manager_field, str) or manager_field.split("@", 1)[0] != manager
    ):
        issues.append("manifest packageManager conflicts with lock")
        manager = None
    exact = {}
    if manager == "npm" and len(locks) == 1:
        exact = npm_versions(evidence, locks[0], scope, root, declared, issues)
    elif manager:
        issues.append(f"{manager} lock requires manual exact-version verification")
    engines = package.get("engines")
    node_range = engines.get("node") if isinstance(engines, dict) else None
    return {
        "manifest": key, "locks": locks, "package_manager": manager,
        "module_type": package.get("type") if package.get("type") in ("module", "commonjs") else "unspecified",
        "node_engine": node_range if isinstance(node_range, str) and SAFE_SPEC.fullmatch(node_range) else None,
        "packages": {name: {"declared": spec if isinstance(spec, str) and SAFE_SPEC.fullmatch(spec) else None,
                             "locked": exact.get(name)}
                     for name, spec in sorted(declared.items())},
    }


def fingerprint(evidence):
    digest = hashlib.sha256(f"framework-evidence-v{PROBE_VERSION}\0".encode())
    for path, content in sorted(evidence.items()):
        digest.update(path.encode("utf-8") + b"\0" + hashlib.sha256(content).digest())
    return digest.hexdigest()


def cache_status(path, root, stack_hash):
    if not path.exists() and not path.is_symlink():
        return "missing", None, "missing"
    try:
        data = read_evidence(path, root)
        contents = data.decode("utf-8")
        matches = re.findall(r"^Stack fingerprint: ([a-f0-9]{64})$", contents, re.M)
        reviews = re.findall(r"^Reviewed: (\d{4}-\d{2}-\d{2})$", contents, re.M)
        if len(matches) != 1 or len(reviews) != 1:
            return "invalid", None, "missing"
        date.fromisoformat(reviews[0])
        # Presence only: the agent must judge whether the rationale is substantive and applicable.
        rationale = re.search(r"^## Design rationale[ \t]*\n(.*?)(?=^#{1,3} |\Z)", contents, re.M | re.S)
        design_status = "present" if rationale and rationale[1].strip() else "missing"
        return ("matching" if matches[0] == stack_hash else "stale"), hashlib.sha256(data).hexdigest(), design_status
    except (OSError, UnicodeError, ValueError):
        return "invalid", None, "missing"


def inspect(start, requested_scope=None, offline=False):
    start = start.resolve()
    root = project_root(start if start.is_dir() else start.parent)
    scope = (root / requested_scope).resolve() if requested_scope else start
    if not scope.is_relative_to(root) or not scope.exists():
        raise ValueError("scope must exist within the selected repository")
    scope = scope if scope.is_dir() else scope.parent
    directories = ancestors(scope, root)
    evidence, errors = collect_evidence(directories, root)
    package_scope = nearest_scope(directories, evidence, root)
    issues = [f"unreadable evidence: {key}" for key in errors]
    stack = node_stack(package_scope, root, evidence, issues)
    manifests = [key for key in evidence if Path(key).name in MANIFESTS]
    if not stack or any(Path(key).name != "package.json" for key in manifests):
        issues.append("exact versions for non-npm ecosystems require manual verification")
    if not manifests:
        issues.append("no supported manifest detected")
    stack_hash = fingerprint(evidence)
    # A nested workspace with its own instructions/configuration gets a separate rules scope.
    # Do not alternate one package cache fingerprint across unrelated nested scopes.
    nested_scopes = [directory for directory in directories
                     if directory != package_scope and directory.is_relative_to(package_scope)]
    rule_scope = next((directory for directory in nested_scopes
                       if any(path_key(directory, name, root) in evidence for name in CONFIGS)), package_scope)
    rule_path = rule_scope / "CLEAN-CODE.md"
    cache, rule_hash, design_status = cache_status(rule_path, root, stack_hash)
    return {
        "schema_version": PROBE_VERSION,
        "scope": package_scope.relative_to(root).as_posix(),
        "rule_scope": rule_scope.relative_to(root).as_posix(),
        "requested_scope": scope.relative_to(root).as_posix(),
        "stack_fingerprint": stack_hash,
        "evidence": sorted(evidence),
        "manifests": sorted(manifests),
        "node": stack,
        "issues": issues,
        "rule_path": rule_path.relative_to(root).as_posix(),
        "cache": cache,
        "rule_sha256": rule_hash,
        "design_rationale": design_status,
        "research": "reuse-matching-evidence" if cache == "matching" and design_status == "present" and not issues else
                    ("offline-unverified" if offline else "research-needed"),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scope", help="Existing path relative to the Git repository root")
    parser.add_argument("--offline", action="store_true", help="Mark missing/stale/ambiguous guidance unverified offline")
    args = parser.parse_args()
    try:
        result = inspect(Path.cwd(), args.scope, args.offline)
    except (OSError, ValueError) as error:
        parser.exit(2, f"Framework evidence unavailable: {error}\n")
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
