"""Extract current, identifiable branded-food metadata from the USDA CSV archive."""
import csv
import hashlib
import io
import json
import pathlib
import re
import sqlite3
import sys
import urllib.request
import zipfile

BASE = "https://fdc.nal.usda.gov"
CACHE = pathlib.Path(".cache/fdc-branded")


def rows(archive, filename):
    names = [n for n in archive.namelist() if n.rsplit("/", 1)[-1] == filename]
    if len(names) != 1:
        raise ValueError("Missing or ambiguous " + filename)
    with archive.open(names[0]) as stream:
        yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig", newline=""))


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(BASE + "/download-datasets/", timeout=90) as response:
        page = response.read().decode("utf-8")
    files = re.findall(r"/fdc-datasets/(FoodData_Central_branded_food_csv_\d{4}-\d\d-\d\d\.zip)", page)
    if not files:
        raise ValueError("No USDA branded-food CSV archive")
    name = max(files)
    archive_path = CACHE / name
    if not archive_path.exists():
        temporary = archive_path.with_suffix(".part")
        with urllib.request.urlopen(BASE + "/fdc-datasets/" + name, timeout=300) as response, temporary.open("wb") as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
        temporary.replace(archive_path)
    digest = hashlib.sha256()
    with archive_path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    checksum = digest.hexdigest()
    meta_path = CACHE / "snapshot.json"
    if meta_path.exists():
        old = json.loads(meta_path.read_text(encoding="utf-8"))
        if old.get("sha256") == checksum and (CACHE / "records.jsonl").exists():
            print("Using cached USDA branded-food extraction", file=sys.stderr)
            return
    db_path = CACHE / "extract.sqlite"
    if db_path.exists():
        db_path.unlink()
    db = sqlite3.connect(db_path)
    db.executescript("""
      PRAGMA journal_mode=OFF;
      PRAGMA synchronous=OFF;
      CREATE TABLE brands(gtin TEXT, country TEXT, id TEXT, brand TEXT, category TEXT, modified TEXT,
        PRIMARY KEY(gtin,country)) WITHOUT ROWID;
      CREATE TABLE foods(id TEXT PRIMARY KEY, title TEXT) WITHOUT ROWID;
    """)
    with zipfile.ZipFile(archive_path) as archive:
        batch = []
        sql = """INSERT INTO brands VALUES(?,?,?,?,?,?)
          ON CONFLICT(gtin,country) DO UPDATE SET id=excluded.id,brand=excluded.brand,
          category=excluded.category,modified=excluded.modified
          WHERE excluded.modified>brands.modified OR
          (excluded.modified=brands.modified AND CAST(excluded.id AS INTEGER)>CAST(brands.id AS INTEGER))"""
        for row in rows(archive, "branded_food.csv"):
            gtin = row.get("gtin_upc", "").strip()
            country = row.get("market_country", "").strip()
            ident = row.get("fdc_id", "").strip()
            brand = (row.get("brand_name") or row.get("brand_owner") or "").strip()
            if (not re.fullmatch(r"\d{8,14}", gtin) or not gtin.strip("0") or not country or
                    not ident.isdigit() or not brand or row.get("discontinued_date", "").strip()):
                continue
            modified = row.get("modified_date") or row.get("available_date") or ""
            batch.append((gtin, country[:100], ident, brand[:160],
                          (row.get("branded_food_category") or "")[:160], modified[:10]))
            if len(batch) >= 10000:
                db.executemany(sql, batch)
                batch.clear()
        db.executemany(sql, batch)
        db.execute("CREATE INDEX brand_id ON brands(id)")
        batch = []
        for row in rows(archive, "food.csv"):
            if row.get("data_type") != "branded_food":
                continue
            title = " ".join((row.get("description") or "").split())[:500]
            if title and row.get("fdc_id", "").isdigit():
                batch.append((row["fdc_id"], title))
            if len(batch) >= 10000:
                db.executemany("INSERT INTO foods VALUES(?,?)", batch)
                batch.clear()
        db.executemany("INSERT INTO foods VALUES(?,?)", batch)
    db.commit()
    count = 0
    temporary = CACHE / "records.tmp"
    with temporary.open("w", encoding="utf-8") as out:
        for ident, title, gtin, country, brand, category, modified in db.execute("""
          SELECT f.id,f.title,b.gtin,b.country,b.brand,b.category,b.modified
          FROM brands b JOIN foods f ON f.id=b.id
        """):
            out.write(json.dumps(dict(id=ident, title=title, gtin=gtin, country=country,
                                      brand=brand, category=category, modified=modified),
                                 ensure_ascii=False) + "\n")
            count += 1
    db.close()
    if count < 100000:
        raise ValueError("Incomplete USDA branded-food extraction")
    temporary.replace(CACHE / "records.jsonl")
    meta_path.write_text(json.dumps(dict(file=name, sha256=checksum, indexed=count), indent=2) + "\n",
                         encoding="utf-8")
    print("USDA branded foods:", count, file=sys.stderr)


if __name__ == "__main__":
    main()
