"""Read only the factual columns needed from the NGA CC0 collection export."""
import csv
import json
import sys

fields = ("objectid", "uuid", "accessioned", "isvirtual", "title",
          "displaydate", "classification", "attribution")
with open(sys.argv[1], encoding="utf-8-sig", newline="") as stream:
    reader = csv.DictReader(stream)
    if not set(fields).issubset(reader.fieldnames or []):
        raise ValueError("Unexpected NGA CSV columns")
    rows = [{key: row.get(key, "") for key in fields} for row in reader]
    json.dump(rows, sys.stdout, separators=(",", ":"))
