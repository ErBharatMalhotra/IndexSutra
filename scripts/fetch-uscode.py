"""Extract section metadata, without statutory text, from the official USLM release."""
import datetime
import hashlib
import json
import pathlib
import re
import shutil
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

BASE = "https://uscode.house.gov/"
CACHE = pathlib.Path(".cache/uscode")


def local(tag):
    return tag.rsplit("}", 1)[-1]


def text(element):
    return " ".join("".join(element.itertext()).split()) if element is not None else ""


def child(element, name):
    return next((e for e in element if local(e.tag) == name), None)


def extract(archive, output):
    titles = {}
    count = 0
    with output.open("w", encoding="utf-8", newline="\n") as target:
        for filename in sorted(archive.namelist()):
            if not re.fullmatch(r"(?:.*/)?usc\d+[a-z]?\.xml", filename, re.I):
                continue
            with archive.open(filename) as source:
                stack = []
                for event, element in ET.iterparse(source, events=("start", "end")):
                    tag = local(element.tag)
                    if event == "start":
                        stack.append(tag)
                        continue
                    if tag == "section":
                        identifier = element.get("identifier", "")
                        match = re.fullmatch(r"/us/usc/t(\d+[a-z]?)/s([0-9A-Za-z.-]+)", identifier)
                        heading = text(child(element, "heading"))
                        number = text(child(element, "num"))
                        status = element.get("status", "")
                        if match and heading and len(heading) <= 500 and not re.search(
                            r"\b(reserved|repealed|transferred|omitted)\b", heading, re.I
                        ):
                            record = {"title": match[1], "section": match[2], "heading": heading,
                                      "number": number[:80], "identifier": identifier}
                            target.write(json.dumps(record, ensure_ascii=False) + "\n")
                            count += 1
                        element.clear()
                    stack.pop()
    return count


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(BASE + "download.html", timeout=90) as response:
        page = response.read().decode("utf-8")
    match = re.search(r'href="([^"]*/xml_uscAll@[^"]+\.zip)"', page)
    if not match:
        raise ValueError("Official US Code XML release not found")
    url = urllib.parse.urljoin(BASE, match[1])
    release = re.search(r"xml_uscAll@([A-Za-z0-9-]+)\.zip$", url)[1]
    output = CACHE / (release + ".jsonl")
    meta = CACHE / (release + ".json")
    if output.exists() and meta.exists():
        (CACHE / "current.json").write_text(meta.read_text(encoding="utf-8"), encoding="utf-8")
        print("Cached US Code release:", release, flush=True)
        return
    archive_path = CACHE / (release + ".zip")
    if not archive_path.exists():
        temporary = archive_path.with_suffix(".tmp")
        with urllib.request.urlopen(url, timeout=180) as response, temporary.open("wb") as target:
            shutil.copyfileobj(response, target, 1024 * 1024)
        temporary.replace(archive_path)
    digest = hashlib.sha256()
    with archive_path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    temporary = output.with_suffix(".tmp")
    with zipfile.ZipFile(archive_path) as archive:
        count = extract(archive, temporary)
    if count < 20000:
        raise ValueError("Incomplete US Code extraction: " + str(count))
    temporary.replace(output)
    info = {"release": release, "source": url, "sections": count, "archiveSha256": digest.hexdigest(),
            "checkedAt": datetime.datetime.now(datetime.timezone.utc).isoformat()}
    encoded = json.dumps(info, indent=2) + "\n"
    meta.write_text(encoded, encoding="utf-8")
    (CACHE / "current.json").write_text(encoded, encoding="utf-8")
    print("US Code sections:", count, flush=True)


if __name__ == "__main__":
    main()
