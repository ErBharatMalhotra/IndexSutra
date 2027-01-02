import test from 'node:test';
import assert from 'node:assert/strict';
import {onetRecord} from '../src/onet.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {searchableText} from '../public/pack-filter.js';
test('O*NET occupation and task records retain distinct identifiers',()=>{
 const row={onetsoc_code:'15-1252.00',title:'Software Developers',description:'Develop software.',task_id:123,task:'Design software.'};
 const occupation=onetRecord('occupation',row,'31.1'),task=onetRecord('task',row,'31.1');
 assert.equal(sourceKind(task),'onet');
 assert.equal(task.domain,'development');
 assert.notEqual(task.id,occupation.id);
 assert.deepEqual(validateResource(task),[]);
 assert.equal(onetRecord('task',{...row,task:'Weapon maintenance'},'31.1'),null);
});
test('published O*NET occupations include searchable alternate job titles',async()=>{
 const rows=JSON.parse(gunzipSync(await readFile(new URL('../data/indexes/onet-development.json.gz',import.meta.url))));
 const occupation=rows.find(r=>r.onetSource.kind==='occupation' && r.aliases?.length);
 assert.ok(occupation);
 assert.ok(searchableText(occupation).includes(occupation.aliases[0].toLowerCase()));
});
