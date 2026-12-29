import {leadQueue} from './lead-priority.mjs';
const columns = {
  leads: [
    ['name', 'Student'],
    ['school', 'School'],
    ['course', 'Course'],
    ['status', 'Status'],
  ],
  applications: [
    ['leadId', 'Student'],
    ['school', 'School'],
    ['course', 'Course'],
    ['intake', 'Intake'],
    ['intakeYear', 'Year'],
    ['status', 'Status'],
  ],
  tasks: [
    ['day', 'Date'],
    ['staffId', 'Staff'],
    ['text', 'Task'],
    ['done', 'Completed'],
  ],
  notifications: [
    ['createdAt', 'Date'],
    ['title', 'Subject'],
    ['message', 'Message'],
    ['kind', 'Type'],
  ],
};
export async function pageOf(key, actor, cursor, send = fetch) {
  if (!Object.hasOwn(columns, key)) throw Error('List unavailable.');
  const q = new URLSearchParams({ limit: '40' });
  if (cursor) {
    q.set('version', cursor.version);
    q.set('after', cursor.after);
  }
  const response = await send('/api/gryn/modules/' + key + '?' + q, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 409) throw Error('The list changed. Refresh to start again.');
  if (response.status === 401) throw Error('Sign in again to view this list.');
  if (!response.ok) throw Error('Unable to load this list. Try again.');
  const d = await response.json();
  if (
    d.actor !== actor ||
    d.module !== key ||
    !Array.isArray(d.items) ||
    d.items.length > 40 ||
    !Number.isSafeInteger(d.version) ||
    (cursor && d.version !== cursor.version) ||
    (d.next !== null && (!Number.isSafeInteger(d.next) || d.next <= (cursor?.after ?? -1)))
  )
    throw Error('List changed. Reopen this page.');
  return d;
}
export function mountList(root, { key, actor, staffName, studentName, leadSnapshot, refreshLeads }) {
  const status = root.querySelector('[role=status]'),
    wrap = root.querySelector('.tablewrap');
  const back = root.querySelector('[data-back]'),
    next = root.querySelector('[data-next]');
  const refresh = root.querySelector('[data-reload]');
  let stack = [],
    following = null;
  async function show(pages) {
    next.disabled = back.disabled = refresh.disabled = true;
    status.textContent = 'Loading…';
    wrap.replaceChildren();
    try {
      const data = key==='leads' && leadSnapshot
        ? leadPage(leadSnapshot(),pages.at(-1))
        : await pageOf(key, actor, pages.at(-1));
      if (!root.isConnected) return;
      stack = pages;
      following = data.next === null ? null : { version: data.version, after: data.next };
      const table = document.createElement('table'),
        head = table.createTHead().insertRow();
      for (const [, title] of columns[key]) {
        const th = document.createElement('th');
        th.textContent = title;
        head.append(th);
      }
      const body = table.createTBody();
      for (const item of data.items) {
        const row = body.insertRow();
        for (const [col] of columns[key]) {
          const value = item[col];
          row.insertCell().textContent =
            col === 'staffId'
              ? staffName(value)
              : col === 'leadId'
                ? studentName(value)
                : col === 'done'
                  ? value
                    ? 'Yes'
                    : 'No'
                  : (value ?? '—');
        }
      }
      if (data.items.length) wrap.append(table);
      status.textContent = data.items.length
        ? 'Page ' + (stack.length + 1) + ' · ' + data.items.length + ' records'
        : 'No records available.';
      next.disabled = !following;
      back.disabled = !stack.length;
    } catch (e) {
      status.textContent = e.name === 'Error' ? e.message : 'Connection interrupted. Refresh to retry.';
    } finally {
      refresh.disabled = false;
    }
  }
  back.onclick = () => show(stack.slice(0, -1));
  next.onclick = () => show([...stack, following]);
  refresh.onclick = async () => {
    if (key==='leads' && leadSnapshot) {
      refresh.disabled = true;
      try { await refreshLeads(); }
      catch { status.textContent='Refresh failed. Please retry.'; refresh.disabled=false; return; }
      if (!root.isConnected) return;
    }
    return show([]);
  };
  return show([]);
}

// Order before pagination so a new arrival cannot be hidden on a later page.
export function leadPage({leads,applications,version},cursor) {
  if (cursor && cursor.version!==version) throw Error('The list changed. Refresh to start again.');
  const {rows,count}=leadQueue(leads,applications);
  const start=cursor?.after??0;
  const items=rows.slice(start,start+40).map((l,i)=>({
    name:l.name,school:l.school,course:l.course,status:start+i<count?'New · '+(l.status||'In review'):l.status
  }));
  return {items,version,next:start+40<rows.length?start+40:null};
}
