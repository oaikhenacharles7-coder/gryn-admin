import { panel, esc, empty, field, area, table, button, badge, choose, selectOptions } from './view-controls.mjs';
import { photoUploader } from './avatars.mjs';
import { entryDate } from './personal-workspace.mjs';
import { leadStatus } from './workflow.mjs';
import { ROLES, who, scoped, taskDay } from './enterprise.mjs';

function revenueText(amounts) {
  return Object.entries(amounts || {}).map(([currency,minor]) =>
    currency + ' ' + (minor/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})
  ).join(' · ') || 'No posted service revenue';
}

export function peopleViews({
  state,
  actor,
  isLeadership,
  staffName,
  dialog,
  addon,
  sub,
  personal,
  me,
  staffOptions,
  timeFor,
  route,
}) {
  function tasksView() {
    const today = taskDay();
    const leadership = isLeadership();
    const reports = state.staff.filter(
      (u) => u.id !== actor && !u.frozen && (leadership || u.managerId === actor),
    );
    const team = new Set(state.staff.filter(u => u.managerId === actor).map(u => u.id));
    const pending = [], completed = [];
    for (const task of state.tasks) {
      if (task.staffId !== actor && !leadership && !team.has(task.staffId)) continue;
      if (task.done) completed.push(task);
      else if (task.day <= today) pending.push(task);
    }

    // Checkbox completions are timestamped in the audit trail. Leadership actions also set completedAt.
    const latest = new Map();
    for (const event of state.audit || []) {
      if (event.action === 'Completed daily task' && !latest.has(event.recordId)) {
        latest.set(event.recordId, event.at);
      }
    }
    const finished = task => Math.max(Date.parse(task.completedAt) || 0,
      Date.parse(latest.get(task.id)) || 0, Date.parse(task.day) || 0);
    completed.sort((a, b) => finished(b) - finished(a));

    function row(t) {
      const id = esc(t.id);
      const controls = leadership && !t.done
        ? `<div class="tableactions">
            <button type="button" data-act="taskManage" data-id="${id}" data-task-operation="complete">Mark as complete</button>
            <button type="button" data-act="taskManage" data-id="${id}" data-task-operation="rollover">Move to next day</button>
          </div>`
        : '';
      return `<article class="taskitem ${t.done ? 'done' : ''}">
        <input aria-label="${t.done ? 'Reopen task' : 'Mark task complete'}" type="checkbox" data-task="${id}"
          ${t.staffId !== actor ? 'disabled' : ''} ${t.done ? 'checked' : ''}>
        <div><strong>${esc(t.text)}</strong>
          <small>${esc(staffName(t.staffId))} · Due ${esc(t.day)} · ${t.done ? 'Completed' : 'Pending'}${t.assignedBy ? ' · Assigned by ' + esc(staffName(t.assignedBy)) : ''}</small>
          <button type="button" data-act="taskFollowup" data-id="${id}">Follow up / view updates (${(t.followups || []).length})</button>
          ${controls}
        </div>
      </article>`;
    }
    const history = completed.length > 10
      ? `<details><summary>Show ${completed.length - 10} older completed tasks</summary>${completed.slice(10).map(row).join('')}</details>`
      : '';
    return panel(
      'Daily tasks',
      `<section data-task-list="pending"><h3>Pending (${pending.length})</h3>
        ${pending.map(row).join('') || empty('No pending tasks due today or earlier.')}</section>
        <form data-form="addTask" class="tools" style="margin-top:20px"><input name="text" placeholder="Add my own task…" aria-label="New daily task" required maxlength="500"><button class="primary">Add my task</button></form>
        <section data-task-list="completed"><h3>Completed (${completed.length})</h3>
        ${completed.slice(0, 10).map(row).join('') || empty('No completed tasks yet.')}${history}</section>
        ${reports.length ? `<h3>Assign a task to your team</h3><form data-form="assignDailyTask"><label>Team member<select name="staffId" required><option value="">Choose team member</option>${reports.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select></label><label>Task date<input name="day" type="date" value="${taskDay()}" required></label><label>Task description<textarea name="text" required maxlength="500"></textarea></label><button class="primary">Assign task</button></form>` : ''}`,
    );
  }
  function announcementDialog() {
    if (!isLeadership()) throw Error('Owner or Operations required.');
    dialog(
      'Create team announcement',
      `<div class="info">Owner announcements go to every other staff profile and require acknowledgement before their dashboard opens. Operations receives operational messages as part of the routing.</div><div class="formgrid">${field('Title', 'title', '', 'text', true)}${area('Message / required action', 'body')}</div>`,
      'announcement',
    );
  }
  function staffView() {
    return (
      addon.profiles() +
      `<div class="subnav">${[
        ['profiles', 'Staff profiles'],
        ['queries', 'Queries'],
        ['appraisals', 'Appraisals'],
      ]
        .map(
          ([k, t]) =>
            `<button class="${sub === k || (sub === 'register' && k === 'profiles') ? 'active' : ''}" data-sub="${k}">${t}</button>`,
        )
        .join('')}</div>` +
      (sub === 'queries'
        ? panel(
            'Staff queries',
            table(
              ['Staff', 'Query', 'Response', 'Date'],
              state.queries.map((q) => [
                esc(staffName(q.staffId)),
                esc(q.title) + '<small>' + esc(q.body) + '</small>',
                esc(q.response || 'Awaiting response'),
                esc(q.createdAt.slice(0, 10)),
              ]),
            ),
            button('＋ Issue query', 'newQuery'),
          )
        : sub === 'appraisals'
          ? panel(
              'Appraisal setup',
              table(
                ['Staff', 'Review', 'Notes / rating', 'Service revenue', 'Date'],
                state.appraisals.map((a) => [
                  esc(staffName(a.staffId)),
                  esc(a.title),
                  esc(a.body) + '<small>' + esc(a.rating || '') + '</small>',
                  a.revenueYear ? esc(a.revenueYear + ' · ' + revenueText(a.revenueMinor)) : 'Not recorded',
                  esc(a.createdAt.slice(0, 10)),
                ]),
              ),
              button('＋ Appraisal', 'newAppraisal'),
            )
          : panel(
              'Staff profiles & control',
              table(
                ['Staff', 'Role', 'Manager / targets', 'Work state', 'Actions'],
                state.staff.map((u) => [
                  `${personal.photoHTML(u.id)}<strong>${esc(u.name)}</strong><small>${esc(u.email)}</small>`,
                  esc(u.accessRole),
                  esc(staffName(u.managerId)) +
                    '<small>Lead target: ' +
                    Number(u.leadTarget || 0) +
                    ' · Application target: ' +
                    Number(u.appTarget || 0) +
                    '</small>',
                  badge(u.frozen ? 'Frozen' : u.loggedOut ? 'Session ended' : 'Enabled'),
                  `<div class="tableactions">${button('Profile', 'staffProfile', u.id)}${mayControl(u) ? button(u.frozen ? 'Unfreeze' : 'Freeze', 'freeze', u.id) : ''}${mayControl(u) ? button(u.loggedOut ? 'Restore access' : 'End session', 'session', u.id) : ''}</div>`,
                ]),
              ),
            ))
    );
  }
  function mayControl(u) {
    const r = me().accessRole;
    return (
      u.id !== actor &&
      (r === 'Owner' ||
        (r === 'Operations' && !['Owner', 'Operations'].includes(u.accessRole)) ||
        (r === 'Management' && !['Owner', 'Operations', 'Management'].includes(u.accessRole)))
    );
  }
  function staffDialog(id) {
    if (!['Owner', 'Operations', 'Management'].includes(me().accessRole))
      throw Error('Staff management access required.');
    const u = who(state, id) || {};
    if (u.id && !mayControl(u) && u.id !== actor && me().accessRole !== 'Owner')
      return dialog(
        'Staff profile',
        `<div class="detailgrid"><div><small>Name</small>${esc(u.name)}</div><div><small>Role</small>${esc(u.accessRole)}</div></div>`,
      );
    dialog(
      id ? 'Staff · ' + u.name : 'Create staff profile',
      `<div class="info">Account permissions are managed by Operations. Edit designation, reporting lines, duties and targets here. Create additional accounts from Admin Management.</div><div class="formgrid">${field('Name', 'name', u.name, 'text', true)}${field('Email', 'email', u.email, 'email')}${choose('Designation', 'role', selectOptions([...new Set([...ROLES, ...(state.roleProfiles || []).map((r) => r.name), 'Relationship Manager', 'Admission Officer', 'Marketing Officer', ...(u.role ? [u.role] : [])])], u.role || u.accessRole))}${choose(
        'Reports to · all roles',
        'managerId',
        '<option value="">No team manager</option>' +
          ROLES.map(
            (r) =>
              `<optgroup label="${esc(r)}">${state.staff
                .filter((s) => s.id !== u.id && s.accessRole === r)
                .map(
                  (s) =>
                    `<option value="${s.id}" ${u.managerId === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(s.role || s.accessRole)}</option>`,
                )
                .join('')}</optgroup>`,
          ).join(''),
      )}${field('Lead target', 'leadTarget', u.leadTarget || 0, 'number')}${field('Application target', 'appTarget', u.appTarget || 0, 'number')}${area('Duties / profile notes', 'duties', u.duties)}</div>`,
      'staff',
      id,
    );
  }
  function queryDialog(kind) {
    const current = new Date(Date.now()+3600000).getUTCFullYear();
    const years = [...new Set([String(current),String(current-1),...Object.keys(state.appraisalRevenue || {}).map(k=>k.slice(-4))])].sort().reverse();
    const revenue = choose('Revenue year','revenueYear',selectOptions(years,String(current))) +
      '<div class="field"><strong>Net service revenue</strong><output aria-live="polite" id="reviewRevenue"></output></div>';
    dialog(
      kind === 'query' ? 'Issue a staff query' : 'Create an appraisal',
      `<div class="formgrid">${choose('Staff member', 'staffId', staffOptions('', state.staff.filter(mayControl)))}${field(kind === 'query' ? 'Query title' : 'Review title', 'title', '', 'text', true)}${area('Details', 'body')}${kind === 'appraisal' ? revenue + field('Rating / review outcome', 'rating') : ''}</div>`,
      kind,
    );
    if(kind==='appraisal'){
      const form=document.querySelector('#dialogbody form[data-form="appraisal"]');
      const update=()=>{
        const key=form.elements.staffId.value + ':' + form.elements.revenueYear.value;
        form.querySelector('output').textContent=revenueText(state.appraisalRevenue?.[key]);
      };
      form.addEventListener('change',update);
      update();
    }
  }
  function usersView() {
    return (
      button('Create agent / student account', 'createExternalAccount') +
      (isLeadership()
        ? panel(
            'Deleted student records',
            (state.deletedStudents?.records || [])
              .map(
                (t) =>
                  `<div class="record-line"><span>${esc(t.name)} · ${t.applications} applications · Deleted ${entryDate(t.deletedAt)}</span>${button('Restore student', 'restoreStudent', t.id)}</div>`,
              )
              .join('') || '<p>No deleted student records.</p>',
          )
        : '') +
      panel(
        'Registered student accounts',
        (state.referrals || [])
          .filter((r) => r.accountType === 'student')
          .map(
            (r) =>
              `<p>${personal.photoHTML(r.id)}${esc(r.name)} · ${esc(r.email)} · ${esc(r.accessStatus || 'Active')}</p>`,
          )
          .join(''),
      ) +
      addon.referrals() +
      panel(
        'Student profiles',
        table(
          ['Student', 'Email', 'Phone', 'Assigned staff', 'Lead status', 'Action'],
          scoped(state, actor).map((l) => [
            esc(l.name),
            esc(l.email),
            esc(l.phone),
            esc(staffName(l.staffId)),
            badge(leadStatus(state, l)),
            button('Student 360°', 'student360', l.id) +
              button('Details', 'lead', l.id) +
              (isLeadership() ? button('Delete student', 'deleteStudent', l.id, 'danger') : ''),
          ]),
        ),
      )
    );
  }
  function adminView() {
    return (
      (['Owner', 'Operations'].includes(me().accessRole)
        ? panel('Submission links', button('Manage submission links', 'routeDirectory'))
        : '') +
      (['Owner', 'Operations'].includes(me().accessRole)
        ? panel('Coridr document review', `${button('Coridr connection', 'coridrSetup', '', 'primary')}`)
        : '') +
      (['Owner', 'Operations'].includes(me().accessRole)
        ? panel('Social media connections', `${button('Social media connections', 'socialSetup', '', 'primary')}`)
        : '') +
      (me().accessRole === 'Owner'
        ? panel(
            'Security & backups',
            `<p>Review security events and verified backups. Change any password previously shared in a message.</p>${button('Open security status', 'securityStatus', '', 'primary')}`,
          )
        : '') +
      `<section class="panel"><h2>Email notifications</h2>${['Owner', 'Operations'].includes(me().accessRole) ? button('Email setup', 'emailSetup', '', 'primary') : ''}${me().accessRole === 'Owner' ? button('Email notifications & delivery', 'smtpStatus') : ''}</section><section class="panel"><h2>University directory</h2><p>Update schools and destinations used across all portals.</p><button data-route="settings" class="primary">Manage school directory</button></section><section class="panel"><h2>Password reset</h2><p>Owner and Operations can reset account passwords. Previous sessions will be signed out; roles and access restrictions stay unchanged.</p>${button('Reset account password', 'passwordReset', '', 'primary')}</section><div class="inline-actions"><button class="primary" data-workspace="newStaff">Create staff account</button><button class="secondary" data-workspace="newRole">Create extra role</button></div>` +
      panel(
        'Role & access assignments',
        `<div class="info">Assignments, feedback and access controls are shared across accounts. Role permissions are managed by authorised administrators. Manage social account authorisation above; shared inbox and publishing remain separate integrations.</div>${table(
          ['Staff', 'Current role / designation', 'Role assignment', 'Reports to / duties'],
          state.staff.map((u) => [
            esc(u.name),
            esc(u.accessRole) + '<small>' + esc(u.role || u.accessRole) + '</small>',
            isLeadership()
              ? `${esc(u.accessRole)} · Permission profile ${button('Designation / reporting', 'staffProfile', u.id)} ${u.accessRole !== 'Owner' ? button('Access control', 'menuLimits', u.id) : ''}`
              : 'Read only',
            esc(staffName(u.managerId)) + '<small>' + esc(u.duties || 'Duties not set') + '</small>',
          ]),
        )}<div class="inline-actions">${button('Export shared records (JSON)', 'backup') + button('Import existing records', 'importLegacy')}</div>`,
      )
    );
  }
  function profileView() {
    const queries = state.queries.filter((q) => q.staffId === actor);
    return (
      photoUploader(actor, me().name) +
      personal.report() +
      panel(
        'My profile',
        `<p><a href="/mfa.html">Authenticator security settings</a></p><div class="profile-badge">${esc(me().accessRole)}</div><h2>${esc(me().name)}</h2><p>${esc(me().email)}</p><div class="detailgrid"><div><small>Team manager</small>${esc(staffName(me().managerId))}</div><div><small>Today’s work timer</small><strong data-clock>${timeFor()}</strong></div><div><small>Current view</small>${esc(route)}</div></div><div class="noteslist">${esc(me().duties || 'No duties recorded yet.')}</div>`,
      ) +
      panel(
        'Queries requiring your response',
        queries
          .map(
            (q) =>
              `<div class="noticeitem"><strong>${esc(q.title)}</strong><p>${esc(q.body)}</p>${q.response ? '<p>Response: ' + esc(q.response) + '</p>' : `<form data-form="respondQuery" data-id="${q.id}"><textarea name="response" aria-label="Query response" required maxlength="3000"></textarea><button class="secondary">Save response</button></form>`}</div>`,
          )
          .join('') || empty('No staff queries assigned to you.'),
      )
    );
  }
  return {
    tasksView,
    announcementDialog,
    staffView,
    mayControl,
    staffDialog,
    queryDialog,
    usersView,
    adminView,
    profileView,
  };
}
