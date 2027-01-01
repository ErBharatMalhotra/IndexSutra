import test from 'node:test';
import assert from 'node:assert/strict';
import {planetaryNames} from '../src/planetary-names.js';
import {sourceKind} from '../src/provenance.js';

const row=(id,name,status)=>`<tr><td class="featureIDColumn hidden">${id}</td>
  <td class="featureNameColumn hidden"><a href="/Feature/${id}">${name}</a></td>
  <td class="targetColumn hidden">Mars</td><td class="featureTypeColumn hidden">Crater, craters</td>
  <td class="approvalStatusColumn hidden"><span>${status}</span></td></tr>`;
const table=rows=>'<tbody id="results_body">'+rows+'</tbody>';
test('indexes only approved planetary names and decodes entities',()=>{
  const records=planetaryNames(table(row(42,'A &amp; B','Approved')+row(43,'Pending','Proposed')));
  assert.equal(records.length,1);
  assert.equal(records[0].name,'A & B');
  assert.equal(records[0].url,'https://planetarynames.wr.usgs.gov/Feature/42');
  assert.equal(sourceKind(records[0]),'planetarynames');
});
test('rejects missing tables and duplicate IDs',()=>{
  assert.throws(()=>planetaryNames('unavailable'));
  assert.throws(()=>planetaryNames(table(row(1,'One','Approved')+row(1,'Two','Approved'))));
});
