"""Read selected public sports facts from a checksum-verified F1DB SQLite ZIP."""
import json
import sqlite3
import sys
import tempfile
import zipfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    target = Path(tmp) / "f1db.db"
    with zipfile.ZipFile(sys.argv[1]) as archive:
        with archive.open("f1db.db") as source, target.open("wb") as output:
            import shutil
            shutil.copyfileobj(source, output)
    db = sqlite3.connect(target.as_uri() + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    queries = {
        "races": """select r.id,r.year,r.round,r.grand_prix_id as slug,r.date,
          g.full_name as name,c.full_name as circuit from race r
          join grand_prix g on g.id=r.grand_prix_id join circuit c on c.id=r.circuit_id""",
        "circuits": """select c.id as slug,c.full_name as name,c.place_name as place,
          n.name as country from circuit c left join country n on n.id=c.country_id""",
        "constructors": """select c.id as slug,c.full_name as name,n.name as country
          from constructor c left join country n on n.id=c.country_id""",
        "drivers": """select d.id as slug,d.full_name as name,n.name as country
          from driver d left join country n on n.id=d.nationality_country_id""",
    }
    data = {kind: [dict(row) for row in db.execute(query)] for kind, query in queries.items()}
    db.close()
    json.dump(data, sys.stdout, separators=(",", ":"))
