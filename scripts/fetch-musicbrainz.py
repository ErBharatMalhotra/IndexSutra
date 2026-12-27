"""Stream the CC0 MusicBrainz core dump through its artist table only."""
import datetime
import hashlib
import json
import pathlib
import re
import tarfile
import urllib.request

BASE = "https://data.metabrainz.org/pub/musicbrainz/data/fullexport/"
CACHE = pathlib.Path(".cache/musicbrainz")
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


def pg_text(value):
    if value == r"\N":
        return ""
    escapes = {"t": "\t", "n": "\n", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "\\": "\\"}
    return re.sub(r"\\(.)", lambda m: escapes.get(m[1], m[1]), value)


def artist(line):
    fields = line.rstrip(b"\n").split(b"\t")
    if len(fields) != 19 or fields[10] == b"\\N":
        return None
    gid = fields[1].decode("ascii", errors="ignore")
    if not UUID.fullmatch(gid) or gid in {
        "89ad4ac3-39f7-470e-963a-56509c546377",
        "c06aa285-520e-40c0-b776-83d2c9e8a6d1",
    }:
        return None
    name = " ".join(pg_text(fields[2].decode("utf-8")).split())
    if not name or len(name) > 500:
        return None
    return {"id": gid, "name": name, "typeId": fields[10].decode("ascii")}


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(BASE + "LATEST", timeout=60) as response:
        latest = response.read().decode().strip()
    if not re.fullmatch(r"\d{8}-\d{6}", latest):
        raise ValueError("Invalid MusicBrainz snapshot")
    output = CACHE / (latest + ".jsonl")
    metadata = CACHE / (latest + ".json")
    if output.exists() and metadata.exists():
        (CACHE / "current.json").write_text(metadata.read_text(encoding="utf-8"), encoding="utf-8")
        print("Cached MusicBrainz snapshot:", latest, flush=True)
        return
    url = BASE + latest + "/mbdump.tar.bz2"
    checksum = hashlib.sha256()
    scanned = indexed = 0
    temporary = output.with_suffix(".tmp")
    with urllib.request.urlopen(url, timeout=180) as response, tarfile.open(fileobj=response, mode="r|bz2") as archive:
        for member in archive:
            if member.name != "mbdump/artist":
                continue
            with archive.extractfile(member) as source, temporary.open("wb") as target:
                for line in source:
                    scanned += 1
                    checksum.update(line)
                    record = artist(line)
                    if record:
                        target.write((json.dumps(record, ensure_ascii=False) + "\n").encode("utf-8"))
                        indexed += 1
            break
    if scanned < 1000000 or indexed < 100000:
        raise ValueError("Incomplete MusicBrainz artist table")
    temporary.replace(output)
    metadata.write_text(json.dumps({
        "snapshot": latest, "source": url, "scanned": scanned, "eligible": indexed,
        "artistTableSha256": checksum.hexdigest(),
        "checkedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }, indent=2) + "\n", encoding="utf-8")
    (CACHE / "current.json").write_text(metadata.read_text(encoding="utf-8"), encoding="utf-8")
    print("MusicBrainz artists:", indexed, "of", scanned, flush=True)


if __name__ == "__main__":
    main()
