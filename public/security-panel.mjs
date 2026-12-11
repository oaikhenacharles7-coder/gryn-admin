import { requestJSON } from './network-retry.mjs';
const api = '/api/gryn/security/';
const date = (stamp) => new Date(stamp).toLocaleString();
export function mountSecurity(root, name, currentActor) {
  root.innerHTML = `<h2>Account security</h2>
 <p>Review signed-in devices and check changes to individual records.</p>
 <div class="inline-actions"><button class="secondary" data-sessions>Active sessions</button>
 <a href="/mfa.html">Authenticator settings</a></div>
 <h3>Record history</h3>
 <div class="inline-actions"><label>Record type <select data-collection></select></label>
 <label>Record ID <input data-record maxlength="200" autocomplete="off"></label>
 <button data-history class="secondary">View changes</button></div>
 <p role="status"></p><div data-results></div>`;
  const collection = root.querySelector('[data-collection]');
  const collections = {
    leads: 'Lead',
    applications: 'Application',
    staff: 'Staff',
    tasks: 'Task',
    visas: 'Visa',
    payments: 'Payment',
    vouchers: 'Voucher',
    invoices: 'Invoice',
    payslips: 'Payslip',
    budgets: 'Budget',
    studentTrash: 'Deleted student',
    referrals: 'Referral',
    officeFinance: 'Office finance',
    journals: 'Journal',
  };
  for (const [key, label] of Object.entries(collections)) collection.add(new Option(label, key));
  const results = root.querySelector('[data-results]'),
    msg = root.querySelector('[role=status]');
  let request = 0;
  function line(text) {
    const p = document.createElement('p');
    p.textContent = text;
    results.append(p);
    return p;
  }
  async function load(path, draw, notice = '') {
    const seq = ++request;
    msg.textContent = 'Checking…';
    results.replaceChildren();
    try {
      const data = await requestJSON(api + path, undefined, { attempts: 1, timeoutMs: 12000 });
      if (!root.isConnected || seq !== request) return;
      msg.textContent = notice;
      draw(data);
    } catch (e) {
      if (seq === request)
        msg.textContent = e.status === 401 ? 'Sign in again for this security check.' : e.message;
    }
  }
  function sessions(notice) {
    return load(
      'sessions',
      ({ sessions }) => {
        if (!sessions.length) line('No active sessions.');
        for (const item of sessions) {
          const row = line(
            [
              name(item.actor),
              item.device || 'Unknown device',
              date(item.issued),
              item.verified ? 'MFA verified' : 'MFA unverified',
            ].join(' · '),
          );
          if (item.current || item.actor === currentActor) {
            row.append(' · This account');
            continue;
          }
          const revoke = document.createElement('button');
          revoke.className = 'secondary smallbtn';
          revoke.textContent = 'Sign out account';
          row.append(' ', revoke);
          revoke.onclick = async () => {
            if (!confirm('Sign out ' + name(item.actor) + '? Unsaved work on their device may be interrupted.'))
              return;
            revoke.disabled = true;
            try {
              await requestJSON(api + 'revoke', { actor: item.actor, issued: item.issued }, { attempts: 1 });
              if (root.isConnected) await sessions('Account signed out.');
            } catch (e) {
              msg.textContent = e.status === 401 ? 'Sign in again before signing out another account.' : e.message;
              revoke.disabled = false;
            }
          };
        }
      },
      notice,
    );
  }
  root.querySelector('[data-sessions]').onclick = () => sessions();
  root.querySelector('[data-history]').onclick = () => {
    const record = root.querySelector('[data-record]').value.trim();
    if (!record) {
      msg.textContent = 'Enter a record ID.';
      return;
    }
    load('history?' + new URLSearchParams({ collection: collection.value, record }), ({ history }) => {
      if (!history.length) line('No recorded changes for this ID.');
      for (const h of history) {
        const details = document.createElement('details'),
          summary = document.createElement('summary');
        summary.textContent = [date(h.at), name(h.actor), h.operation, 'Revision ' + h.revision].join(' · ');
        details.append(summary);
        for (const [field, [before, after]] of Object.entries(h.changes.fields)) {
          const p = document.createElement('p');
          p.textContent = field + ' · ' + (before ?? '—') + ' → ' + (after ?? '—');
          details.append(p);
        }
        if (h.changes.otherFields)
          details.append(h.changes.otherFields + ' other field(s) changed. Values withheld.');
        results.append(details);
      }
    });
  };
}
