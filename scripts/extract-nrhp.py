"""Extract only public factual fields from the NPS listed-properties workbook."""
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
with zipfile.ZipFile(sys.argv[1]) as book:
    strings = []
    if "xl/sharedStrings.xml" in book.namelist():
        with book.open("xl/sharedStrings.xml") as stream:
            for _, item in ET.iterparse(stream, events=("end",)):
                if item.tag == NS + "si":
                    strings.append("".join(t.text or "" for t in item.iter(NS + "t")))
                    item.clear()
    rows = []
    with book.open("xl/worksheets/sheet1.xml") as stream:
        sheet_data = None
        for event, row in ET.iterparse(stream, events=("start", "end")):
            if event == "start" and row.tag == NS + "sheetData":
                sheet_data = row
            if event != "end" or row.tag != NS + "row":
                continue
            values = {}
            for cell in row:
                column = re.match(r"[A-Z]+", cell.get("r", ""))
                if not column:
                    continue
                col = column.group()
                # Never retain street addresses, descriptions or other names.
                if col not in {"A", "C", "D", "E", "H", "J", "L", "M", "N", "T"}:
                    continue
                value = cell.findtext(NS + "v") or ""
                if cell.get("t") == "s" and value:
                    value = strings[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in cell.iter(NS + "t"))
                values[col] = value.strip()
            if row.get("r") == "1":
                if values.get("A") != "Ref#" or values.get("J") != "Restricted Address":
                    raise ValueError("Unexpected NPS workbook columns")
            else:
                rows.append(values)
            row.clear()
            if sheet_data is not None:
                sheet_data.clear()
    json.dump(rows, sys.stdout, separators=(",", ":"))
