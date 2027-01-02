import test from 'node:test';
import assert from 'node:assert/strict';
import {onetRecord} from '../src/onet.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('O*NET occupation and task records retain distinct identifiers',()=>{
 const row={onetsoc_code:'15-1252.00',title:'Software Developers',description:'Develop software.',task_id:123,task:'Design software.'};
 const occupation=onetRecord('occupation',row,'31.1'),task=onetRecord('task',row,'31.1');
 assert.equal(sourceKind(task),'onet');
 assert.equal(task.domain,'development');
 assert.notEqual(task.id,occupation.id);
 assert.deepEqual(validateResource(task),[]);
 assert.equal(onetRecord('task',{...row,task:'Weapon maintenance'},'31.1'),null);
});
