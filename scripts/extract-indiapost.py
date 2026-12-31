import csv
import io
import json
import sys
import tarfile

rows = []
with tarfile.open(sys.argv[1], 'r|gz') as archive:
    for member in archive:
        parts = member.name.split('/')
        if (not member.isfile() or len(parts) != 5 or parts[1:4] != ['api', 'v01', 'csv']
                or not parts[4].endswith('.csv')):
            continue
        text = archive.extractfile(member).read().decode('utf-8-sig', errors='replace')
        for row in csv.DictReader(io.StringIO(text)):
            rows.append({k.lower(): v for k, v in row.items() if k and v is not None})
json.dump(rows, sys.stdout, ensure_ascii=True)
