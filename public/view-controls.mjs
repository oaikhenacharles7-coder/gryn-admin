const $ = (s) => document.querySelector(s),
  esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const button = (label, act, id = '', kind = 'secondary') =>
  `<button type="button" class="${kind} smallbtn" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const goBtn = (label, to) => `<button type="button" class="linkbtn" data-route="${to}">${label}</button>`;
const empty = (t) => `<div class="empty">${t}</div>`;
const badge = (s) =>
  `<span class="pill" style="--light:${/Rejected|Cancelled|frozen/i.test(s) ? '#fff0f1' : /Received|received|Enrolled|Authorised|Paid|Posted/.test(s) ? '#e7f5ed' : '#f2e8f8'};--tone:${/Rejected|Cancelled/i.test(s) ? '#bd6c7b' : /Received|Enrolled|Paid|Posted/.test(s) ? '#669f83' : '#9f72b3'}">${esc(s || 'In review')}</span>`;
function table(headers, rows) {
  return rows.length
    ? `<div class="tablewrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : empty('No records in this view. Add a record or change the filters.');
}
const panel = (title, body, action = '') =>
  `<section class="panel"><div class="panel-head"><h2>${title}</h2>${action}</div>${body}</section>`;

function selectOptions(options, value = '') {
  return options
    .map((x) => `<option value="${esc(x)}" ${x === value ? 'selected' : ''}>${esc(x)}</option>`)
    .join('');
}
const field = (label, name, value = '', type = 'text', required = false) =>
  `<div class="field"><label for="f-${name}">${label}${required ? ' *' : ''}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${required ? 'required' : ''} ${type === 'number' ? 'min="0" step="0.01"' : 'maxlength="200"'}></div>`;
const choose = (label, name, options, disabled = false) =>
  `<div class="field"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}" ${disabled ? 'disabled' : ''}>${options}</select></div>`;
const area = (label, name, value = '') =>
  `<div class="field full"><label for="f-${name}">${label}</label><textarea id="f-${name}" name="${name}" maxlength="6000">${esc(value)}</textarea></div>`;

export { $, esc, button, goBtn, empty, badge, table, panel, selectOptions, field, choose, area };
