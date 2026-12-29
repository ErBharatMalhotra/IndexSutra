import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {root} from '../src/catalog.js';
import {scanPackedBuild} from '../src/packed-build.js';

test('unavailable packed records remain in source snapshots but leave published counts',async()=>{
 const registry=JSON.parse(readFileSync(join(root,'data/pack-registry.json')));
 const path=p=>join(root,'data/indexes',p.file);
 const spec=registry.filter(p=>p.source==='wikidataentities').sort((a,b)=>statSync(path(a)).size-statSync(path(b)).size)[0];
 const rows=JSON.parse(gunzipSync(readFileSync(path(spec))));
 const hidden=rows[0].id;
 const result=await scanPackedBuild([],[spec],{buildFilters:false,enricher:r=>r.id===hidden?null:r});
 assert.equal(result.packs[0].count,rows.length);
 assert.equal(result.packs[0].visibleCount,rows.length-1);
 assert.equal(result.total,rows.length-1);
 assert.equal(result.coverage.total.resources,rows.length-1);
 assert.deepEqual(result.overlays[hidden],{unavailable:true});
});
