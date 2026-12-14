import { panel, esc, empty, field, area, table, button, badge, choose, selectOptions } from './view-controls.mjs';
import { photoUploader } from './avatars.mjs';
import { entryDate } from './personal-workspace.mjs';
import { leadStatus } from './workflow.mjs';
import { ROLES, who, scoped, taskDay } from './enterprise.mjs';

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
    const reports = state.staff.filter(
        (u) => u.id !== actor && !u.frozen && (isLeadership() || u.managerId === actor),
      ),
      ts = state.tasks.filter(
        (t) =>
          (t.staffId === actor || isLeadership() || who(state, t.staffId)?.managerId === actor) &&
          (t.day === taskDay() || (!t.done && t.day < taskDay())),
      );
    return panel(
      'Daily tasks',
      `${ts.map((t) => `<article class="taskitem ${t.done ? 'done' : ''}"><input aria-label="Mark task complete" type="checkbox" data-task="${t.id}" ${t.staffId !== actor ? 'disabled' : ''} ${t.done ? 'checked' : ''}><div><strong>${esc(t.text)}</strong><small>${esc(staffName(t.staffId))} · ${esc(t.day)} · ${t.done ? 'Completed' : 'Pending'}${t.assignedBy ? ' · Assigned by ' + esc(staffName(t.assignedBy)) : ''}</small><button type="button" data-act="taskFollowup" data-id="${t.id}">Follow up / view updates (${(t.followups || []).length})</button>${isLeadership() && !t.done && state.backendCapabilities?.manageDailyTask === true ? `<div class="tableactions"><button type="button" data-act="taskManage" data-id="${t.id}" data-task-operation="complete">Mark done (Owner)</button><button type="button" data-act="taskManage" data-id="${t.id}" data-task-operation="rollover">Move to next day</button></div>` : ''}</div></article>`).join('') || empty('No tasks entered for today.')}<form data-form="addTask" class="tools" style="margin-top:20px"><input name="text" placeholder="Add my own task…" aria-label="New daily task" required maxlength="500"><button class="primary">Add my task</button></form>${reports.length ? `<h3>Assign a task to your team</h3><form data-form="assignDailyTask"><label>Team member<select name="staffId" required><option value="">Choose team member</option>${reports.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select></label><label>Task date<input name="day" type="date" value="${taskDay()}" required></label><label>Task description<textarea name="text" required maxlength="500"></textarea></label><button class="primary">Assign task</button></form>` : ''}`,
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
                ['Staff', 'Review', 'Notes / rating', 'Date'],
                state.appraisals.map((a) => [
                  esc(staffName(a.staffId)),
                  esc(a.title),
                  esc(a.body) + '<small>' + esc(a.rating || '') + '</small>',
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
    dialog(
      kind === 'query' ? 'Issue a staff query' : 'Create an appraisal',
      `<div class="formgrid">${choose('Staff member', 'staffId', staffOptions('', state.staff.filter(mayControl)))}${field(kind === 'query' ? 'Query title' : 'Review title', 'title', '', 'text', true)}${area('Details', 'body')}${kind === 'appraisal' ? field('Rating / review outcome', 'rating') : ''}</div>`,
      kind,
    );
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
