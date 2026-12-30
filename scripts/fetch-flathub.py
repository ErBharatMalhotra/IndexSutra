"""Read factual application identifiers and categories from Flathub AppStream."""
import gzip
import hashlib
import json
import pathlib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

CACHE = pathlib.Path(".cache/flathub")
ARCHES = ("x86_64", "aarch64")
LANG = "{http://www.w3.org/XML/1998/namespace}lang"
URL = "https://dl.flathub.org/repo/appstream/{}/appstream.xml.gz"


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    apps, hashes = {}, {}
    for arch in ARCHES:
        path = CACHE / (arch + ".xml.gz")
        if "--use-cached" not in sys.argv or not path.exists():
            with urllib.request.urlopen(URL.format(arch), timeout=180) as response, path.with_suffix(".part").open("wb") as out:
                while chunk := response.read(1024 * 1024):
                    out.write(chunk)
            path.with_suffix(".part").replace(path)
        hashes[arch] = hashlib.sha256(path.read_bytes()).hexdigest()
        count = 0
        with gzip.open(path, "rb") as stream:
            for _, item in ET.iterparse(stream, events=("end",)):
                if item.tag != "component":
                    continue
                if item.get("type") not in ("desktop-application", "desktop", "console-application"):
                    item.clear()
                    continue
                ident = (item.findtext("id") or "").strip()
                name = next((n.text.strip() for n in item.findall("name") if n.text and not n.get(LANG)), "")
                if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_.-]{2,150}", ident) or not name or len(name) > 200:
                    item.clear()
                    continue
                categories = sorted({c.text for c in item.findall("./categories/category") if c.text and re.fullmatch(r"[A-Za-z0-9-]+", c.text)})
                if ident not in apps:
                    apps[ident] = dict(id=ident, name=name, categories=categories,
                                      license=(item.findtext("project_license") or "")[:160], arches=[])
                apps[ident]["arches"].append(arch)
                count += 1
                item.clear()
        if count < 2000:
            raise ValueError("Incomplete Flathub catalog for " + arch)
    (CACHE / "apps.json").write_text(json.dumps(list(apps.values()), ensure_ascii=False), encoding="utf-8")
    (CACHE / "snapshot.json").write_text(json.dumps(dict(sha256=hashes, count=len(apps)), indent=2) + "\n", encoding="utf-8")
    print("Flathub applications:", len(apps))


if __name__ == "__main__":
    main()
