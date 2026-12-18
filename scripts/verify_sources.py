"""Check every raw source file against its recorded SHA-256 checksum.

data/raw/SHA256SUMS       the files as committed (PDFs recompressed with Ghostscript)
data/raw/SHA256SUMS.orig  the PDFs as the publishers serve them; accepted too, so
                          `make fetch` without Ghostscript still verifies

Pure Python, so it also works where `sha256sum` is missing (e.g. macOS).
Usage: python3 scripts/verify_sources.py
"""
import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LISTS = [ROOT / "data/raw/SHA256SUMS", ROOT / "data/raw/SHA256SUMS.orig"]


def main():
    allowed = {}  # path -> {hash: list it came from}
    for lst in LISTS:
        for line in lst.read_text().splitlines():
            digest, path = line.split(maxsplit=1)
            allowed.setdefault(path, {})[digest] = lst.name
    bad = 0
    for path, hashes in sorted(allowed.items()):
        f = ROOT / path
        if not f.exists():
            print(f"MISSING  {path}")
            bad += 1
            continue
        found = hashes.get(hashlib.sha256(f.read_bytes()).hexdigest())
        if found is None:
            print(f"FAILED   {path}")
            bad += 1
        elif found.endswith(".orig"):
            print(f"ok       {path} (publisher's original, not recompressed)")
    print(f"{len(allowed)} files checked, {bad} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
