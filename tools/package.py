#!/usr/bin/env python3
"""Pack every script in scripting-repo.json as <slug>.scripting, a zip of its directory.
把 scripting-repo.json 中的每个脚本打包成 <slug>.scripting，即脚本目录的 zip。

  python3 tools/package.py <output directory> [--only SLUG | --exclude SLUG]

The same sources always give the same bytes, so an unchanged script keeps its checksum.
源码不变，打出的包就逐字节相同，便于判断脚本有没有改动。
"""
import argparse
import json
import re
import subprocess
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
    # The script library shows the first section as what's new.
    section = re.search(r"^## +(.+)\n+(?!#)\S", files.get("CHANGELOG.md", b"").decode(), re.M)
    if not section or section[1].strip() != metadata["version"]:
        raise SystemExit(f"{directory}: CHANGELOG.md has to start with a section for {metadata['version']}")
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
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", type=Path)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--only", action="append", metavar="SLUG", help="pack only these slugs (repeat or comma-separate)")
    selection.add_argument("--exclude", action="append", metavar="SLUG", help="skip these slugs (repeat or comma-separate)")
    args = parser.parse_args()

    scripts = json.loads((ROOT / "scripting-repo.json").read_text())["scripts"]
    requested = {slug.strip() for group in args.only or args.exclude or [] for slug in group.split(",")}
    unknown = requested - {script["slug"] for script in scripts}
    if unknown:
        parser.error("unknown slug(s): " + ", ".join(repr(slug) for slug in sorted(unknown)))
    if args.only is not None:
        scripts = [script for script in scripts if script["slug"] in requested]
    elif args.exclude is not None:
        scripts = [script for script in scripts if script["slug"] not in requested]
    if not scripts:
        parser.error("no scripts selected")

    args.output.mkdir(parents=True, exist_ok=True)
    for script in scripts:
        pack(script["slug"], script["path"], args.output)


main()
