"""Before pip reinstall: scan .venv and models/hf for zero-filled .py files and repair them."""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

from omnivoice_cache import purge_hf_omnivoice_trees

_CHUNK = 65536


def iter_py_files(root: Path) -> list[Path]:
    if not root.is_dir():
        return []
    return [
        path for path in root.rglob("*.py")
        if "__pycache__" not in path.parts
    ]


def has_null_bytes(path: Path) -> bool:
    try:
        with path.open("rb") as handle:
            while chunk := handle.read(_CHUNK):
                if b"\x00" in chunk:
                    return True
    except OSError:
        return False
    return False


def scan_corrupt_py(voice_root: Path) -> tuple[list[Path], list[Path]]:
    venv_root = voice_root / ".venv" / "Lib" / "site-packages"
    hf_root = voice_root / "models" / "hf"
    venv_hits = [path for path in iter_py_files(venv_root) if has_null_bytes(path)]
    hf_hits = [path for path in iter_py_files(hf_root) if has_null_bytes(path)]
    return venv_hits, hf_hits


def build_file_to_dist(site_packages: Path) -> dict[str, tuple[str, str]]:
    from importlib.metadata import distributions

    mapping: dict[str, tuple[str, str]] = {}
    for dist in distributions(path=[str(site_packages)]):
        try:
            name = dist.metadata["Name"]
            version = dist.version
        except (OSError, KeyError):
            continue
        files = dist.files
        if not files:
            continue
        for file_entry in files:
            key = str(file_entry).replace("\\", "/")
            mapping[key] = (name, version)
    return mapping


def dist_specs_for_files(
    corrupt: list[Path], site_packages: Path,
) -> tuple[list[str], list[Path]]:
    mapping = build_file_to_dist(site_packages)
    specs: dict[str, None] = {}
    unmapped: list[Path] = []
    base = site_packages.resolve()
    for path in corrupt:
        try:
            rel = path.resolve().relative_to(base)
        except ValueError:
            unmapped.append(path)
            continue
        key = str(rel).replace("\\", "/")
        hit = mapping.get(key)
        if not hit:
            unmapped.append(path)
            continue
        name, version = hit
        specs[f"{name}=={version}"] = None
    return sorted(specs, key=str.lower), unmapped


def log(message: str) -> None:
    print(message, flush=True)


def run_repair(voice_root: Path, *, pip_runner=subprocess.run) -> int:
    voice_root = voice_root.resolve()
    venv_py = voice_root / ".venv" / "Scripts" / "python.exe"
    if not venv_py.is_file():
        log("repair_null_bytes: no .venv, skip scan")
        return 0

    venv_hits, hf_hits = scan_corrupt_py(voice_root)
    for path in hf_hits:
        log(f"null-byte py (hf): {path}")
    for path in venv_hits:
        log(f"null-byte py (venv): {path}")

    if not venv_hits and not hf_hits:
        log("repair_null_bytes: no corrupt .py files")
        return 0

    if hf_hits:
        purge_hf_omnivoice_trees(voice_root / "models", log)

    if not venv_hits:
        return 0

    site_packages = voice_root / ".venv" / "Lib" / "site-packages"
    specs, unmapped = dist_specs_for_files(venv_hits, site_packages)
    if unmapped:
        venv_path = (voice_root / ".venv").resolve()
        log("null-byte py files could not be mapped to a pip package:")
        for path in unmapped:
            log(f"  {path}")
        log(f"Borrá la carpeta .venv y volvé a instalar: {venv_path}")
        return 1

    for spec in specs:
        log(f"repair_null_bytes: force-reinstall {spec}")
        result = pip_runner(
            [str(venv_py), "-m", "pip", "install", "--force-reinstall", "--no-deps", spec],
            cwd=str(voice_root),
        )
        code = getattr(result, "returncode", result)
        if code != 0:
            log(f"repair_null_bytes: pip failed for {spec} (exit {code})")
            return int(code)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice-root", type=Path, default=None)
    args = parser.parse_args(argv)
    voice_root = args.voice_root or Path(__file__).resolve().parent
    return run_repair(voice_root)


if __name__ == "__main__":
    sys.exit(main())