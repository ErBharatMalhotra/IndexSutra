import csv
import io
import json
import sys

raw = open(sys.argv[1], 'rb').read()
try:
    text = raw.decode('utf-8-sig')
except UnicodeDecodeError:
    text = raw.decode('cp1252', errors='replace')
reader = csv.DictReader(io.StringIO(text, newline=''))
required = {'Pincode', 'Office Name', 'District', 'StateName'}
if not required.issubset(reader.fieldnames or []):
    raise ValueError('Unexpected India Post CSV columns')
rows = [{'pincode': r['Pincode'].strip(), 'officename': r['Office Name'].strip(),
         'districtname': r['District'].strip(), 'statename': r['StateName'].strip()} for r in reader
        if all(isinstance(r.get(k), str) for k in required)]
json.dump(rows, sys.stdout, ensure_ascii=True)
