"""Resolve a pinned skill ID, verifying its entire directory before use."""
import hashlib
import json
from pathlib import Path
import stat
import sys


def git_hash(kind, data):
    return hashlib.sha1(kind + b" " + str(len(data)).encode() + b"\0" + data).digest()


def tree_id(directory):
    entries = []
    for path in directory.iterdir():
        mode = path.lstat().st_mode
        name = path.name.encode("utf-8")
        if stat.S_ISDIR(mode):
            entries.append((name + b"/", b"40000 " + name, tree_id(path)))
        elif stat.S_ISREG(mode):
            prefix = b"100755 " if mode & 0o111 else b"100644 "
            entries.append((name, prefix + name, git_hash(b"blob", path.read_bytes())))
        else:
            raise ValueError(f"Unexpected link or special file: {path}")
    return git_hash(b"tree", b"".join(header + b"\0" + oid for _, header, oid in sorted(entries)))


def resolve(root, skill):
    refs = root / "references"
    path = root / json.loads((refs / "sources.json").read_text())[skill]
    expected = json.loads((refs / "source-trees.json").read_text())[skill]
    if path.is_symlink() or tree_id(path).hex() != expected:
        raise ValueError(f"Pinned skill has changed: {skill}. Run the release installer to verify or repair it.")
    return path / "SKILL.md"


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 resolve.py SKILL_ID")
    try:
        print(resolve(Path(__file__).resolve().parents[1], sys.argv[1]))
    except (OSError, KeyError, ValueError) as exc:
        sys.exit(f"Cannot resolve {sys.argv[1]}: {exc}")
