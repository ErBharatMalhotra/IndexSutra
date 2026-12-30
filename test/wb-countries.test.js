import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBankCountry} from '../src/worldbank-countries.js';
import {sourceKind} from '../src/provenance.js';
import {validateResource} from '../src/catalog.js';
test('World Bank profiles distinguish economies and aggregate groups',()=>{
 const row=worldBankCountry({id:'IND',name:'India',region:{id:'SAS',value:'South Asia'},incomeLevel:{value:'Lower middle income'}});
 assert.deepEqual(validateResource(row),[]);assert.equal(sourceKind(row),'wbcountries');
 assert.equal(row.domain,'geography');assert.equal(row.wbCountrySource.code,'IND');
 assert.equal(worldBankCountry({id:'WLD',name:'World',region:{id:'NA'}}).domain,'finance');
 assert.equal(worldBankCountry({id:'../bad',name:'Invalid'}),null);
});
