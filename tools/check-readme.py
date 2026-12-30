#!/usr/bin/env python3
"""Check that every script in scripting-repo.json follows the README format.
检查 scripting-repo.json 中的每个脚本是否符合统一的 README 格式。

  python3 tools/check-readme.py

Start a new script's README from tools/readme-template.md.
新脚本的 README 请从 tools/readme-template.md 复制。
"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote, unquote

ROOT = Path(__file__).resolve().parent.parent
REPO = "https://github.com/fanbuz/oh-my-scripting"
CHINESE = r"[\u4e00-\u9fff]"


def badge(slug):
    image = f"https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/{slug}.scripting?label=downloads&color=6236FF"
    return f"[![Downloads · 下载次数]({image})]({REPO}/releases)"


def imports(line, slug):
    link = re.match(r"\*\*\[Import · 导入\]\((https://scripting\.fun/import_scripts\?urls=[^\s()]+)\)\*\* \| ", line)
    # Links to one version go stale once shared.
    return bool(link) and unquote(link[1]).endswith(f'["{REPO}/releases/latest/download/{slug}.scripting"]')


def is_image(block, folder):
    link = re.search(r"!\[[^\]]+ \| [^\]]+\]\(([^)]+)\)", block)
    path = (folder / unquote(link[1])).resolve() if link else None
    return bool(path) and path.is_file()


def check(blocks, expected):
    """Return the first block that is out of place, as a missing one shifts all that follow."""
    return next(([name] for index, (name, matches) in enumerate(expected) if index >= len(blocks) or not matches(blocks[index])), [])


def blocks_of(text):
    return [block.strip() for block in re.split(r"\n{2,}", text.strip())]


def main():
    problems = []
    home = (ROOT / "README.md").read_text()
    for script in json.loads((ROOT / "scripting-repo.json").read_text())["scripts"]:
        slug, folder = script["slug"], ROOT / script["path"]
        metadata = json.loads((folder / "script.json").read_text())
        title = f"{metadata['name']} | {metadata['localizedNames']['zh']}"
        english = ("English introduction · 英文简介", lambda b: not re.match(r"[#!\[>*|-]", b) and not re.search(CHINESE, b))
        chinese = ("Chinese introduction · 中文简介", lambda b: not re.match(r"[#!\[>*|-]", b) and bool(re.search(CHINESE, b)))
        downloads = ("downloads badge · 下载次数徽标", lambda b: b == badge(slug))

        path = folder / "README.md"
        blocks = blocks_of(path.read_text()) if path.is_file() else []
        missing = check(blocks, [
            (f"title “# {title}” · 标题", lambda b: b == f"# {title}"),
            downloads, english, chinese,
            ("image that exists · 配图", lambda b: b.startswith("![") and is_image(b, folder)),
            ("note on the image · 图片说明", lambda b: b.startswith("> ") and bool(re.search(CHINESE, b))),
            ("import line · 导入行", lambda b: imports(b, slug) and b.endswith("| [All scripts · 全部脚本](../../README.md)")),
            ("section titled “## English | 中文” · 正文小节", lambda b: bool(re.match(r"## [^|]+ \| .*" + CHINESE, b))),
        ])
        problems += [f"{script['path']}/README.md: {item}" for item in missing]

        details = quote(script["path"])
        section = re.search(rf"^## {re.escape(title)}\n(.*?)(?=^## |\Z)", home, re.M | re.S)
        blocks = blocks_of(section[1]) if section else []
        # Credits and notes may sit between the image and the badge.
        image = next((i for i, b in enumerate(blocks) if b.startswith("[![") and "](images/" in b), None)
        missing = check(blocks[:2], [english, chinese])
        if image != 2 or not is_image(blocks[image], ROOT) or not blocks[image].endswith(f"({details}/README.md)"):
            missing.append("image linked to the script's README · 配图")
        if blocks[-2:-1] != [badge(slug)]:
            missing.append("downloads badge above the links · 下载次数徽标")
        if not blocks or not imports(blocks[-1], slug) or not blocks[-1].endswith(
                f"| [Details · 详细介绍]({details}/README.md) | [Source code · 查看源码]({details})"):
            missing.append("import, details and source links · 导入行")
        row = next((line for line in home.splitlines() if line.startswith("| [**") and f"/{slug}.scripting" in unquote(line)), "")
        if [cell.strip() for cell in row.split("|")][-3:-2] != [metadata["version"]]:
            missing.append(f"table row with version {metadata['version']} · 表格中的版本号")
        problems += [f"README.md, {metadata['name']}: {item}" for item in missing]

    if problems:
        print("README format problems, see tools/readme-template.md | README 格式不符，请参照 tools/readme-template.md：", *problems, sep="\n  ", file=sys.stderr)
        sys.exit(1)
    print("Every README follows the format | 全部 README 符合统一格式")


main()
