import { unpack } from './sync-view.mjs';
export const capabilities = typeof __GRYN_FEATURES__ === 'undefined' ? {} : __GRYN_FEATURES__;
function confirmationError() {
  return Object.assign(
    Error('Save confirmation is delayed. The CRM will verify this request automatically.'),
    { status: 503, accepted: true, retry: true },
  );
}
export function stateWriter(send = fetch, newId = () => crypto.randomUUID()) {
  let ticket;
  return async function write({ actor, version, changes, baseline, blocks, compact = true }) {
    const signature = JSON.stringify({ actor, version, changes });
    if (ticket?.signature !== signature) ticket = { signature, id: newId() };
    // Every retry uses the original request ID, including when a response was lost. The server stores a receipt atomically with the save.
    const headers = { 'Content-Type': 'application/json' };
    if (compact && blocks) {
      headers['X-Gryn-Save'] = 'blocks-v1';
      headers['X-Gryn-Blocks'] = blocks;
    }
    const response = await send('/api/gryn/state', {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ version, changes, _requestId: ticket.id }),
    });
    if (!response.ok) {
      const result = await response
        .json()
        .catch(() => ({ error: 'Save failed. Check the record before retrying.' }));
      return { response, result };
    }
    try {
      const result = await response.json();
      if (
        !Number.isSafeInteger(result.version) ||
        result.version < version ||
        (result.actor && result.actor !== actor) ||
        (result.patch && !headers['X-Gryn-Blocks'])
      )
        throw Error();
      const next = unpack(result, baseline);
      if (!next?.staff?.some((member) => member.id === actor)) throw Error();
      result.state = next;
      ticket = undefined;
      return { response, result };
    } catch {
      // Do not infer success from an unrelated newer snapshot. Retry this exact request ID.
      throw confirmationError();
    }
  };
}
export function activityClient(send = fetch) {
  let latest,
    posting = false,
    reading = false;
  async function publish(event) {
    latest = event;
    if (posting) return;
    posting = true;
    try {
      while (latest) {
        const next = latest;
        latest = null;
        const r = await send('/api/gryn/modules/activity', {
          method: 'POST',
          signal: AbortSignal.timeout(25000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
        if (!r.ok) throw Error('Activity update unavailable');
      }
    } finally {
      posting = false;
    }
  }
  async function read() {
    if (reading) return;
    reading = true;
    try {
      const r = await send('/api/gryn/modules/activity', { signal: AbortSignal.timeout(8000), cache: 'no-store' });
      if (!r.ok) throw Error('Activity report unavailable');
      return (await r.json()).presence;
    } finally {
      reading = false;
    }
  }
  return { publish, read };
}
