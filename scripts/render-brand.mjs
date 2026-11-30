import { chromium } from 'playwright';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:256,height:256},deviceScaleFactor:1});
 await page.setContent('<style>html,body{margin:0;width:256px;height:256px;background:transparent}</style>'+await readFile('custom_components/ocean_control_centre/brand/icon.svg','utf8'));
 await page.locator('svg').screenshot({path:'custom_components/ocean_control_centre/brand/icon.png',omitBackground:true});
} finally {await browser.close();}
