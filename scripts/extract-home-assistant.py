import json
import sys
import tarfile

rows = []
with tarfile.open(sys.argv[1], 'r|gz') as archive:
    for member in archive:
        parts = member.name.split('/')
        if (not member.isfile() or len(parts) != 5 or parts[1:3] != ['homeassistant', 'components']
                or parts[4] != 'manifest.json'):
            continue
        try:
            item = json.load(archive.extractfile(member))
        except (ValueError, UnicodeError):
            continue
        rows.append([parts[3], {k: item.get(k) for k in
                     ('domain', 'name', 'categories', 'iot_class', 'integration_type', 'quality_scale')}])
json.dump(rows, sys.stdout, ensure_ascii=True)
