import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const contract = {
  schema_version:'1.0', signature_algorithm:'Ed25519', issuer_id:'fixture-issuer',
  key_id:'fixture-key', content_sha256:'a'.repeat(64),
  body:{state:'SHARED',consent_scope:'AGGREGATE_ONLY',mode:'FIXTURE',demand_basis:'DECLARED',buckets:[{}]},
};
const trust = {algorithm:'Ed25519',issuer_id:'fixture-issuer',key_id:'fixture-key',public_key_base64:'Zml4dHVyZQ=='};
const base = {
  revision:1, expires_at:'2099-01-01T00:00:00Z', withdrawn_at:null, body_sha256:contract.content_sha256,
  body:{consent:{operator_opt_in:true},declared_runs_per_day:1,resource_envelope:{requests:2,total_tokens:500}},
  envelope:contract, trust,
};

test('owner exchanges only portable signed data after distinct import consent', async ({ page }) => {
  let imported=false;
  let withdrawn=false;
  let imports=0;
  await page.route('**/api/**', async route=>{
    const request=route.request();
    const full=new URL(request.url()).pathname;
    const path=full.slice(full.indexOf('/api/v1/'));
    const json=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify({data})});
    switch(path){
      case '/api/v1/session': return json({role:'owner',workspace_id:'fixture-tenant',csrf:'fixture-csrf'});
      case '/api/v1/usage': return json({mode:'SYNTHETIC_FIXTURE'});
      case '/api/v1/demand-contracts/import':
        imports+=1;
        expect(request.method()).toBe('POST');
        expect(request.headers()['x-berth-csrf']).toBe('fixture-csrf');
        expect(request.headers()['idempotency-key']).toBeTruthy();
        expect(request.postDataJSON()).toEqual({
          envelope:contract,trust,consent:{owner_confirmed:true,import_opt_in:true},capacity_reservation:false,
        });
        imported=true;
        return json({imported:true,capacity_reservation:false},201);
      case '/api/v1/demand-contracts/fixture-imported/withdraw':
        expect(request.method()).toBe('POST');
        withdrawn=true;
        return json({id:'fixture-imported',withdrawn:true});
      case '/api/v1/demand-contracts':
        return json([{...base,id:'fixture-source',workspace_id:'should-not-export'},...(imported?[{...base,id:'fixture-imported',provenance:'IMPORTED_SIGNED',withdrawn_at:withdrawn?'2026-12-18':null}]:[])]);
      case '/api/v1/operator/demand': throw new Error('The private workspace page must not query operator cohorts');
      default:return json([]);
    }
  });
  await page.goto('/app/demand-exchange');
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download signed contract'}).click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toBe('berth-demand-fixture-source-r1.json');
  const saved=JSON.parse(await readFile((await download.path())!,'utf8'));
  expect(saved).toEqual({envelope:contract,trust});

  const input=page.getByLabel('Signed contract JSON');
  const check=page.getByRole('checkbox',{name:/I consent to importing/});
  const button=page.getByRole('button',{name:'Verify and import contract'});
  await expect(button).toBeDisabled();
  await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{bad')});
  await expect(page.getByRole('alert').filter({hasText:'The file is not valid JSON.'})).toBeVisible();
  await expect(check).toBeDisabled();
  await input.setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});
  await expect(page.getByText(/Signature not yet verified/)).toBeVisible();
  await expect(button).toBeDisabled();
  expect(imports).toBe(0);
  await check.check();
  await button.click();
  await expect(page.getByText('Signed contract imported. No provider capacity was reserved.')).toBeVisible();
  await expect(page.getByText('IMPORTED SIGNED DATA')).toBeVisible();
  await expect(check).not.toBeChecked();
  expect(imports).toBe(1);
  await page.getByRole('button',{name:'Withdraw local import'}).click();
  await expect(page.getByText('WITHDRAWN',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Download signed contract'})).toHaveCount(1);
});

test('non-owner does not get an import form', async ({page})=>{
  await page.route('**/api/**',route=>route.fulfill({
    contentType:'application/json',
    body:JSON.stringify({data:new URL(route.request().url()).pathname.endsWith('/session')
      ?{role:'editor',workspace_id:'fixture-tenant',csrf:'fixture-csrf'}:[]}),
  }));
  await page.goto('/app/demand-exchange');
  await expect(page.getByText('Workspace contracts',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Import a signed demand contract'})).toHaveCount(0);
});
