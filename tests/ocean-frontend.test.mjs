import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const path=new URL('../custom_components/ocean_pulse/frontend/ocean-control-centre.js',import.meta.url);
const source=readFileSync(path,'utf8').replace('import.meta.url','"http://localhost/card.js"').replace('import.meta.url','"http://localhost/card.js"');
const sandbox={HTMLElement:class {},customElements:{get(){},define(){}},window:{},Intl,console};
vm.createContext(sandbox);
vm.runInContext(source+'\n globalThis.check={resolve,binaryLabel,missing,OceanControlCentre};',sandbox);
const {resolve,binaryLabel,missing,OceanControlCentre}=sandbox.check;
const row=(id,key,device='a',platform='ocean_pulse')=>({entity_id:id,unique_id:'VIN_'+key,device_id:device,platform});
test('exact device/domain/key, even when entity renamed',()=>{
 const rows=[row('button.renamed','doors_lock'),row('button.other','doors_lock','b'),row('button.bad','extra_doors_lock'),row('button.external','doors_lock','a','other')];
 assert.equal(resolve(rows,'a','button','doors_lock'),'button.renamed');
 assert.equal(resolve(rows,null,'button','doors_lock'),null);
 assert.equal(resolve(rows,'a','sensor','doors_lock'),null);
});
test('ambiguous and disabled targets rejected',()=>{
 const a=row('button.one','doors_lock'),b=row('button.two','doors_lock');
 assert.equal(resolve([a,b],'a','button','doors_lock'),null);
 assert.equal(resolve([{...a,disabled_by:'user'}],'a','button','doors_lock'),null);
});
test('lock polarity and missing states',()=>{
 assert.equal(binaryLabel('LOCK_STATUS','on'),'Unlocked');
 assert.equal(binaryLabel('LOCK_STATUS','off'),'Locked');
 assert.equal(missing({state:'unavailable'}),true);
 assert.equal(missing({state:'unknown'}),true);
});
test('demo and disabled controls cannot call services',async()=>{
 let calls=0;
 const card={busy:false,cfg:{demo:true,remote_controls:true},render(){},_hass:{callService(){calls++;}}};
 await OceanControlCentre.prototype.command.call(card,'button','doors_unlock','Unlock','press');
 assert.equal(calls,0);assert.match(card.notice,/simulated/);
 card.cfg={demo:false,remote_controls:false};
 await OceanControlCentre.prototype.command.call(card,'button','doors_unlock','Unlock','press');
 assert.equal(calls,0);
});
