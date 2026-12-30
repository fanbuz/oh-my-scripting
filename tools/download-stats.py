#!/usr/bin/env python3
"""Record how often each script in the official index was downloaded since the last run.
记录官方索引中每个脚本自上次运行以来新增的下载次数。

  GITHUB_TOKEN=... python3 tools/download-stats.py <data directory>

GitHub only keeps a running total per file, so the difference between two runs is the only way to see recent downloads.
GitHub 只提供每个文件的累计次数，只有对比两次记录才能得到近期新增。

  state.json      last seen count of every package, to compare against | 每个安装包上次的次数，用于对比
  daily.json      new downloads per day and script | 每天每个脚本的新增次数
  downloads.json  the summary that apps read | 供脚本读取的汇总
"""
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

API = "https://api.github.com/repos/"
REGISTRY = "ScriptingApp/scripts/contents/registry.json?ref=registry"
WINDOW = 30  # Days in the summary | 汇总统计的天数
KEEP = 400  # Days kept in daily.json | 每日记录保留的天数
PEAK_RELEASES = 20  # Same range as Script Hub | 与脚本集市的范围一致


def fetch(path, accept="application/vnd.github+json"):
    headers = {"Accept": accept, "User-Agent": "download-stats"}
    if os.environ.get("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    for attempt in range(3):
        try:
            with urlopen(Request(API + path, headers=headers), timeout=30) as response:
                return json.load(response)
        except (OSError, ValueError) as error:
            # Waiting won't help with a missing repository or a used-up quota.
            if attempt == 2 or isinstance(error, HTTPError) and error.code < 500:
                raise
            time.sleep(2 * (attempt + 1))


def script_key(name):
    """The file name without extension and version, matched the way Script Hub does."""
    stem = re.sub(r"[\s_-]+", "-", re.sub(r"\.(?:scripting|zip)$", "", name, flags=re.I).lower())
    return re.sub(r"-v\d+(?:\.\d+)+(?:-[a-z0-9.-]+)?$", "", stem)


def load(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=1, sort_keys=True) + "\n")


def record(releases, seen, last_run):
    """Return this repository's current counts, the downloads since last_run, and the busiest release per script."""
    counts, added, peaks = {}, {}, {}
    for index, release in enumerate(releases):
        for asset in release["assets"]:
            if release["draft"] or not re.search(r"\.(?:scripting|zip)$", asset["name"], re.I):
                continue
            key, count, asset_id = script_key(asset["name"]), asset["download_count"], str(asset["id"])
            counts[asset_id] = count
            if index < PEAK_RELEASES:
                peaks[key] = max(peaks.get(key, 0), count)
            # A package first seen now only counts as new if it was uploaded since the last run.
            before = seen.get(asset_id, 0 if last_run and asset["created_at"] > last_run else count)
            if count > before:
                added[key] = added.get(key, 0) + count - before
    return counts, added, peaks


def main():
    data = Path(sys.argv[1])
    data.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    today, stamp = now.date().isoformat(), now.strftime("%Y-%m-%dT%H:%M:%SZ")
    state = load(data / "state.json", {"repos": {}})
    daily = load(data / "daily.json", {})
    summary = load(data / "downloads.json", {"since": today, "scripts": {}})

    index = fetch(REGISTRY, "application/vnd.github.raw+json")["scripts"]
    repos = sorted({entry["repo"].lower() for entry in index if entry.get("repo")})
    day, peaks, failed = daily.setdefault(today, {}), {}, []
    for repo in repos:
        old = state["repos"].get(repo, {})
        # Keep what was known about a repository that can't be read. The next run catches up.
        peaks[repo] = {key: value["peak"] for key, value in summary["scripts"].get(repo, {}).items()}
        try:
            releases = fetch(quote(repo) + "/releases?per_page=100")
        except (OSError, ValueError) as error:
            failed.append(repo)
            print(f"{repo}: {error}", file=sys.stderr)
            continue
        counts, added, peaks[repo] = record(releases, old.get("counts", {}), old.get("at") or state.get("at"))
        state["repos"][repo] = {"at": stamp, "counts": counts}
        for key, count in added.items():
            scripts = day.setdefault(repo, {})
            scripts[key] = scripts.get(key, 0) + count
    if len(failed) == len(repos):
        raise SystemExit("No repository could be read | 所有仓库都读取失败")

    state["at"] = stamp
    oldest = (now.date() - timedelta(days=KEEP - 1)).isoformat()
    daily = {date: repos_ for date, repos_ in daily.items() if date >= oldest}
    start = (now.date() - timedelta(days=WINDOW - 1)).isoformat()
    recent = {}
    for date, added in daily.items():
        for repo, scripts in added.items() if date >= start else ():
            for key, count in scripts.items():
                recent[repo, key] = recent.get((repo, key), 0) + count
    save(data / "state.json", state)
    save(data / "daily.json", daily)
    save(data / "downloads.json", {
        "schemaVersion": 1, "updatedAt": stamp, "since": summary["since"], "days": WINDOW,
        "scripts": {repo: {key: {"recent": recent.get((repo, key), 0), "peak": peak} for key, peak in keys.items()}
                    for repo, keys in peaks.items() if keys},
    })
    print(f"{len(repos) - len(failed)}/{len(repos)} repositories, {sum(sum(s.values()) for s in day.values())} new downloads today")


if __name__ == "__main__":
    main()
