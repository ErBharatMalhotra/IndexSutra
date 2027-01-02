import io, json, sys, zipfile, xml.etree.ElementTree as ET

with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    strings = []
    if 'xl/sharedStrings.xml' in archive.namelist():
        root = ET.fromstring(archive.read('xl/sharedStrings.xml'))
        strings = [''.join(t.text or '' for t in item.findall('.//m:t', ns)) for item in root]
    sheet = ET.fromstring(archive.read('xl/worksheets/sheet1.xml'))
    rows = []
    for row in sheet.findall('.//m:row', ns):
        cells = {}
        for cell in row.findall('m:c', ns):
            column = ''.join(c for c in cell.get('r', '') if c.isalpha())
            value = cell.findtext('m:v', default='', namespaces=ns)
            if cell.get('t') == 's' and value:
                value = strings[int(value)]
            elif cell.get('t') == 'inlineStr':
                value = ''.join(t.text or '' for t in cell.findall('.//m:t', ns))
            cells[column] = value
        if '--structure' in sys.argv:
            code, title = cells.get('B', ''), cells.get('C', '').strip()
            if code and title:
                rows.append([code, title])
        elif len(cells.get('A', '')) == 6 and cells['A'].isdigit() and cells.get('B'):
            rows.append([cells['A'], cells['B'].strip()])
    print(json.dumps(rows))
