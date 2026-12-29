"""Read league-season metadata from the public-domain OpenFootball JSON archive."""
import io
import json
import os
import re
import tarfile
import urllib.request


def fetch(url, limit):
    headers = {"User-Agent": "IndexSutra-catalog/1.0"}
    if url.startswith("https://api.github.com/") and os.environ.get("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=90) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Archive exceeds size limit")
    return data


commit = json.loads(fetch("https://api.github.com/repos/openfootball/football.json/commits/master", 2_000_000))["sha"]
if not re.fullmatch(r"[a-f0-9]{40}", commit):
    raise ValueError("Invalid commit")
archive = fetch("https://codeload.github.com/openfootball/football.json/tar.gz/" + commit, 64 * 1024 * 1024)
rows = []
with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
    for member in tar:
        path = member.name.partition("/")[2]
        if not member.isfile() or not re.fullmatch(r"\d{4}(?:-\d{2})?/[a-z0-9.-]+\.json", path):
            continue
        if member.size > 8 * 1024 * 1024:
            continue
        data = json.load(tar.extractfile(member))
        if isinstance(data, dict) and isinstance(data.get("name"), str) and isinstance(data.get("matches"), list):
            rows.append({"path": path, "name": data["name"], "matches": len(data["matches"])})
print(json.dumps({"commit": commit, "rows": rows}, ensure_ascii=True))
