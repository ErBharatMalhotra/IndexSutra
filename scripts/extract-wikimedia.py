import gzip, json, re, sys
pattern = re.compile(r"^\((\d+),(-?\d+),'((?:\\.|''|[^'\\])*)',([01]),")
escapes = {"0":"\0","n":"\n","r":"\r","t":"\t","Z":"\x1a","b":"\b"}
def unescape(s):
    return re.sub(r"\\(.)|''", lambda m: escapes.get(m[1],m[1]) if m[1] else "'", s)
with gzip.open(sys.argv[1],"rt",encoding="utf-8") as f, open(sys.argv[2],"w",encoding="utf-8",newline="\n") as out:
    schema=[]
    for line in f:
        if line.startswith("  `page_"): schema.append(line.split("`")[1])
        if line.startswith("("):
            if schema[:4] != ["page_id","page_namespace","page_title","page_is_redirect"]:
                raise ValueError("Unexpected page schema")
            m=pattern.match(line)
            if not m: raise ValueError("Unrecognized page row")
            id, namespace, title, redirect = m.groups()
            if namespace != "0" or redirect != "0": continue
            title=unescape(title)
            if not title or any(ord(c)<32 for c in title): continue
            out.write(json.dumps([int(id),title],ensure_ascii=False)+"\n")

