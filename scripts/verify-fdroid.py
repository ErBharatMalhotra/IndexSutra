import base64, hashlib, os, pathlib, re, shutil, subprocess, sys, tempfile, zipfile
PIN = sys.argv[2].upper() if len(sys.argv)>2 else "43238D512C1E5EB2D6569F4A3AFBF5523418B82E0A3ED1552770ABB9A9C9CCAB"
if not re.fullmatch(r"[A-F0-9]{64}", PIN): raise ValueError("Invalid signing key fingerprint")
openssl = shutil.which("openssl") or (r"C:\Program Files\Git\usr\bin\openssl.exe" if os.name == "nt" else None)
if not openssl: raise RuntimeError("OpenSSL is required to verify the F-Droid index signature")
def digest(b): return base64.b64encode(hashlib.sha256(b).digest()).decode()
with zipfile.ZipFile(sys.argv[1]) as z, tempfile.TemporaryDirectory() as tmp:
    names = z.namelist()
    rsa = [n for n in names if re.fullmatch(r"META-INF/[^/]+\.RSA", n)]
    if len(rsa) != 1: raise ValueError("Expected one RSA signature")
    stem = rsa[0][:-4]
    root = pathlib.Path(tmp)
    for name, dest in [(rsa[0],"sig.der"),(stem+".SF","sig.sf")]:
        (root/dest).write_bytes(z.read(name))
    def run(*args):
        return subprocess.run([openssl,*map(str,args)],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout
    cert = run("pkcs7","-inform","DER","-in",root/"sig.der","-print_certs")
    (root/"cert.pem").write_bytes(cert)
    der = run("x509","-in",root/"cert.pem","-outform","DER")
    if hashlib.sha256(der).hexdigest().upper() != PIN: raise ValueError("Untrusted F-Droid signing key")
    run("cms","-verify","-binary","-inform","DER","-in",root/"sig.der","-content",root/"sig.sf",
        "-nointern","-certfile",root/"cert.pem","-noverify","-out",root/"verified.sf")
    sf = z.read(stem+".SF").decode("ascii").replace("\r\n ","")
    manifest = z.read("META-INF/MANIFEST.MF")
    if "SHA-256-Digest-Manifest: "+digest(manifest) not in sf.splitlines(): raise ValueError("Manifest digest mismatch")
    entry = z.read("entry.json")
    sections = manifest.split(b"\r\n\r\n")
    expected = ("Name: entry.json\r\nSHA-256-Digest: "+digest(entry)).encode()
    if expected not in sections: raise ValueError("Entry digest mismatch")
    sys.stdout.buffer.write(entry)

