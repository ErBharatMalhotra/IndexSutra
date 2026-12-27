import csv, hashlib, io, json, os, pathlib, shutil, sys, time, urllib.error, urllib.request, zipfile
csv.field_size_limit(2**31-1)
ROOT=pathlib.Path(".cache/crates-registry")
ROOT.mkdir(parents=True,exist_ok=True)
class RemoteZip(io.RawIOBase):
    def __init__(self):
        self.url="https://static.crates.io/db-dump.zip"
        self.pos=0; self.start=-1; self.data=b""; self.etag=None
        with self.request("bytes=0-0") as r:
            self.size=int(r.headers["Content-Range"].split("/")[-1])
        if not self.etag: raise IOError("Archive must have a stable ETag")
        self.blocks=ROOT/"blocks"/hashlib.sha256(self.etag.encode()).hexdigest()[:20]
        self.blocks.mkdir(parents=True,exist_ok=True)
    def request(self,rng):
        headers={"Range":rng,"User-Agent":"IndexSutra/1.0 (https://github.com/ErBharatMalhotra/IndexSutra)"}
        if self.etag: headers["If-Match"]=self.etag
        for attempt in range(5):
            try:
                r=urllib.request.urlopen(urllib.request.Request(self.url,headers=headers),timeout=120)
                if r.status!=206: raise IOError("Range not supported")
                tag=r.headers.get("ETag")
                if self.etag and tag!=self.etag: raise IOError("Archive changed")
                self.etag=tag
                return r
            except urllib.error.HTTPError as e:
                if e.code not in (429,500,502,503,504) or attempt==4: raise
                time.sleep(5*2**attempt)
            except urllib.error.URLError:
                if attempt==4: raise
                time.sleep(5*2**attempt)
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self,offset,whence=0):
        p=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset
        if p<0: raise ValueError("Negative seek")
        self.pos=p;return p
    def read(self,size=-1):
        if size<0: size=self.size-self.pos
        size=min(size,max(0,self.size-self.pos));out=bytearray()
        while size:
            if not self.start<=self.pos<self.start+len(self.data):
                block=16*1024*1024
                start=(self.pos//block)*block;end=min(self.size-1,start+block-1)
                path=self.blocks/(str(start)+".bin")
                if path.exists(): data=path.read_bytes()
                else:
                    with self.request(f"bytes={start}-{end}") as r:
                        if r.headers.get("Content-Range")!=f"bytes {start}-{end}/{self.size}": raise IOError("Archive changed")
                        data=r.read()
                    if len(data)!=end-start+1: raise IOError("Short range")
                    temp=path.with_suffix(".tmp");temp.write_bytes(data);temp.replace(path)
                    print("Fetched block",start,flush=True)
                if len(data)!=end-start+1: raise IOError("Invalid cached block")
                self.data=data;self.start=start
            off=self.pos-self.start;n=min(size,len(self.data)-off)
            out.extend(self.data[off:off+n]);self.pos+=n;size-=n
        return bytes(out)
def rows(z,name):
    with z.open("data/"+name+".csv") as raw:
        yield from csv.DictReader(io.TextIOWrapper(raw,encoding="utf8",newline=""))
with zipfile.ZipFile(RemoteZip()) as z:
    metadata=json.loads(z.read("metadata.json"))
    manifest_path=ROOT/"manifest.json";output=ROOT/"records.jsonl"
    if manifest_path.exists() and output.exists():
        prior=json.loads(manifest_path.read_text(encoding="utf8"))
        if prior["timestamp"]==metadata["timestamp"]:
            shutil.rmtree(z.fp.blocks)
            print("Using verified extracted snapshot",flush=True);sys.exit(0)
    categories={r["id"]:r["slug"] for r in rows(z,"categories")}
    by_crate={}
    for r in rows(z,"crates_categories"):
        slug=categories.get(r["category_id"])
        if slug: by_crate.setdefault(r["crate_id"],set()).add(slug)
    defaults={r["version_id"]:r["crate_id"] for r in rows(z,"default_versions")}
    versions={}
    for r in rows(z,"versions"):
        crate=defaults.get(r["id"])
        if crate and crate==r["crate_id"] and r["yanked"] in ("f","false","0"):
            versions[crate]=(r["num"],r["license"] or "")
    print("Read",len(versions),"default versions",flush=True)
    count=0
    with (ROOT/"records.tmp").open("w",encoding="utf8",newline="\n") as out:
        for r in rows(z,"crates"):
            id=r["id"];version=versions.get(id)
            if not version: continue
            record={"id":int(id),"name":r["name"],"updated":r["updated_at"][:10],
                    "version":version[0],"license":version[1],"categories":sorted(by_crate.get(id,()))}
            out.write(json.dumps(record,ensure_ascii=False,separators=(",",":"))+"\n");count+=1
    if count<100000: raise ValueError("Incomplete crates snapshot")
    (ROOT/"records.tmp").replace(output)
    manifest={**metadata,"etag":z.fp.etag,"indexedCandidates":count,"members":["data/crates.csv","data/versions.csv",
              "data/default_versions.csv","data/categories.csv","data/crates_categories.csv"]}
    manifest_path.write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf8")
    print("Extracted",count,"crates",flush=True)
    shutil.rmtree(z.fp.blocks)

