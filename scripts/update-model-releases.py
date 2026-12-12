#!/usr/bin/env python3
"""Maintain a review backlog; never change the bundled model or its checksum."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REVIEW_FILE = ROOT / ".github/model-release-reviews.json"
OUTPUT = ROOT / "docs/model-release-review.md"
DECISIONS = {"reviewed": "Reviewed", "adopted": "Adopted", "skipped": "Skipped"}


def version(tag):
    match = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)([-+].*)?", tag)
    if not match:
        return None
    return (*map(int, match.group(1, 2, 3)), not bool(match.group(4)))


def bundled_tag():
    notices = (ROOT / "custom_components/ocean_pulse/frontend/ASSET-NOTICES.md").read_text()
    match = re.search(r"Ocean Control Centre uses the (v\d+\.\d+\.\d+) lite GLB", notices)
    if not match:
        raise ValueError("Cannot identify bundled model version in ASSET-NOTICES.md")
    return match.group(1)


def fetch_releases(repository, get_page=None):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
        raise ValueError("Invalid model repository")
    if get_page is None:
        def get_page(page):
            headers = {"Accept": "application/vnd.github+json", "User-Agent": "ocean-model-release-tracker"}
            if token := os.environ.get("GITHUB_TOKEN"):
                headers["Authorization"] = "Bearer " + token
            request = Request(f"https://api.github.com/repos/{repository}/releases?per_page=100&page={page}", headers=headers)
            with urlopen(request, timeout=30) as response:
                return json.load(response)
    releases = []
    for page in range(1, 101):
        batch = get_page(page)
        if not isinstance(batch, list):
            raise ValueError("GitHub did not return a release list")
        releases.extend(batch)
        if len(batch) < 100:
            return releases
    raise ValueError("Release catalogue exceeds pagination limit; retained previous report")


def cell(value):
    return str(value or "").replace("|", "\\|").replace("\n", " ").replace("\r", " ")


def render(releases, config, bundled):
    repo = config["repository"]
    reviews = config.get("reviews", {})
    for review in reviews.values():
        if review.get("decision") not in DECISIONS:
            raise ValueError("Review decision must be reviewed, adopted or skipped")
    baseline = version(bundled)
    newer = []
    for release in releases:
        if release.get("draft"):
            continue
        tag = release["tag_name"]
        candidate = version(tag)
        # Unconventional tags remain visible for review rather than disappearing.
        if tag != bundled and (candidate is None or candidate > baseline):
            if not release["html_url"].startswith(f"https://github.com/{repo}/releases/tag/"):
                raise ValueError("Unexpected release URL")
            newer.append(release)
    newer.sort(key=lambda release: release.get("published_at") or "", reverse=True)
    pending = sum(release["tag_name"] not in reviews for release in newer)
    lines = [
        "# Model releases to review", "",
        f"**Bundled model: [{bundled}](https://github.com/{repo}/releases/tag/{bundled}).** "
        f"**{pending} release(s) need review.**", "",
        "This is a review list. The tracker never updates the model, renderer or pinned checksum.", "",
        "A GitHub Action checks daily and can be run from **Actions → Track model releases → Run workflow**. "
        "The last successful run shows when the catalogue was checked; this file changes only when its contents change.", "",
        "| Release | Published (UTC) | Type | Review | Notes |",
        "| --- | --- | --- | --- | --- |",
    ]
    for release in newer:
        tag = release["tag_name"]
        review = reviews.get(tag, {})
        decision = DECISIONS.get(review.get("decision"), "Needs review")
        kind = "Prerelease" if release.get("prerelease") else "Stable"
        lines.append(f"| [{cell(tag)}]({release['html_url']}) | {cell((release.get('published_at') or '')[:10])} | {kind} | {decision} | {cell(review.get('note', ''))} |")
    if not newer:
        lines.append("| — | — | — | Up to date | No newer model releases found. |")
    lines += ["", "## Review a release", "",
        "Read the release notes below, then record the decision in [.github/model-release-reviews.json](../.github/model-release-reviews.json). "
        'For example: `"v3.1.0": {"decision": "reviewed", "note": "Window integration needs follow-up"}` inside `reviews`. '
        "Use `reviewed`, `adopted` or `skipped`; unrecorded releases stay **Needs review**. "
        "Adopting a release still requires a separate model/renderer update and validation. "
        "The bundled version is read from ASSET-NOTICES.md, so marking a release adopted does not change what is installed.", "",
        "Regenerate locally with `python3 scripts/update-model-releases.py`. "
        "Review decisions live outside this generated page and survive future checks.", "",
        "## Upstream release notes", "", "The following notes are quoted from the model releases for review.", ""]
    for release in newer:
        lines += [f"### {cell(release['tag_name'])}", "", f"[View original release]({release['html_url']})", ""]
        lines += ["> " + line for line in (release.get("body") or "No release notes supplied.").splitlines()]
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--releases-json", type=Path, help="Use a saved GitHub response for offline generation")
    args = parser.parse_args()
    config = json.loads(REVIEW_FILE.read_text())
    releases = json.loads(args.releases_json.read_text()) if args.releases_json else fetch_releases(config["repository"])
    report = render(releases, config, bundled_tag())
    # Fetch and validate the whole response before replacing the previous list.
    if not OUTPUT.exists() or OUTPUT.read_text() != report:
        OUTPUT.write_text(report)
        print("Updated docs/model-release-review.md")
    else:
        print("Model review list is unchanged")


if __name__ == "__main__":
    main()
