import {esc} from './view-controls.mjs';
import {lagosDay} from './time-summary.mjs';

export function parseCalendar(text) {
  const rows = [];
  let value = '', row = [], quoted = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i <= text.length; i++) {
    const char = text[i] ?? '\n';
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n')) {
      row.push(value.trim());
      value = '';
      if (char === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else value += char;
  }
  if (quoted || rows.shift()?.join(',').toLowerCase() !== 'date,title')
    throw Error('Use two columns headed Date and Title. Download the CSV template for an example.');
  if (!rows.length || rows.length > 500) throw Error('Choose a calendar with 1–500 events.');
  return rows.map(([date,title,...extra],i) => {
    if (extra.length || !title || title.length > 150 || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
      throw Error('Check row ' + (i+2) + '. Use YYYY-MM-DD and a title up to 150 characters.');
    return {date,title};
  });
}

export function installTeamDesk({state,actor,save,toast}) {
  const toolbar = document.createElement('div');
  toolbar.className = 'team-bar';
  document.querySelector('#storagewarning').before(toolbar);
  const modal = document.createElement('dialog');
  modal.className = 'team-sheet';
  document.body.append(modal);
  let busy = false;
  function paint() {
    const s = state();
    toolbar.hidden = !s.teamDesk;
    if (!s.teamDesk) return;
    const away = s.away?.[actor()];
    const staff = s.staff.find(u => u.id === actor());
    const greeting = s.notifications?.find(n => n.kind === 'birthday' && n.recipient === actor() &&
      lagosDay(Date.parse(n.at)) === s.teamDesk.today);
    const label = away ? 'Away since ' + new Date(away.since).toLocaleTimeString('en-GB',
      {timeZone:'Africa/Lagos',hour:'2-digit',minute:'2-digit'}) + ' WAT' : 'Available';
    toolbar.innerHTML = `<span class="team-status" data-away="${!!away}">${label}</span>
      <button type="button" data-availability>${away ? 'I’m back' : 'Set away'}</button>
      <button type="button" data-calendar>Team calendar</button>
      ${greeting ? `<strong>🎉 Happy birthday, ${esc(staff.name)}!</strong>` : ''}`;
    toolbar.querySelector('[data-calendar]').onclick = calendar;
    toolbar.querySelector('[data-availability]').onclick = away ? () => submit({action:'staffBack'}) : awayForm;
  }
  function show(title, html) {
    modal.innerHTML = `<div class="team-top"><h2>${title}</h2><button type="button" aria-label="Close">×</button></div>
      <p role="alert" hidden></p>${html}`;
    modal.querySelector('.team-top button').onclick = () => modal.close();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function error(message) {
    if (!modal.open) return toast(message);
    const alert = modal.querySelector('[role=alert]');
    alert.textContent = message;
    alert.hidden = false;
    modal.scrollTop = 0;
  }
  async function submit(body) {
    if (busy) return;
    busy = true;
    const controls = [...modal.querySelectorAll('button:not(:disabled)'), ...toolbar.querySelectorAll('button')];
    controls.forEach(b => b.disabled = true);
    const count = state().teamCalendar.length;
    try {
      await save(body);
      paint();
      if (body.action.startsWith('staff')) modal.close();
      else calendar();
      const messages = {
        staffAway:'Away started. Your work timer is paused.', staffBack:'Welcome back. Work time has resumed.',
        calendarImport:(state().teamCalendar.length - count) + ' new event(s) added.',
        calendarPush:'Published to staff notifications.', calendarRemove:'Event removed.', birthdaySave:'Birthday preference saved.'
      };
      toast(messages[body.action]);
    } catch (e) { error(e.message); }
    finally { busy = false; controls.forEach(b => b.disabled = false); }
  }
  modal.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  modal.addEventListener('close', () => modal.replaceChildren());
  function awayForm() {
    show('Set away', `<form><label>Reason for being away
      <textarea required maxlength="240" name="reason" rows="3" placeholder="For example, attending a school meeting"></textarea></label>
      <p>Management can see your reason. Work time pauses until you return.</p>
      <button class="primary">Start away time</button></form>`);
    modal.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const reason = e.target.elements.reason.value.trim();
      if (!reason) return error('Enter a reason before starting away time.');
      submit({action:'staffAway', reason});
    };
  }
  function calendar() {
    const {teamDesk:{today, manager, people}, teamCalendar:events} = state();
    const upcoming = events.filter(e => e.date >= today);
    const past = events.filter(e => e.date < today).reverse();
    function row(e) {
      const push = manager && !e.sentAt && e.date === today;
      return `<div class="team-event"><div><small>${esc(e.date)}</small><br><strong>${esc(e.title)}</strong></div>
        ${e.sentAt ? '<span>Published</span>' : ''}
        ${push ? `<button class="primary" data-publish="${esc(e.id)}">Publish to staff</button>` : ''}
        ${manager && !e.sentAt ? `<button data-remove="${esc(e.id)}">Remove</button>` : ''}</div>`;
    }
    show('Team calendar', `<p>${today} · Lagos time</p>
      ${manager ? `<p>Management receives a reminder the day before each event at 8 am. Publish to staff on the event date.</p>
      <details><summary>Upload yearly calendar</summary>
        <p>Export your spreadsheet as CSV. Repeated dates with the same title are skipped.</p>
        <a download="Gryn-calendar.csv" href="data:text/csv;charset=utf-8,Date%2CTitle%0A${today.slice(0,4)}-12-31%2CYear-end%20review%0A">Download CSV template</a>
        <input type="file" accept=".csv,text/csv" aria-label="Choose CSV calendar">
        <div data-preview></div></details>
      <details><summary>Birthdays · ${people.filter(p=>p.date).length} of ${people.length} recorded</summary>
        <p>Each person receives a private birthday greeting. Enter a month and day, for example 03-26. Clear the field to turn off a greeting.</p>
        <form><label>Account<select name="personId" required><option value="">Select an account</option>
          ${people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${p.group}${p.date ? '' : ' · Missing date'}</option>`).join('')}</select></label>
          <label>Month and day<input name="date" maxlength="5" pattern="[0-9]{2}-[0-9]{2}" placeholder="MM-DD"></label>
          <button class="primary">Save birthday</button></form></details>` : ''}
      <h3>Today and upcoming</h3>${upcoming.map(row).join('') || '<p>No upcoming events.</p>'}
      ${past.length ? `<details><summary>Past events (${past.length})</summary>${past.map(row).join('')}</details>` : ''}`);
    if (!manager) return;
    const form = modal.querySelector('form');
    form.elements.personId.onchange = () => {
      form.elements.date.value = people.find(p=>p.id === form.elements.personId.value)?.date || '';
    };
    form.onsubmit = e => {
      e.preventDefault();
      submit({action:'birthdaySave',personId:form.elements.personId.value,date:form.elements.date.value.trim()});
    };
    modal.querySelector('input[type=file]').onchange = async e => {
      const file = e.target.files[0];
      const preview = modal.querySelector('[data-preview]');
      preview.replaceChildren();
      if (!file) return;
      try {
        if (file.size > 500000) throw Error('Choose a CSV under 500 KB.');
        const events = parseCalendar(await file.text());
        if (file !== e.target.files[0] || !preview.isConnected) return;
        preview.innerHTML = `<p>${events.length} events · Review before importing</p>
          <ol>${events.map(event => `<li>${event.date} · ${esc(event.title)}</li>`).join('')}</ol>
          <button class="primary">Import calendar</button>`;
        preview.querySelector('button').onclick = () => submit({action:'calendarImport',events});
      } catch (err) { error(err.message); }
    };
    for (const b of modal.querySelectorAll('[data-publish]')) b.onclick = () => {
      if (confirm('Publish this event to all active staff now?')) submit({action:'calendarPush',id:b.dataset.publish});
    };
    for (const b of modal.querySelectorAll('[data-remove]')) b.onclick = () => {
      if (confirm('Remove this event from the calendar?')) submit({action:'calendarRemove',id:b.dataset.remove});
    };
  }
  return {paint, calendar};
}
