import test from 'node:test';
import assert from 'node:assert/strict';
import {homeAssistantIntegration} from '../src/home-assistant.js';
import {validateResource} from '../src/catalog.js';
import {sourceKind} from '../src/provenance.js';
test('Home Assistant manifests retain declared classes and pinned evidence',()=>{
 const sha='a'.repeat(40),item={domain:'mqtt',name:'MQTT',categories:['computers_network'],iot_class:'local_push',quality_scale:'platinum'};
 const row=homeAssistantIntegration('mqtt',item,sha);
 assert.equal(row.domain,'infrastructure');assert.equal(row.homeAssistantSource.iotClass,'local_push');
 assert.equal(sourceKind(row),'homeassistant');assert.deepEqual(validateResource(row),[]);
 assert.ok(row.source.includes(sha));assert.equal(homeAssistantIntegration('../mqtt',item,sha),null);
 assert.equal(homeAssistantIntegration('mqtt',item,'main'),null);
});
