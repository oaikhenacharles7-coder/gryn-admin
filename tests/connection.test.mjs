import test from 'node:test';
import assert from 'node:assert/strict';
import {requestJSON} from '../public/network-retry.mjs';

test('a non-JSON sign-in rejection preserves its status without retrying', async () => {
  let calls = 0;
  const send = async () => { calls++; return new Response('Sign in required', {status: 401}); };
  await assert.rejects(requestJSON('/api/gryn/state', undefined, {send, pause: async () => {}}), {status: 401});
  assert.equal(calls, 1);
});

test('a temporary non-JSON outage recovers on the next read', async () => {
  const responses = [new Response('Busy', {status: 503}), Response.json({version: 1})];
  const result = await requestJSON('/api/gryn/state', undefined, {send: async () => responses.shift(), pause: async () => {}});
  assert.equal(result.version, 1);
});
