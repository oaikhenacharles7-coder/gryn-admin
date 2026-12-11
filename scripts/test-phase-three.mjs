import path from 'node:path';
import { pathToFileURL } from 'node:url';
const backend = pathToFileURL(path.resolve(process.env.GRYN_BACKEND_DIR || '../gryn-crm-backend') + '/');
const source = (file) => import(new URL(file, backend));
const { fixture } = await source('tests/phase-one-db.mjs');
const { migrate, taskDay } = await source('lib/gryn/enterprise.mjs');
const { readWorkspace } = await source('lib/gryn/storage.mjs');
const { securitySchema } = await source('lib/gryn/security.mjs');
const { mfaSchema } = await source('lib/gryn/mfa.mjs');
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
const randomKey = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
const focus = process.env.GRYN_FOCUS_DASHBOARD === 'true';
const dashboardSelector = focus ? '.focus-dashboard' : '.dashboard-home';
const workflow = process.env.GRYN_WORKFLOW_AUTOMATION === 'true';
const legacy = process.env.GRYN_TEST_LEGACY === 'true';
const faults = process.env.GRYN_TEST_FAULTS === 'true';
const env = {
  CRM_SAVE_RETRY: String(faults),
  CRM_ROUTINE_MAINTENANCE: String(faults),
  CRM_WORKFLOW_AUTOMATION: String(workflow),
  CRM_ENABLED: 'true',
  CRM_STAFF_MODULES: String(!legacy),
  CRM_FAST_STAFF_POLL: String(!legacy),
  CRM_SECURITY_V2: String(!legacy),
  CRM_BACKUP_SIGNING_KEY: randomKey(),
  MFA_ENCRYPTION_KEY: randomKey(),
};
globalThis.__phaseOneEnv = env;
// No live bindings, documents or mail connections in this route test.
const virtual = {
  'cloudflare:workers': 'export const env=globalThis.__phaseOneEnv',
  'cloudflare:sockets': 'export function connect(){throw Error("Unexpected socket")}',
  'pdf-lib':
    'export class PDFDocument{};export class PDFDict{};export class PDFArray{};export class PDFName{};export class PDFRef{};export class PDFString{};export class PDFHexString{};export class PDFNumber{}',
  'postal-mime': 'export default class PostalMime{}',
};
const hooks = registerHooks({
  resolve(id, ctx, next) {
    if (Object.hasOwn(virtual, id))
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(virtual[id]) };
    return next(id, ctx);
  },
});
const { default: worker } = await source('worker.mjs');
hooks.deregister();
async function setup(s = migrate()) {
  const { sql, db } = await fixture(s);
  env.DB = db;
  env.CRM_PRIVILEGED_MFA = 'false';
  sql.exec(
    'DROP TABLE mfa_accounts;' +
      mfaSchema +
      securitySchema +
      readFileSync(new URL('migrations/phase-two.sql', backend), 'utf8') +
      'CREATE TABLE uploads(id TEXT PRIMARY KEY, actor TEXT, type TEXT);',
  );
  const blobs = new Map();
  env.BUCKET = {
    put: (k, v) => blobs.set(k, Buffer.from(v)),
    delete: (k) => blobs.delete(k),
    list: ({ prefix }) => ({
      objects: [...blobs.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
    }),
    get(k) {
      const v = blobs.get(k);
      if (v)
        return {
          body: v,
          text: () => v.toString(),
          json: () => JSON.parse(v),
          arrayBuffer: () => new Uint8Array(v).buffer,
        };
    },
  };
  return { sql, db, blobs };
}
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sampleMail = require('../staging/api/sample-mail.cjs');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
const root = process.cwd() + '/.vercel/output/static';
try {
  for (const [file, actor, width] of [
    ['dashboard', 'demo-owner', 1400],
    ['staff', 'staff-1', 390],
  ]) {
    const state = migrate();
    state.tasks = [{ id: 't1', day: taskDay(), text: 'Check case', done: false, staffId: actor }];
    if (workflow) {
      state.leads.push({id:'queue-lead',name:'Queue example',staffId:actor,applicationId:'queue-app',attendedAt:new Date().toISOString()});
      state.applications.push({id:'queue-app',leadId:'queue-lead',status:'Application submitted',documents:[]});
    }
    const { sql, db } = await setup(state);
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(4300);
    const errors = [],
      logs = [],
      features = [];
    let interruptMail = true;
    let initialFailure = faults, queueFailure = faults, dropConfirmation = faults;
    const receipts = [];
    let replayed = false;
    if (width < 500) await p.addInitScript(() => localStorage.setItem('gryn-theme', 'dark'));
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('ERR', e.stack?.slice(0, 275));
    });
    await p.addInitScript(() => {
      window.structuredClone ??= (o) => JSON.parse(JSON.stringify(o));
      AbortSignal.timeout ??= () => new AbortController().signal;
      crypto.randomUUID ??= () =>
        Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
      Array.prototype.at ??= function (i) {
        return this[i < 0 ? this.length + i : i];
      };
      Object.hasOwn ??= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    });
    await p.route('**/*', async (route) => {
      const req = route.request(),
        u = new URL(req.url()),
        path = u.pathname;
      if (u.host !== 'localhost' || decodeURIComponent(path).includes('..')) return route.abort();
      if (initialFailure && path.endsWith('/state') && req.method()==='GET') {
        initialFailure=false;
        return route.fulfill({status:503,json:{error:'Temporary interruption'}});
      }
      if (queueFailure && path.endsWith('/workflow')) {
        queueFailure=false;
        await new Promise(resolve=>setTimeout(resolve,350));
        return route.abort();
      }
      if (path.startsWith('/features/')) features.push(path);
      if (interruptMail && path.startsWith('/features/staff-email-')) {
        interruptMail = false;
        return route.abort();
      }
      if (/^\/api\/gryn\/(state|workflow|case-workspace|modules\/|security\/)/.test(path)) {
        const r = await worker.fetch(
          new Request('https://example.test' + path + u.search, {
            method: req.method(),
            headers: { ...req.headers(), origin: 'https://example.test', Cookie: 'gryn_session=' + actor },
            body: req.postData() || undefined,
          }),
          env,
        );
        const data = await r.json();
        if (faults && path.endsWith('/state') && req.method()==='POST' && r.ok &&
            req.postDataJSON().changes.some(c=>c.key==='tasks'&&c.id==='t1')) {
          receipts.push(req.postDataJSON()._requestId);
          if (dropConfirmation) {
            dropConfirmation=false;
            return route.abort();
          }
          replayed=data.replayed===true;
        }
        logs.push([path, r.status, !!data.patch, req.method()]);
        if (!r.ok) console.log('HTTP', r.status, data.error);
        return route.fulfill({ status: r.status, json: data });
      }
      if (focus && path.startsWith('/api/gryn/staff-mail/')) {
        let status = 200;
        const response = {
          status(code) { status = code; return this; },
          json(data) { return route.fulfill({ status, json:data }); },
        };
        return sampleMail({method:req.method(),body:req.postData()?req.postDataJSON():undefined},response,path,u.searchParams);
      }
      if (path.startsWith('/api/'))
        return route.fulfill({
          json: {
            connected: true,
            networkEnabled: true,
            email: 'test@example.org',
            messages: [],
            folder: 'inbox',
            cases: [],
            accounts: [],
            items: [],
          },
        });
      return route.fulfill({
        path: root + path,
        ...(path.endsWith('.mjs') ? { contentType: 'application/javascript' } : {}),
      });
    });
    try {
      await p.goto('http://localhost/' + file + '.html', { waitUntil: 'domcontentloaded' });
      await p.waitForSelector(dashboardSelector);
      assert.equal(initialFailure,false);
      if (width < 500) assert.ok(await p.locator('[data-theme=dark]').count());
      assert.equal(features.length, 0);
      assert.equal(await p.locator('style[data-source="mailbox.css"]').count(), 0);
      const go = async (key) => {
        await p.evaluate((k) => (location.hash = k), key);
        await p.waitForSelector('body[data-page="' + key + '"]', { state: 'attached' });
      };
      const queue = p.locator('[data-workflow-queue]');
      assert.equal(await queue.count(), workflow ? 1 : 0);
      if (workflow) {
        assert.ok(!logs.some(([k]) => k.endsWith('/workflow')));
        if (focus) {
          assert.ok(await p.locator('.focus-dashboard .focus-stat').count() === 4);
          assert.equal(await p.locator('#title').isVisible(), false);
          await p.getByRole("heading", { name: "Today’s work" }).waitFor();
          assert.equal(await p.locator(".focus-nav-item .nav-title").allTextContents().then(labels => labels.includes("Today")), true);
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), true);
          if (process.env.GRYN_SCREENSHOTS === 'true') await p.screenshot({ path: file + '-focus.png', fullPage: true });
          await p.getByRole('button', { name: 'Open work queue' }).click();
        } else await queue.locator('summary').click();
        if (faults) {
          await queue.getByRole('button',{name:'Retry'}).click();
          assert.equal(queueFailure,false);
        }
        await queue.getByText('Complete task · Check case').waitFor();
        await queue.locator('article').filter({hasText:'Queue example'}).getByRole('button',{name:'Follow-ups'}).click();
        await p.waitForSelector('#dialog [data-case-workspace][data-app="queue-app"]');
        await p.waitForFunction(() => document.querySelector('#dialog [data-scope]')?.textContent.includes('Queue example'));
        await p.keyboard.press('Escape');
        await queue.getByRole('button', {name: /^Today/}).click();
        await queue.getByText('Complete task · Check case').waitFor();
        assert.ok(await queue.evaluate(q => q.scrollWidth <= q.clientWidth + 2));
        await queue.getByRole('button', {name:'Open Tasks'}).first().click();
        await p.waitForSelector('body[data-page="tasks"]', {state:'attached'});
      } else await go('tasks');
      await p.locator('input[data-task="t1"]').check();
      await p.waitForTimeout(1300);
      if (faults) {
        for(let attempt=0;attempt<35&&!replayed;attempt++) await p.waitForTimeout(100);
        assert.equal(replayed,true,'lost acknowledgement must replay the same save');
        assert.equal(receipts.length,2);
        assert.ok(receipts[0] && receipts[0]===receipts[1]);
        assert.equal(sql.prepare('SELECT count(*) AS n FROM request_receipts WHERE actor=? AND request_id=?').get(actor,receipts[0]).n,1);
        assert.equal(sql.prepare("SELECT count(*) AS n FROM crm_change_log WHERE collection='tasks' AND record_key='t1'").get().n,1);
      }
      assert.ok(
        logs.some(([k, s, patch, m]) => k.endsWith('/state') && s === 200 && patch !== legacy && m === 'POST'),
      );
      assert.equal((await readWorkspace(db)).state.tasks.find((t) => t.id === 't1').done, true);
      if (workflow) {
        await queue.locator('summary').click();
        await queue.getByRole('button', { name: 'Refresh' }).waitFor();
        assert.equal(await queue.getByText('Complete task · Check case').count(), 0);
        await queue.locator('summary').click();
      }
      if (!legacy)
        for (const key of ['leads', 'applications', 'tasks', 'notifications']) {
          await go(key);
          await p.getByText('Quick list', { exact: true }).first().click();
          await p.waitForSelector('[data-list-root] [data-reload]:enabled');
          assert.ok(logs.some(([k, s]) => k.endsWith('modules/' + key) && s === 200));
          await p.getByText('Full register', { exact: true }).first().click();
        }
      if (focus && workflow) {
        await go('applications');
        const register = p.locator('.register-surface');
        await register.waitFor();
        const row = register.locator('tbody tr').filter({ hasText: 'Queue example' });
        assert.equal(await row.locator('[data-act=student360]').count(), 1);
        assert.equal(await row.locator('[data-act=studentApplications]').count(), 1);
        assert.equal(await row.getByText(/^Manage .*application/i).count(), 0);
        await row.locator('[data-act=student360]').click();
        await p.locator('#student-tab-overview[aria-selected=true]').waitFor();
        await p.keyboard.press('Escape');
        await row.locator('[data-act=studentApplications]').click();
        await p.locator('#student-tab-applications[aria-selected=true]').waitFor();
        assert.ok(await p.locator('#student-panel-applications [data-act=app]').count());
        assert.ok(await p.locator('#student-panel-applications [data-act=manageStudentApplications]').count());
        if (process.env.GRYN_SCREENSHOTS === 'true') await p.screenshot({path:file+'-profile.png'});
        await p.keyboard.press('Escape');
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), true);
        if (process.env.GRYN_SCREENSHOTS === 'true') await p.screenshot({path:file+'-register.png',fullPage:true});
      }
      for (const key of [
        'visa',
        'payments',
        'reports',
        'profile',
        ...(file === 'dashboard' ? ['monitor', 'staff', 'users', 'admin'] : []),
      ]) {
        await go(key);
        if (key === 'payments') {
          for (const tab of [
            'register',
            'vouchers',
            'payroll',
            'invoices',
            'budgets',
            'ledger',
            'financial',
            'overview',
          ]) {
            const choice = p.locator('[data-sub="' + tab + '"]').first();
            if (await choice.count()) await choice.evaluate((node) => node.click());
          }
        }
      }
      await go('settings');
      if (!legacy && file === 'dashboard') {
        await p.locator('[data-owner-controls] summary').click();
        await p.locator('[data-sessions]').click();
        await p
          .getByText(/This account/)
          .first()
          .waitFor();
        await p.locator('[data-collection]').selectOption('tasks');
        await p.locator('[data-record]').fill('t1');
        await p.locator('[data-owner-controls] button[data-history]').click();
        await p.waitForSelector('[data-results] summary');
      } else assert.equal(await p.locator('[data-owner-controls]').count(), 0);
      await go('social');
      await p.waitForSelector('#socialMediaWorkspace');
      await go('enquiries');
      await p.waitForSelector('#schoolEnquiriesWorkspace');
      await go('email');
      await p.locator('[data-feature=email] button').click();
      await p.waitForSelector('#staffEmailWorkspace');
      assert.equal(features.filter((f) => f.includes('staff-email-')).length, 2);
      assert.equal(await p.locator('style[data-source="mailbox.css"]').count(), 1);
      if (focus) {
        p.on('dialog', dialog => dialog.accept());
        await p.locator('[data-mail-open="1"]').click();
        await p.getByRole('heading',{name:'Conditional offer for sample application'}).waitFor();
        const reader = p.locator('[data-email-reader]');
        for (const name of ['Reply','Reply all','Forward','Archive','Spam','Delete']) {
          assert.ok(await reader.getByRole('button',{name,exact:true}).isVisible(),name);
        }
        await reader.getByText('More',{exact:true}).click();
        assert.ok(await reader.getByRole('button',{name:'High contrast'}).isVisible());
        await reader.getByText('More',{exact:true}).click();
        await reader.getByRole('button',{name:'Open attachment Offer checklist.txt'}).click();
        await reader.locator('.mail-file-preview pre').getByText('Offer checklist',{exact:false}).waitFor();
        assert.equal(await reader.getByRole('link',{name:'Download',exact:true}).getAttribute('download'),'Offer checklist.txt');
        if (process.env.GRYN_SCREENSHOTS === 'true') await p.screenshot({path:file+'-mail-actions.png',fullPage:true});
        await reader.getByRole('button',{name:'Reply',exact:true}).click();
        const dock = p.locator('[data-dock]');
        assert.equal(await dock.locator('input[name=to]').inputValue(),'admissions@example.test');
        await dock.getByRole('button',{name:'Discard',exact:true}).click();
        await reader.getByRole('button',{name:'Reply all',exact:true}).click();
        assert.equal(await dock.locator('input[name=cc]').inputValue(),'case-team@example.test');
        await dock.getByRole('button',{name:'Discard',exact:true}).click();
        await reader.getByRole('button',{name:'Forward',exact:true}).click();
        await dock.getByRole('button',{name:'Remove Offer checklist.txt'}).waitFor();
        await dock.locator('input[name=to]').fill('recipient@example.test');
        await dock.getByRole('button',{name:'Send test email'}).click();
        await p.getByText('Test email saved to Sample Sent. No email was sent.').waitFor();
        await reader.getByRole('button',{name:'Read next email'}).click();
        await p.getByRole('heading',{name:'Deposit deadline for January intake'}).waitFor();
        await reader.getByRole('button',{name:'Delete',exact:true}).click();
        await p.locator('[data-mail-open="2"]').waitFor({state:'detached'});
        await p.locator('[data-mail-open="1"]').click();
        await reader.getByRole('button',{name:'Archive',exact:true}).click();
        await p.locator('[data-mail-open="1"]').waitFor({state:'detached'});
        await p.locator('[data-mail-open="3"]').click();
        await reader.getByRole('button',{name:'Back to inbox'}).click();
        await p.locator('[data-mail-open="3"]').waitFor();
      }
      await go('dashboard');
      await p.waitForSelector(dashboardSelector);
      assert.equal(
        logs.some(([k, s]) => k.endsWith('activity') && s === 200),
        !legacy,
      );
      assert.deepEqual(errors, []);
      console.log(file, 'passed', features.length, logs.length);
    } catch (e) {
      console.log(file, logs, features, (await p.locator('body').innerText()).slice(-320));
      throw e;
    }
    await p.close();
    sql.close();
  }
} finally {
  await browser.close();
}
