export function proteinRecord(fields, release) {
  const [accession,protein,genes,organism,taxId,existence,score]=fields;
  if (!/^[A-Z0-9]{6,10}$/.test(accession || '') || !protein?.trim() || !organism?.trim() ||
      !/^\d+$/.test(taxId || '') || !/^\d{4}_\d{2}$/.test(release || '')) return null;
  if (/\b(weapon|firearm|ammunition|missile|ballistic|rifle|armament)s?\b/i.test(protein)) return null;
  let hash=2166136261;
  for (const c of accession) hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const shard=(hash>>>0)%16;
  return {id:'uniprot-'+accession.toLowerCase(),name:protein.trim().slice(0,500),type:'reference',
    domain:'biology',virtual:true,pack:'uniprot-'+shard,
    summary:('UniProtKB/Swiss-Prot · '+organism+' · '+accession).slice(0,240),
    url:'https://www.uniprot.org/uniprotkb/'+accession+'/entry',
    source:'https://www.uniprot.org/UniProt/',tags:['biology','protein','uniprot','swiss-prot'],
    aliases:[accession,...String(genes || '').split(/\s+/).filter(g=>g && g.length<=80)].slice(0,12),
    pricing:'unknown',reviewedAt:null,uniprotSource:{accession,organism,taxId,existence:existence || null,
      annotationScore:score && Number.isFinite(Number(score)) ? Number(score) : null,release,reviewed:true}};
}
