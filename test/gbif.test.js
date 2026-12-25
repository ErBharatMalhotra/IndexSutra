import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKBONE, gbifSpecies } from '../src/gbif.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';

test('GBIF accepts only backbone species with accepted status', () => {
  const row={key:2435099,scientificName:'Homo sapiens Linnaeus, 1758',canonicalName:'Homo sapiens',
    rank:'SPECIES',taxonomicStatus:'ACCEPTED',datasetKey:BACKBONE,kingdom:'Animalia',family:'Hominidae',genus:'Homo'};
  const record=gbifSpecies(row);
  assert.deepEqual(validateResource(record),[]);
  assert.equal(sourceKind(record),'gbif');
  assert.deepEqual(record.aliases,['Homo sapiens']);
  assert.equal(gbifSpecies({...row,taxonomicStatus:'SYNONYM'}),null);
  assert.equal(gbifSpecies({...row,datasetKey:'other'}),null);
});
