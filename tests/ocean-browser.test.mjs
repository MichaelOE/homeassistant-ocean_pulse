import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 await mkdir('test-results',{recursive:true});
 for(const viewport of [{width:1280,height:1000},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/demo.html');
  const card=page.locator('ocean-control-centre');
  await card.getByText('72 %',{exact:true}).first().waitFor();
  await page.waitForFunction(()=>{const c=document.querySelector('#card');return c?.twin?.asset && !c.twinHost.hidden;},{},{timeout:30000});
  assert.equal(await page.evaluate(()=>document.querySelector('#card').twin.nodes.has('Hinge_Door_FL')),true);
  await page.getByText('Simulated vehicle telemetry',{exact:true}).click();
  await page.locator('#simulation input[data-key="DOOR_FL_OPEN"]').check();
  await page.waitForFunction(()=>document.querySelector('#card').twin.current.FL>.95);
  assert.equal(await page.evaluate(()=>document.querySelector('#card').value('DOOR_FL_OPEN')),'Open');
  await card.getByRole('button',{name:'Unlock',exact:true}).click();
  await card.getByText('Demo: Unlock simulated. No vehicle command sent.').waitFor();
  await page.screenshot({path:'test-results/demo-'+viewport.width+'.png',fullPage:true});
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();}
