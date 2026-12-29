#!/usr/bin/env python3
"""Pack every script in scripting-repo.json as <slug>.scripting, a zip of its directory.
把 scripting-repo.json 中的每个脚本打包成 <slug>.scripting，即脚本目录的 zip。

  python3 tools/package.py <output directory>

The same sources always give the same bytes, so an unchanged script keeps its checksum.
源码不变，打出的包就逐字节相同，便于判断脚本有没有改动。
"""
import json
import re
import subprocess
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent


def tracked_files(directory):
    # Only what is committed, so local leftovers never end up in a package.
    listed = subprocess.run(["git", "ls-files", "-z", "--", directory], cwd=ROOT, check=True, capture_output=True)
    return sorted(name for name in listed.stdout.decode().split("\0") if name)


def pack(slug, directory, output):
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise SystemExit(f"Invalid slug: {slug}")
    files = {}
    for name in tracked_files(directory):
        path = ROOT / name
        if path.is_symlink():
            raise SystemExit(f"Symbolic links can't be packed: {name}")
        files[Path(name).relative_to(directory).as_posix()] = path.read_bytes()
    metadata = json.loads(files["script.json"])
    if metadata["name"] != Path(directory).name:
        raise SystemExit(f"{directory}: the name in script.json has to match the directory")
    if not re.fullmatch(r"\d+\.\d+\.\d+", metadata["version"]):
        raise SystemExit(f"{directory}: the version has to look like 1.2.3")
    if metadata.get("entry", "index.tsx") not in files:
        raise SystemExit(f"{directory}: the entry file is missing")
    with ZipFile(output / f"{slug}.scripting", "w") as archive:
        for name, data in files.items():
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    print(f"{metadata['name']} {metadata['version']}")


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    output = Path(sys.argv[1])
    output.mkdir(parents=True, exist_ok=True)
    for script in json.loads((ROOT / "scripting-repo.json").read_text())["scripts"]:
        pack(script["slug"], script["path"], output)


main()
