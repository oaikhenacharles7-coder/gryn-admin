import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
const baseUrl=process.env.GRYN_LIVE_URL;
const authState=process.env.GRYN_AUTH_STORAGE_STATE;
test.describe('authenticated search @live',()=>{
  test.skip(!baseUrl||!authState||!existsSync(authState),'Explicit live URL and authenticated staff storage state are required; never claim this was tested without them.');
  test.use({storageState:authState||{cookies:[],origins:[]}});
  test('staff can open search and return real, source-linked results',async({page})=>{
    await page.goto(baseUrl,{waitUntil:'domcontentloaded'});
    await expect(page.locator('#schoolEnquiriesWorkspace')).toBeVisible({timeout:30000});
    await expect(page.locator('[data-open-enquiry]')).toBeVisible({timeout:30000});
    const count=await page.locator('.smart-search-metrics b').first().textContent();
    expect(Number(count)).toBeGreaterThan(0);
    await page.locator('[data-open-enquiry]').click();
    await page.locator('[name="course"]').fill(process.env.GRYN_TEST_COURSE||'MSc Management');
    await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});
    await page.locator('[name="country"]').selectOption({label:process.env.GRYN_TEST_COUNTRY||'United Kingdom'});
    await page.locator('[data-enquiry-form] button[type="submit"]').click();
    await expect(page.locator('[data-enquiry-status]')).toContainText('Search complete.',{timeout:150000});
    await expect(page.locator('.smart-compare')).toBeVisible();
    await expect(page.locator('.enquiry-course-link a').first()).toHaveAttribute('href',/^https:\/\//);
    // Capture only successful real results; never upload auth state, cookies or traces publicly.
    await page.screenshot({path:'test-results/authenticated-school-results.png',fullPage:true});
  });
});
