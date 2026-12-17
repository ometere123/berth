import {test,expect} from '@playwright/test';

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
