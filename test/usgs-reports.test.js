import test from 'node:test';
import assert from 'node:assert/strict';
import {usgsPublication,usgsDomain} from '../src/usgs-publications.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('USGS numbered reports retain identifiers',()=>{
 const item={indexId:'sir20265086',title:'Water quality report',publicationType:{text:'Report'},publicationSubtype:{text:'USGS Numbered Series'},doi:'10.3133/sir20265086'};
 const row=usgsPublication(item);assert.deepEqual(validateResource(row),[]);assert.equal(sourceKind(row),'usgsreports');
 assert.equal(usgsPublication({...item,publicationSubtype:{text:'Journal Article'}}),null);
});
test('subject classification preserves distinct domains',()=>{
 assert.equal(usgsDomain('Groundwater quality in a watershed'),'environment');
 assert.equal(usgsDomain('Geothermal energy resources'),'energy');
 assert.equal(usgsDomain('Agriculture and cropland change'),'agriculture');
 assert.equal(usgsDomain('Geologic map of Nevada'),'geology');
});
