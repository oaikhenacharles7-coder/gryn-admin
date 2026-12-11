import test from 'node:test';
import assert from 'node:assert/strict';
import { activityClient, stateWriter } from '../public/workspace-client.mjs';
import { pageOf } from '../public/module-lists.mjs';
import { frontendOptions } from '../scripts/dashboard-build.mjs';

const baseline = { staff: [{ id: 'one' }], tasks: [{ id: 'a', done: false }], oldAccess: [{}] };
const draft = {
  actor: 'one',
  version: 1,
  changes: [{ key: 'tasks', id: 'a', value: { id: 'a', done: true } }],
  baseline,
  blocks: 'a'.repeat(24),
};
const compact = {
  version: 2,
  blocks: 'b'.repeat(24),
  patch: {
    shape: [
      ['staff', 1],
      ['tasks', 1],
    ],
    changed: [['tasks', 0, [{ id: 'a', done: true }]]],
  },
};
test('features require explicit configuration and the original endpoint still supports a full save', async () => {
  assert.equal(frontendOptions({ GRYN_READ_ONLY_PREVIEW:'true', VERCEL_ENV:'production' }).readOnlyPreview, false);
  assert.equal(frontendOptions({ GRYN_READ_ONLY_PREVIEW:'true', VERCEL_ENV:'preview' }).readOnlyPreview, true);
  assert.deepEqual(frontendOptions({}), { focus: false, readOnlyPreview: false, workflow: false, modules: false, security: false, saves: false });
  const write = stateWriter(async (url, options) => {
    assert.equal(url, '/api/gryn/state');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['X-Gryn-Blocks'], undefined);
    assert.deepEqual(JSON.parse(options.body), { version: 1, changes: draft.changes });
    return Response.json({ state: baseline, version: 2 });
  });
  assert.deepEqual((await write({ ...draft, compact: false })).result.state, baseline);
});
test('repeat only identical save requests under the same ID and reconstruct from the exact baseline', async () => {
  const ids = [];
  let count = 0;
  const write = stateWriter(
    async (url, opts) => {
      assert.equal(url, '/api/gryn/state');
      assert.equal(opts.headers['X-Gryn-Save'], 'blocks-v1');
      assert.equal(opts.headers['X-Gryn-Blocks'], draft.blocks);
      ids.push(JSON.parse(opts.body)._requestId);
      if (ids.length === 1) throw Error('lost reply');
      return Response.json(compact);
    },
    () => String(++count),
  );
  await assert.rejects(write(draft), /lost reply/);
  const { result } = await write(draft);
  assert.equal(result.state.tasks[0].done, true);
  assert.equal(result.state.oldAccess, undefined);
  assert.equal(baseline.tasks[0].done, false);
  await write({ ...draft, version: 2 });
  assert.deepEqual(ids, ['1', '1', '2']);
});
test('invalid accepted save triggers an authorised read only and rejects account changes', async () => {
  for (const actor of ['one', 'two']) {
    const calls = [];
    const save = stateWriter(async (url, opts) => {
      calls.push(opts.method || 'GET');
      return Response.json(opts.method ? { version: 2, patch: {} } : { version: 2, actor, state: baseline });
    });
    if (actor === 'one') assert.deepEqual((await save(draft)).result.state, baseline);
    else await assert.rejects(save(draft), (e) => e.accepted && e.status === 422);
    assert.deepEqual(calls, ['POST', 'GET']);
  }
});
test('list cursor includes the revision and old permissions cannot be applied', async () => {
  const data = { actor: 'one', version: 7, module: 'applications', next: null, items: [] };
  const cursor = { version: 7, after: 39 };
  const send = async (url) => {
    assert.equal(url, '/api/gryn/modules/applications?limit=40&version=7&after=39');
    return Response.json(data);
  };
  await pageOf('applications', 'one', cursor, send);
  await assert.rejects(pageOf('applications', 'two', cursor, send), /changed/);
  await assert.rejects(
    pageOf('applications', 'one', cursor, async () => new Response(null, { status: 409 })),
    /Refresh/,
  );
  await assert.rejects(pageOf('credentials', 'one', cursor, send), /unavailable/);
});
test('activity coalesces bursts on its own endpoint without changing application records', async () => {
  const posted = [];
  let release;
  const activity = activityClient(async (url, o) => {
    assert.equal(url, '/api/gryn/modules/activity');
    posted.push(JSON.parse(o.body).menu);
    if (posted.length === 1)
      await new Promise((resolve) => {
        release = resolve;
      });
    return Response.json({ updated: true });
  });
  const first = activity.publish({ menu: 'leads' });
  await activity.publish({ menu: 'tasks' });
  await activity.publish({ menu: 'applications' });
  release();
  await first;
  assert.deepEqual(posted, ['leads', 'applications']);
});
test('an unreadable success never replays the mutation on reconnect', async () => {
  const methods = [];
  const write = stateWriter(async (url, { method = 'GET' }) => {
    methods.push(method);
    return new Response('truncated');
  });
  await assert.rejects(write(draft), (e) => e.accepted);
  await assert.rejects(write(draft), (e) => e.accepted);
  assert.deepEqual(methods, ['POST', 'GET']);
});
