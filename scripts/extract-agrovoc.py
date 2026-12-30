"""Extract FAO-language preferred labels from the official AGROVOC LOD dump."""
import hashlib
import json
import pathlib
import re
import sys
import urllib.request
import zipfile

URL = "https://agrovoc.fao.org/latestAgrovoc/agrovoc_lod.nt.zip"
CACHE = pathlib.Path(".cache/agrovoc")
LABEL = re.compile(rb'^<http://aims\.fao\.org/aos/agrovoc/c_(\d+)> <http://www\.w3\.org/2004/02/skos/core#prefLabel> (".*")@(en|fr|es|ar|ru|zh) \.')


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / "lod.zip"
    # The latest URL is mutable, so always retrieve a fresh snapshot.
    if "--use-cached" not in sys.argv or not archive.exists():
        with urllib.request.urlopen(URL, timeout=300) as response, (CACHE / "lod.part").open("wb") as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
        (CACHE / "lod.part").replace(archive)
    digest = hashlib.sha256()
    with archive.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    checksum = digest.hexdigest()
    meta = CACHE / "snapshot.json"
    if meta.exists() and (CACHE / "labels.json").exists():
        if json.loads(meta.read_text(encoding="utf-8")).get("sha256") == checksum:
            print("AGROVOC snapshot unchanged")
            return
    labels = {}
    with zipfile.ZipFile(archive) as z:
        names = [n for n in z.namelist() if n.endswith("agrovoc_lod.nt")]
        if len(names) != 1:
            raise ValueError("Unexpected AGROVOC archive")
        with z.open(names[0]) as stream:
            for line in stream:
                match = LABEL.match(line)
                if not match:
                    continue
                ident, literal, lang = match.groups()
                value = json.loads(literal.decode("utf-8")).strip()
                if value and len(value) <= 500:
                    labels.setdefault(ident.decode(), {})[lang.decode()] = value
    concepts = {k: v for k, v in labels.items() if "en" in v}
    if len(concepts) < 20000:
        raise ValueError("Incomplete AGROVOC labels")
    (CACHE / "labels.json").write_text(json.dumps(concepts, ensure_ascii=False), encoding="utf-8")
    meta.write_text(json.dumps(dict(source=URL, sha256=checksum, concepts=len(concepts)), indent=2) + "\n",
                    encoding="utf-8")
    print("AGROVOC concepts:", len(concepts))


if __name__ == "__main__":
    main()
