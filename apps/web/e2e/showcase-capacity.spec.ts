import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

test('anonymous capacity comparison shows binding constraint and exports assumptions',async ({page})=>{
  await page.goto('/showcase');
  await expect(page.getByRole('heading',{name:'See how a bounded plan responds.'})).toBeVisible();
  await page.getByRole('button',{name:/Evaluate fixture/}).click();
  await expect(page.getByText(/Naive admits 4; historical average admits 4; BERTH admits 2/)).toBeVisible();
  await page.getByRole('slider',{name:/Assumed token budget/}).fill('0');
  await page.getByRole('button',{name:/Evaluate fixture/}).click();
  await expect(page.getByText(/binding token limit after unknown hold defers 4/)).toBeVisible();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download JSON'}).click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toBe('berth-synthetic-capacity-scenario.json');
});

test('restricted public arithmetic matches CP-SAT admission on identical-job fixtures',async ({page})=>{
  const root=resolve(process.cwd(),'../..');
  const virtualEnv=resolve(root,'.venv/bin/python');
  const python=existsSync(virtualEnv)?virtualEnv:'python';
  const code=`import json,sys
from berth.planner import Job,Problem,Window,plan
c=json.loads(sys.argv[1]); jobs=tuple(Job(id=f'job:{i}',release=0,deadline=1,duration=1,resources={'requests':2,'total_tokens':2000},priority=1) for i in range(c['jobs']))
problem=Problem(1,c['jobs'],jobs,(Window('requests',0,1,c['requests'],0),Window('total_tokens',0,1,max(0,c['tokens']-c['hold']),0)))
print(len(plan(problem)['schedule']))`;
  await page.goto('/showcase');
  for(const scenario of [
    {jobs:4,requests:10,tokens:6000,hold:2000},
    {jobs:4,requests:10,tokens:2000,hold:2000},
    {jobs:6,requests:2,tokens:20000,hold:0},
    {jobs:3,requests:10,tokens:10000,hold:0},
  ]){
    const expected=Number(execFileSync(python,['-c',code,JSON.stringify(scenario)],{cwd:root,encoding:'utf8'}).trim());
    await page.getByRole('slider',{name:'Planned jobs'}).fill(String(scenario.jobs));
    await page.getByRole('slider',{name:'Assumed request budget'}).fill(String(scenario.requests));
    await page.getByRole('slider',{name:'Assumed token budget'}).fill(String(scenario.tokens));
    await page.getByRole('slider',{name:'Unresolved token reservation'}).fill(String(scenario.hold));
    await page.getByRole('button',{name:/Evaluate fixture/}).click();
    await expect(page.getByText(new RegExp(`BERTH admits ${expected}\\.`))).toBeVisible();
  }
});

test('public evidence is candid and mobile scenario has no horizontal overflow',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/showcase');
  await expect(page.getByRole('heading',{name:'Check the claim, then inspect the source.'})).toBeVisible();
  await page.getByRole('button',{name:'Make it infeasible'}).click();
  await expect(page.getByText(/BERTH admits 0/)).toBeVisible();
  await expect(page.getByText(/A separate authenticated production OpenMinion run completed/)).toBeVisible();
  await expect(page.getByText(/Its profile is provisional/)).toBeVisible();
  await expect(page.getByRole('link',{name:'Inspect the bounded schedule failure receipt →'})).toHaveAttribute('href',/scheduled-run-truncated-20261218\.json$/);
  await expect(page.getByRole('link',{name:'Captioned judge walkthrough'})).toHaveAttribute('href',/berth-public-judge-walkthrough-20261218-captioned\.mp4$/);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
