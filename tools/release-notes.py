#!/usr/bin/env python3
"""Write release notes from the changelogs of the scripts that changed since a tag.
根据自某个标签以来有改动的脚本，从更新日志生成发行说明。

  python3 tools/release-notes.py <previous tag> [--title]

--title prints the release title instead, naming only the scripts with a new version.
加上 --title 则输出发行版标题，只列出有新版本的脚本。

Fails when a script's code changed but its version didn't. README and changelog edits need no new version.
脚本代码有改动而版本号没变时报错；只改 README 或更新日志不需要升版本。
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def main():
    previous, title_only = sys.argv[1], "--title" in sys.argv[2:]
    if git("rev-parse", "--verify", "--quiet", f"{previous}^{{commit}}").returncode:
        raise SystemExit(f"Unknown tag: {previous}")
    titles, notes, stale = [], [], []
    for script in json.loads((ROOT / "scripting-repo.json").read_text())["scripts"]:
        path = script["path"]
        metadata = json.loads((ROOT / path / "script.json").read_text())
        before = git("show", f"{previous}:{path}/script.json")
        old_version = json.loads(before.stdout)["version"] if before.returncode == 0 else None
        if old_version != metadata["version"]:
            section = re.split(r"^## +", (ROOT / path / "CHANGELOG.md").read_text(), flags=re.M)[1].partition("\n")[2].strip()
            title = f"{metadata['name']} · {metadata['localizedNames']['zh']} {metadata['version']}"
            titles.append(title)
            notes.append(f"### {title}\n\n{section}")
        elif git("diff", "--quiet", previous, "HEAD", "--", path, f":!{path}/README.md", f":!{path}/CHANGELOG.md").returncode:
            stale.append(f"{path}: changed since {previous}, bump the version from {old_version} | 有改动，请提升版本号")
    if stale:
        raise SystemExit("\n".join(stale))
    if title_only:
        print(", ".join(titles) or "Documentation · 说明文档")
        return
    print("\n\n".join(notes) or "Documentation only. | 仅更新说明文档。")


main()
