// Records the actual deployed public UI. This is a synthetic scenario walkthrough,
// not a model-backed workflow or a substitute for the final live demonstration.
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

const out=process.env.BERTH_VIDEO_DIR||'/tmp/berth-public-showcase-video';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}});
const page=await context.newPage();
await page.goto('https://berth-console-eight.vercel.app/showcase',{waitUntil:'networkidle'});
await page.waitForTimeout(9000);
await page.getByRole('heading',{name:'See how a bounded plan responds.'}).scrollIntoViewIfNeeded();
await page.waitForTimeout(6000);
await page.getByRole('button',{name:/Evaluate fixture/}).click();
await page.waitForTimeout(12000);
await page.getByRole('slider',{name:'Assumed token budget'}).fill('0');
await page.getByRole('button',{name:/Evaluate fixture/}).click();
await page.waitForTimeout(12000);
await page.getByRole('slider',{name:'Assumed token budget'}).fill('6000');
await page.getByRole('slider',{name:'Unresolved token reservation'}).fill('0');
await page.getByRole('button',{name:/Evaluate fixture/}).click();
await page.waitForTimeout(12000);
await page.evaluate(()=>window.scrollTo({top:0,behavior:'smooth'}));
await page.waitForTimeout(9000);
const video=page.video();
await context.close();
console.log(await video.path());
await browser.close();
