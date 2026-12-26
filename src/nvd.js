// Read the vulnerabilities array without retaining the full annual feed in memory.
export async function* nvdItems(stream) {
  let prefix='', started=false, ended=false, depth=0, quoted=false, escaped=false, parts=[];
  for await (let chunk of stream) {
    if (!Buffer.isBuffer(chunk)) chunk=Buffer.from(chunk);
    if (!started) {
      const text=prefix+chunk.toString('latin1'), match=/"vulnerabilities"\s*:\s*\[/.exec(text);
      if (!match) {
        if (text.length>4096) throw Error('Missing NVD vulnerabilities array');
        prefix=text; continue;
      }
      chunk=Buffer.from(text.slice(match.index+match[0].length),'latin1');
      started=true;
    }
    let start=depth ? 0 : -1;
    for (let i=0;i<chunk.length;i++) {
      const c=chunk[i];
      if (ended) continue;
      if (!depth) {
        if (c===93) { ended=true; continue; }
        if (c===44 || c===32 || c===10 || c===13 || c===9) continue;
        if (c!==123) throw Error('Invalid NVD array item');
        start=i; depth=1; continue;
      }
      if (quoted) {
        if (escaped) escaped=false;
        else if (c===92) escaped=true;
        else if (c===34) quoted=false;
      } else if (c===34) quoted=true;
      else if (c===123) depth++;
      else if (c===125 && --depth===0) {
        parts.push(chunk.subarray(start,i+1));
        yield JSON.parse(Buffer.concat(parts).toString('utf8'));
        parts=[]; start=-1;
      }
    }
    if (depth && start>=0) parts.push(chunk.subarray(start));
  }
  if (!started || !ended || depth) throw Error('Incomplete NVD feed');
}

export function nvdRecord(item, feedYear) {
  const c=item?.cve, id=c?.id;
  if (!/^CVE-\d{4}-\d{4,}$/.test(id || '') || !Number.isInteger(feedYear) ||
      feedYear<2002 || c.vulnStatus==='Rejected' || !/^\d{4}-\d\d-\d\dT/.test(c.published || '')) return null;
  const metrics=c.metrics || {};
  const metric=(metrics.cvssMetricV40 || metrics.cvssMetricV31 || metrics.cvssMetricV30 || metrics.cvssMetricV2 || [])[0];
  const score=metric?.cvssData?.baseScore, severity=metric?.cvssData?.baseSeverity || metric?.baseSeverity;
  const weaknesses=[...new Set((c.weaknesses || []).flatMap(w => (w.description || [])
    .map(d => d.value).filter(v => /^CWE-\d+$/.test(v || ''))))].sort().slice(0,8);
  return {
    id:'nvd-cve-' + feedYear + '-' + id.toLowerCase(),name:id,type:'reference',
    domain:'security',virtual:true,pack:'nvd-' + feedYear,
    summary:'NIST NVD vulnerability record · published ' + c.published.slice(0,10) +
      (Number.isFinite(score) ? ' · CVSS ' + score + (severity ? ' ' + severity : '') : ''),
    url:'https://nvd.nist.gov/vuln/detail/' + id,
    source:'https://nvd.nist.gov/vuln/data-feeds',
    tags:['security','vulnerability','cve','year-' + feedYear,...weaknesses.map(w => w.toLowerCase())],
    pricing:'unknown',reviewedAt:null,
    nvdSource:{id,published:c.published,lastModified:c.lastModified || null,
      status:c.vulnStatus || null,cvssScore:Number.isFinite(score) ? score : null,
      cvssVersion:metric?.cvssData?.version || null,severity:severity || null,weaknesses}
  };
}
