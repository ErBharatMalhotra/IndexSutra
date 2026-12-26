import test from 'node:test';
import assert from 'node:assert/strict';
import { airportRecord } from '../src/ourairports.js';
import { validateResource } from '../src/catalog.js';
import { sourceKind } from '../src/provenance.js';
const airport={id:'1',ident:'KXYZ',type:'small_airport',name:'Example Airport',
  latitude_deg:'40',longitude_deg:'-75',elevation_ft:'100',continent:'NA',
  iso_country:'US',iso_region:'US-PA',municipality:'Example',scheduled_service:'no',
  icao_code:'KXYZ',iata_code:'XYZ'};
test('airport metadata preserves identifiers, location and service', () => {
  const row=airportRecord(airport,new Map([['US','United States']]));
  assert.deepEqual(validateResource(row),[]);
  assert.equal(sourceKind(row),'ourairports');
  assert.equal(row.pack,'ourairports-na');
  assert.equal(row.airportSource.country,'United States');
  assert.equal(row.airportSource.scheduledService,false);
  assert.equal(row.airportSource.latitude,40);
  assert.equal(airportRecord({...airport,latitude_deg:'91'},new Map()),null);
  assert.equal(airportRecord({...airport,ident:'../bad'},new Map()),null);
});
