import {campaignDialog} from './lead-batch.mjs';
import {installCalendar} from './staff-calendar.mjs';
import {openCase as allocatableCase} from './student-allocation.mjs';
import {workspaceIntent,workspaceAuthPath} from './workspace-return.mjs';
import {installSessionLocation} from './session-location.mjs';
import {isReconciliationTask,reconciliationMarkup,mountReferralReconciliation} from './referral-reconciliation.mjs';
import {smartInbox,installInbox} from './smart-inbox.mjs';
import {createLiveInbox} from './live-inbox-client.mjs';
import {applicationReference,applicationSearchTerms,studentIdLabel} from './application-identifiers.mjs';
import { caseStatus, verifyCaseStatus } from './case-status-save.mjs';
import {caseFormValues,rebaseCaseForm} from './case-form-intent.mjs';
import {mountDeviceAlerts} from './device-alerts.mjs';
import {serviceDesk} from './client-replies.mjs';
import { watchInbox } from './inbox-alerts.mjs';
import {liveAttention, attentionList, reviewItem} from './live-attention.mjs';
import { $, esc, button, badge, table, panel, selectOptions, field, choose, area } from './view-controls.mjs';
import { reportsViews } from './reports-views.mjs?v=payments1231';
import {yearEndPanel,yearEndCSV} from './year-end-report.mjs?v=yearend1230';
import { visaViews } from './visa-views.mjs';
import { admissionsViews } from './admissions-views.mjs';
import { peopleViews } from './people-views.mjs';
import { financeViews } from './finance-views.mjs?v=finance1231';
import {financeDashboardExport} from './finance-dashboard.mjs?v=finance1231';
import {paymentSection,isConfirmedReceipt} from './payment-records.mjs?v=payments1231';
import './document-sharing.mjs';
import { dashboardPage } from './dashboard-page.mjs?v=dashboardstate1231';
import { createDashboardViewState } from './dashboard-view-state.mjs';
import { feature, placeholder, mountPage } from './feature-loader.mjs';
import { activityClient, capabilities, stateWriter } from './workspace-client.mjs';
const writeState = stateWriter(),
  activity = activityClient();
let activityAvailable = capabilities.modules !== false && !capabilities.readOnlyPreview;
let recentPresence = {},
  lastActivityRead = 0,
  lastMenu = '',
  quickList = false;
import { matchingSubmission } from './case-priorities.mjs';
import { unpack, startSync, healthPanel, lowData } from './sync-view.mjs';
import { directory, selectedRoute } from './submission-routes.mjs';
import { handoffMarkup, bindHandoff, adminList, adminFields } from './submission-controls.mjs';
import { approvalCurrent, assertSubmissionRelease, reviewedCaseDetails, complianceRequired, directApplication } from './workflow-policy.mjs';
import { installAssistant } from './gii-assistant.mjs';
import { exportChartPDF } from './report-charts.mjs?v=start2';
import { installMetaverseUI } from './metaverse-ui.mjs';
import { setAvatarDirectory } from './avatars.mjs';
import { reviewQueue, reviewCount as complianceReviewCount, pendingReviewApps } from './quality-queue.mjs';
import { workflowPanel, installWorkflowReview } from './workflow-review.mjs';
import { workflowActive, teamWorkflow, canAssignAdmissions, hasOpenAdmissionsCase } from './workflow-policy.mjs';
import { mountOfficeOverview } from './payment-overview.mjs?v=payments1231';
import { renderNavigation, renderFocusNavigation, installWorkspaceDesign } from './workspace-design.mjs';
import { studentProfile, installStudentTabs } from './student-360.mjs';
import { uploadBatch, showUploadResults } from './upload-batch.mjs';
import { installChatExpressions } from './chat-expressions.mjs';
import { casePanel, installCaseWorkspace } from './case-workspace.mjs';
import { mountWorkspaceTools } from './workspace-tools.mjs';
import { requestJSON } from './network-retry.mjs?v=start2';
import { recoverActivityCollision, rebaseChanges, applyChanges, changesBetween } from './state-sync.mjs';
import {hasBusinessEdits} from './state-sync.mjs';
import { isolateSaveLanes, containsHeldLane, heldRecord } from './save-lanes.mjs';
import { paymentApplicationOptions, renderPaymentStudentPicker, mountPaymentStudentSearch, restorePaymentStudentPicker } from './payment-student-search.mjs?v=payments1231';
import { requestSignOut } from './session-exit.mjs';
import { assertVisaSubmission } from './visa-permissions.mjs';
import { installDocumentPicker } from './document-picker.mjs';

import { unreadChat } from './chat-unread.mjs';
import { lagosDay } from './dashboard-summary.mjs';
import { installPersonalWorkspace } from './personal-workspace.mjs';
import { workTotal, duration, periodRange } from './time-summary.mjs';
import { installFormNavigation } from './form-navigation.mjs';
import { PROGRAMS, DOC_CATEGORIES, VISA_DOC_CATEGORIES, isApplication, validateSubmission } from './application-rules.mjs';
import { renderVisaDocumentOptions, visaDocumentLabel } from './visa-document-categories.mjs';
import { installWorkspaceUpdates } from './workspace-updates.mjs';
import { createOperations } from './operations.mjs';
import { createEnhancements } from './enhancements.mjs';
import { makeId, leadStatus, leadActionLabel } from './workflow.mjs';
import {
  APP_STATUSES,
  VISA_STATUSES,
  who,
  pages,
  scoped,
  visibleLead,
  visibleApplication,
  visiblePayment,
  canEdit,
  requireEdit,
  createLead,
  updateLead,
  submitLead,
  appStatus,
  visaStatus,
  visaPayment,
  savePayment,
  minor,
  createVoucher,
  approveVoucher,
  postVoucher,
  createInvoice,
  settleInvoice,
  needsTasks,
  setRole,
  taskDay,
  metrics,
  audit,
  setMenuRestrictions,
} from './enterprise.mjs';
import { buildReport } from './reports.mjs?v=yearend1230';
import { exportReport, downloadBlob } from './report-export.mjs?v=start2';
import { fileStore, prepareDocument } from './document-store.mjs?v=start2';
let dashboardPeriod = 'month',
  dashboardDate = lagosDay();
let signingOut = false,
  leaving = false;
let stagedFiles = [];
async function connectWorkspace() {
  const status = document.querySelector('.savestate');
  try {
    const loading = document.querySelector('#content > p[role=status]');
    const update = (message) => {
      status.textContent = message;
      if (loading) loading.textContent = message;
      window.grynBootProgress?.(message);
    };
    update('Loading your staff profile…');
    // Get the authorised view and its block hashes together, so the next update can use a patch.
    let first = window.grynFirstRequest;
    delete window.grynFirstRequest;
    const data = await requestJSON('/api/gryn/state?sync=1', undefined, {
      send: async (url, options) => {
        const pending = first;
        first = null;
        if (!pending) return fetch(url, options);
        // The prefetched request owns a different controller. Cancel it if this attempt expires.
        const cancel = window.grynAbortFirstRequest;
        delete window.grynAbortFirstRequest;
        if(cancel)options.signal?.addEventListener('abort',cancel,{once:true});
        const response = await pending;
        if (!response) throw new DOMException('Initial connection interrupted', 'AbortError');
        return response;
      },
      attempts: 2,
      timeoutMs: lowData() ? 55000 : 30000,
      onRetry: attempt => update('Reconnecting to the CRM… Attempt ' + (attempt + 1) + ' of 2'),
    });
    if (!data.state?.staff?.some((u) => u.id === data.actor) || !Array.isArray(data.actors))
      throw Error('Could not load your staff profile.');
    status.textContent = 'Connected';
    window.grynBootProgress?.('Profile connected. Preparing your dashboard…');
    return data;
  } catch (error) {
    if (error.status === 403 && /authenticator/i.test(error.message)) location.replace(workspaceAuthPath('mfa',workspaceIntent(location.pathname,location.hash)));
    if (error.status === 401)
      location.replace(workspaceAuthPath('login',workspaceIntent(location.pathname,location.hash)));
    throw error;
  }
}
const boot = await connectWorkspace();
let state = boot.state,
  actor = boot.actor,
  allowedActors = boot.actors,
  revision = boot.version,
  baseline = structuredClone(state),
  syncTimer,
  syncing = false,
  syncFailed = false,
  retryTimer,
  retryAttempt = 0,
  pendingConflict = null, saveAttempt = null, retryableSave = false;
let fromStorage = false;
let launchEstimator = new URLSearchParams(location.search).get('tool')==='study-cost';
let reportMailKey='',reportMailLoading=false;
let route = launchEstimator?'dashboard':location.hash.slice(1) || 'dashboard',
  sub = route === 'payments' ? 'overview' : 'register',
  q = '',
  statusFilter = '',
  ownerFilter = '',
  reportCfg = { type: 'leads', from: '', to: '', staffId: '', status: '', source: '' },
  financeCurrency = 'NGN',
  financeMonth = taskDay().slice(0, 7),
  financeDashboardFilters = {period:'all',anchor:financeMonth,currency:'',intake:'',intakeYear:'',staffId:'',agentId:''},
  paymentSearch = '', paymentPurpose = '',
  sessionVersion = who(state, actor).sessionVersion || 0,
  toastHandle,
  lastTaskReminder = Date.now();
const NAV = [
  ['dashboard', 'Dashboard', '▦'],
  ['enquiries', 'Smart School Search', '⌕'],
  ['leads', 'Leads Generation', '♙'],
  ['applications', 'Application', '▤'],
  ['compliance', 'Compliance', '✓'],
  ['payments', 'Payment', '▣'],
  ['visa', 'Visa application', '✈'],
  ['reports', 'Reports', '▥'],
  ['chat', 'Chat', '✉'],
  ['email', 'Email', '📧'],
  ['staff', 'Staff records', '♧'],
  ['users', 'All users', '♙'],
  ['admin', 'Admin Management', '⚙'],
  ['monitor', 'Monitoring', '◎'],
  ['tasks', 'Daily tasks', '☑'],
  ['profile', 'My profile', '◉'],
  ['settings', 'Settings', '⚙'],
  ['referrals', 'Referral dashboard', '↗'],
  ['notifications', 'Notifications', '♧'],
];
const me = () => who(state, actor),
  isLeadership = () => ['Owner', 'Operations'].includes(me().accessRole),
  isHR = () => me().accessRole === 'Management',
  staffName = (id) => who(state, id)?.name || 'Unassigned',
  leadBy = (id) => state.leads.find((l) => l.id === id),
  appBy = (id) => state.applications.find((a) => a.id === id),
  leadOf = (a) => leadBy(a.leadId),
  visaOf = (a) => state.visas.find((v) => v.appId === a.id),
  money = (n, c = 'NGN') =>
    c +
    ' ' +
    (Number(n || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function syncLabel(text) {
  document.querySelector('.savestate').textContent = text;
}
function persist() {
  if (leaving) return;
  clearTimeout(syncTimer);
  if (syncFailed) {
    syncLabel(pendingConflict ? '● Choose conflicting field values' : '● Changes retained — reconnecting');
    return;
  }
  syncLabel('● Saving changes…');
  syncTimer = setTimeout(flush, 300);
}
function retrySave(delay) {
  clearTimeout(retryTimer);
  if (navigator.onLine === false) return;
  retryTimer = setTimeout(() => {
    if (leaving) return;
    if (signingOut) {
      retrySave(5000);
      return;
    }
    syncFailed = false;
    flush();
  }, delay);
}
function saveWarning(message, canRetry = true) {
  const box = $('#storagewarning');
  box.hidden = false;
  box.innerHTML =
    '<strong>' +
    esc(message) +
    '</strong> ' +
    (canRetry ? '<button id="retrySave" class="secondary smallbtn">Retry now</button> ' : '') +
    '<button id="downloadUnsaved" class="secondary smallbtn">Download a copy</button>';
  if (canRetry)
    $('#retrySave').onclick = () => {
      clearTimeout(retryTimer);
      syncFailed = false;
      flush();
    };
  $('#downloadUnsaved').onclick = () =>
    downloadBlob(
      new Blob([JSON.stringify(pendingConflict ? {state,heldChanges:pendingConflict.edits} : state, null, 2)], { type: 'application/json' }),
      'gryn-unsaved-work.json',
    );
}
// A held case is separate from the active working state. Its original changes remain
// available for field-by-field review; other records can continue saving normally.
function conflictWarning() {
  if (!pendingConflict?.edits?.length) return;
  const box = $('#storagewarning'), data=pendingConflict;
  const reviewed=rebaseChanges(baseline,data.edits);
  const previous=JSON.stringify(data.conflicts),choicesBefore=[...box.querySelectorAll('[data-conflict]')].map(n=>n.value);
  data.conflicts=reviewed.conflicts;
  const preview = (v) => typeof v === 'object' ? 'Updated document/list details' : String(v ?? '(empty)').slice(0, 160);
  box.hidden=false;
  box.innerHTML='<strong>One record needs review. Other CRM work can continue.</strong><p>Only the affected record and its linked changes are held. Choose each conflicting value before saving this case.</p>'+
    data.conflicts.map((c,i)=>'<label>'+esc(c.key+' · '+(c.path.join(' / ')||'record'))+
      '<select data-conflict="'+i+'"><option value="">Choose…</option><option value="local">My value: '+esc(preview(c.local))+
      '</option><option value="shared">Saved value: '+esc(preview(c.shared))+'</option></select></label>').join('')+
    '<button id="resolveSync" class="secondary">Apply choices and save affected record</button> <button id="recheckSync" class="secondary">Recheck saved values</button>';
  if(previous===JSON.stringify(data.conflicts))for(const [i,n] of [...box.querySelectorAll('[data-conflict]')].entries())n.value=choicesBefore[i]||'';
  $('#recheckSync').onclick=async()=>{await flush();try{await pullState(true);}catch{}conflictWarning();};
  $('#resolveSync').onclick=async()=>{
    const choices=[...box.querySelectorAll('[data-conflict]')].map(n=>n.value);
    if(choices.some(v=>!v))return toast('Choose a value for each conflicting field.');
    const conflicts=structuredClone(data.conflicts),held=data.edits;
    await flush();
    if(syncFailed)return toast('The connection is not ready. Try again when saving resumes.');
    if(pendingConflict!==data){conflictWarning();return toast('Additional records need review. Check the latest list.');}
    const latest=rebaseChanges(baseline,held);
    if(JSON.stringify(latest.conflicts)!==JSON.stringify(conflicts)){
      conflictWarning();return toast('Saved values changed. Review the latest fields.');
    }
    const chosen=rebaseChanges(baseline,held,(c,path)=>{
      const i=conflicts.findIndex(x=>x.key===c.key&&x.id===c.id&&JSON.stringify(x.path)===JSON.stringify(path));
      return i<0?undefined:choices[i];
    });
    if(chosen.conflicts.length)return toast('Review the updated conflicting fields.');
    pendingConflict=null;
    state=applyChanges(state,chosen.changes);box.hidden=true;await flush();
    if(!syncFailed&&!pendingConflict) {render();toast('Affected record saved.');}
  };
  syncLabel('● Some records need review · other work available');
}
function parkConflict(remote,edits,reported,version){
 const split=isolateSaveLanes(remote,edits,reported);
 const previous=pendingConflict?.edits||[];
 pendingConflict=previous.length||split.held.length?{edits:[...previous,...split.held],conflicts:split.conflicts}:null;
 baseline=structuredClone(remote);state=applyChanges(remote,split.ready);revision=version;
 fingerprints='';fingerprintBase=baseline;saveAttempt=null;retryableSave=false;syncFailed=false;retryAttempt=0;
 clearTimeout(retryTimer);conflictWarning();
}
function assertRecordAvailable(id){if(heldRecord(id,pendingConflict?.edits,state))throw Error('This record has a pending field conflict. Review that record in the save-status panel. Other CRM work can continue.');}
let preparingCase = false;
async function flush(activityRetry = false) {
  if (preparingCase) {
    await new Promise(resolve=>setTimeout(resolve,100));
    return flush(activityRetry);
  }
  if (leaving) return;
  if (syncing) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return flush();
  }
  if (syncFailed && !retryableSave) return;
  if (syncFailed && retryableSave) {syncFailed=false;clearTimeout(retryTimer);}
  // The same submitted snapshot and request ID remain in flight until a definite server result.
  const attempt=saveAttempt||{snapshot:structuredClone(state),base:baseline,version:revision,blocks:baseline===fingerprintBase?fingerprints:''};
  const snapshot=attempt.snapshot,changes=changesBetween(attempt.base,snapshot);
  if (!changes.length) {
    saveAttempt=null;retryableSave=false;
    if(pendingConflict)conflictWarning();else syncLabel('● All changes synced');
    return;
  }
  if (navigator.onLine === false) {
    syncFailed = true;retryableSave=true;
    saveWarning('Offline. Keep this tab open. Your pending edits will retry when you reconnect.');
    syncLabel('● Offline — changes pending');
    return;
  }
  syncing = true;saveAttempt=attempt;
  try {
    const { response, result } = await writeState({
      actor,
      version: attempt.version,
      changes,
      baseline:attempt.base,
      compact: capabilities.saves,
      blocks:attempt.blocks,
    });
    if (!response.ok) {
      // A definite conflict did not commit; a subsequent rebase may use a new snapshot.
      if(response.status===409)saveAttempt=null;
      if (response.status === 409 && result.conflict && result.state) {
        const recovered = recoverActivityCollision(baseline, state, result, actor);
        if (recovered) {
          baseline = structuredClone(result.state);
          state = recovered;
          revision = result.version;
          const remaining = changesBetween(baseline, state);
          if (!remaining.length) {
            retryAttempt = 0;
            clearTimeout(retryTimer);
            if(pendingConflict)conflictWarning();else {$('#storagewarning').hidden=true;syncLabel('● All changes synced');}
            return;
          }
          // Wait for the retry to finish before reporting success to a form.
          if (!activityRetry) {
            syncing = false;
            return await flush(true);
          }
          throw Object.assign(Error('Activity changed again. Your edits are retained.'), {
            status: 409,
            retry: true,
          });
        }
        parkConflict(result.state,changesBetween(baseline,state),result.conflicts,result.version);
        if(changesBetween(baseline,state).length){syncing=false;return await flush(true);}
        return;
      }
      throw Object.assign(Error(result.error || 'Save temporarily unavailable.'), {
        status: response.status,
        retry: [408, 429, 500, 502, 503, 504, 409].includes(response.status),
      });
    }
    const pending = changesBetween(snapshot, state);
    const rebasedPending=rebaseChanges(result.state,pending);
    if(rebasedPending.conflicts.length){
      parkConflict(result.state,pending,rebasedPending.conflicts,result.version);
      if(changesBetween(baseline,state).length){syncing=false;return await flush(true);}
      return;
    }
    state = applyChanges(result.state, rebasedPending.changes);
    saveAttempt=null;retryableSave=false;
    baseline = structuredClone(result.state);
    revision = result.version;
    fingerprints = result.blocks || '';
    fingerprintBase = baseline;
    retryAttempt = 0;
    clearTimeout(retryTimer);
    if(pendingConflict)conflictWarning();else $('#storagewarning').hidden=true;
    const more=changesBetween(baseline,state).length>0;
    if(!pendingConflict)syncLabel(more?'● Saving latest changes…':'● All changes synced');
    addon.update();
    if(more&&!activityRetry){syncing=false;return await flush(true);}
  } catch (err) {
    document.dispatchEvent(new Event('gryn-save-error'));
    syncFailed = true;
    const temporary = !!(err.retry || !err.status);retryableSave=temporary;
    if(!temporary)saveAttempt=null;
    saveWarning(
      err.status === 409
        ? 'CRM records are being updated. Keep this tab open while your changes retry.'
        : temporary
          ? 'Save confirmation delayed. Your submitted edits will retry automatically; keep this window connected until saved.'
          : err.status === 401
            ? 'Your session expired. Your entries remain in this tab. Sign in again in another tab, then choose Retry now.'
            : err.message,
      true,
    );
    syncLabel(temporary ? '● Retrying save automatically' : '● Save needs attention');
    if (temporary) retrySave(Math.min(30000, 1000 * 2 ** Math.min(retryAttempt++, 5)));
  } finally {
    syncing = false;
    if (!syncFailed && changesBetween(baseline, state).length) persist();
  }
}
window.addEventListener('online', () => {
  if (syncFailed) retrySave(0);
  else if (!syncing && !syncFailed) syncLabel('● Reconnected');
});
window.addEventListener('beforeunload', (e) => {
  if (
    !leaving &&
    (pendingConflict || document.querySelector('[data-mail-edited]') ||
      hasBusinessEdits(baseline,state) ||
      saveAttempt&&hasBusinessEdits(saveAttempt.base,saveAttempt.snapshot))
  ) {
    e.preventDefault();
    e.returnValue = '';
  }
});
let fingerprints = boot.blocks || '',
  fingerprintBase = baseline,
  verified = Date.now(),
  syncController;
function editsPending() {
  if (document.querySelector('[data-owner-controls][open], [data-list-root]')) return true;
  return !!(
    $('#dialog').open ||
    document.querySelector('#content form[data-unsaved]') ||
    document.activeElement?.matches('input,textarea,select,[contenteditable=true]') ||
    document.querySelector('form[data-submitting="true"],form[data-dirty]') ||
    document.querySelector('#schoolEnquiriesWorkspace [data-search-active]')
  );
}
async function pullState(force) {
  if (leaving || signingOut || syncing || syncFailed || changesBetween(baseline, state).length) return;
  const base = baseline,
    version = revision;
  const query = new URLSearchParams({ sync: '1' });
  if (!force && Date.now() - verified < 120000) query.set('since', String(version));
  const headers = base === fingerprintBase && fingerprints ? { 'X-Gryn-Blocks': fingerprints } : {};
  Object.assign(headers,presenceHeaders());
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), lowData() ? 90000 : 30000);
  try {
    const r = await fetch('/api/gryn/state?' + query, { headers, cache: 'no-store', signal: controller.signal });
    if (signingOut || leaving) return;
    if (r.status === 401) {
      if (
        editsPending() ||
        syncing ||
        syncFailed || pendingConflict ||
        changesBetween(baseline, state).length ||
        document.querySelector('[data-dock] form')
      ) {
        syncLabel('● Sign-in required — entries retained');
        return { note: 'Session expired. Sign in again in another tab.' };
      }
      location.replace(workspaceAuthPath('login',workspaceIntent(location.pathname,location.hash)));
      return;
    }
    if (r.status === 403) {
      const denied = await r.json();
      if (denied.enrollmentRequired && !editsPending()) location.replace(workspaceAuthPath('mfa',workspaceIntent(location.pathname,location.hash)));
      else syncLabel('● Access requires verification');
      return { note: 'Check your sign-in' };
    }
    if (!r.ok) throw Error('Update request failed');
    const text = await r.text(),
      data = JSON.parse(text),
      bytes = new TextEncoder().encode(text).length;
    if (
      signingOut ||
      leaving ||
      syncing ||
      syncFailed ||
      base !== baseline ||
      revision !== version ||
      data.version < version ||
      changesBetween(baseline, state).length
    )
      return;
    if (data.actor !== actor) {
      syncLabel('● Account changed. Reopen your workspace.');
      return { bytes, note: 'Account changed' };
    }
    if (data.unchanged) {
      if (document.querySelector('.savestate')?.textContent.includes('Update delayed'))
        syncLabel('● All changes synced');
      return { bytes };
    }
    const incoming = unpack(data, base);
    if (!incoming?.staff?.some((u) => u.id === actor)) throw Error('Incomplete workspace');
    addon.update(incoming.notifications || []);
    addon.refreshOpenThread(incoming); ops.refreshOpenQuick(incoming);
    if (editsPending()) return { bytes, note: 'Updates will appear automatically after editing' };
    if (!query.has('since')) verified = Date.now();
    if (data.version === revision && !data.patch && !data.blocks) return { bytes };
    const changed = !data.patch || data.patch.changed.length > 0 || data.version !== revision;
    const presenceOnly =
      data.patch &&
      data.patch.changed.length > 0 &&
      data.patch.changed.every(([key]) => key === 'presence') &&
      Object.keys(base).length === data.patch.shape.length &&
      data.patch.shape.every(([key, len]) => Object.hasOwn(base, key) && (len < 0 || base[key]?.length === len));
    state = incoming;
    baseline = structuredClone(state);
    revision = data.version;
    fingerprints = data.blocks || '';
    fingerprintBase = baseline;
    if (changed && !(presenceOnly && !['monitor', 'staff'].includes(route))) {
      fromStorage = true;
      try {
        render();
      } finally {
        fromStorage = false;
      }
    }
    if(pendingConflict)conflictWarning();else syncLabel('● Changes synced');
    return { bytes, updated: changed };
  } catch (e) {
    if (base === fingerprintBase) {
      fingerprints = '';
    }
    if (!syncFailed && !syncing) syncLabel('● Update delayed — retrying');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function toast(t) {
  $('#toast').textContent = t;
  $('#toast').style.display = 'block';
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => ($('#toast').style.display = 'none'), 5000);
}
function staffOptions(selected = '', subset = state.staff) {
  return subset
    .map(
      (u) =>
        `<option value="${esc(u.id)}" ${u.id === selected ? 'selected' : ''}>${esc(u.name)} · ${esc(u.accessRole)}</option>`,
    )
    .join('');
}
function dialog(title, body, form = '', id = '') {
  formNav.beforeOpen();
  $('#dialogtitle').textContent = title;
  $('#dialogbody').innerHTML = form
    ? `<form data-form="${form}" data-id="${esc(id)}"><div class="feedback" id="formerror"></div>${body}<div class="form-actions">${button('Close', 'close')}<button class="primary" type="submit">Save changes</button>${['app', 'visa'].includes(form) && !(form === 'app' && appBy(id)?.visaId) ? `<button class="primary" type="submit" data-submit-case ${form === 'app' ? 'hidden' : ''}>${form === 'app' ? 'Confirm submitted in portal' : 'Submit visa'}</button>` : ''}</div></form>`
    : body;
  const openedCase=$('#dialogbody').querySelector('form[data-form="app"],form[data-form="visa"]');
  if(openedCase)openedCase.grynInitial={input:Object.fromEntries(new FormData(openedCase)),record:caseFormValues(state,openedCase.dataset.form,openedCase.dataset.id)};
  if (!$('#dialog').open) $('#dialog').showModal();
  formNav.decorate();
  syncTopUpRoute($('#dialogbody'));
  const refField=$('#dialogbody').querySelector('[data-referral-field]');if(refField?.hidden)refField.style.display='none';
}
function formError(err) {
  if ($('#formerror')) {
    $('#formerror').textContent = err.message;
    $('#formerror').classList.add('show');
    $('#formerror').setAttribute('role', 'alert');
    $('#formerror').tabIndex = -1;
    $('#formerror').focus();
  } else toast(err.message);
}
function blocked() {
  return me().frozen || me().loggedOut || sessionVersion !== (me().sessionVersion || 0);
}
function myNotices() {
  return state.notices.filter(
    (n) => n.mandatory && (n.recipientIds || []).includes(actor) && !(n.acknowledgedBy || []).includes(actor),
  );
}
function go(to, paymentSub) {
  quickList = false;
  if (
    route === 'email' &&
    document.querySelector('[data-mail-edited]') &&
    !confirm('Leaving Mail discards this unsent draft. Leave anyway?')
  ) {
    if (location.hash !== '#email') history.replaceState(null, '', '#email');
    return;
  }
  formNav.routeChange(to);
  if (!pages(state, actor).includes(to)) to = 'dashboard';
  route = to;
  syncController?.schedule();
  location.hash = to;
  q = '';
  statusFilter = '';
  ownerFilter = '';
  sub = to === 'payments' ? (['register','pending'].includes(paymentSub)?paymentSub:'overview') : 'register';
  render();
  $('#sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}
let design;
// Move the same prompts back before replacing the page, preserving their handlers.
function positionMailNotices(mail) {
  const banner = $('#loginLocationBanner'),
    warning = $('#storagewarning');
  if (mail) {
    const slot = mail.querySelector('[data-mail-notices]');
    if (banner) slot.append(banner);
    slot.append(warning);
  } else if (warning.closest('[data-mail-notices]')) {
    if (banner) $('main').prepend(banner);
    $('#content').before(warning);
  }
}
function updateMobileDock(allowed, reviewCount=0) {
  if (!capabilities.focus) return;
  let dock = $('[data-mobile-dock]');
  if (!dock) {
    dock = document.createElement('nav');
    dock.dataset.mobileDock = '';
    dock.setAttribute('aria-label', 'Daily navigation');
    $('.shell').append(dock);
  }
  const shortcuts = [['dashboard','▦','Today'], ['tasks','✓','Tasks'], ['applications','▤','Cases'], ['email','✉','Mail']];
  dock.innerHTML = shortcuts.filter(([key]) => allowed.includes(key)).map(([key, icon, label]) =>
    `<button type="button" data-route="${key}" aria-current="${route === key ? 'page' : 'false'}"><span aria-hidden="true">${icon}</span>${label}</button>`).join('') +
    '<button type="button" data-dock-tools><span aria-hidden="true">≡</span>Tools'+(reviewCount?' <b aria-label="'+reviewCount+' pending compliance reviews">'+reviewCount+'</b>':'')+'</button>';
  dock.querySelector('[data-dock-tools]').onclick = () => $('#menu').click();
}
function visibleComplianceApps(){
  return state.applications.filter(a=>{
    const l=leadOf(a);
    return l&&visibleLead(state,actor,l)&&(isApplication(a)||l.caseDocuments?.some(d=>d.id&&!d.internal));
  });
}
const dashboardView = createDashboardViewState($('#content'));
function render() {
  const snapshot = dashboardView.beforeRender(actor, route);
  try { renderWorkspace(); } finally { dashboardView.afterRender(actor, route, snapshot); }
}
function renderWorkspace() {
  mountDeviceAlerts({root:'/api/gryn',actor,anchor:$('#signout'),toast});
  positionMailNotices(null);
  setAvatarDirectory(state.avatarDirectory || []);
  document.body.dataset.page = route;
  document.body.toggleAttribute('data-focus', !!capabilities.focus);
  document.body.removeAttribute('data-focus-overview');
  personal.update();
  if (!pages(state, actor).includes(route)) route = 'dashboard';
  $('#actor').innerHTML = staffOptions(
    actor,
    state.staff.filter((u) => allowedActors.includes(u.id)),
  );
  $('#actor').disabled = allowedActors.length < 2;
  $('#rolecaption').innerHTML = esc(me().accessRole) + '<br><span class="fine">' + esc(me().name) + '</span>';
  const available = pages(state, actor);
  const navRoot = $('#nav');
  const reviewCount = available.includes('compliance') ? complianceReviewCount(state,visibleComplianceApps()) : 0;
  const counts = {compliance:reviewCount};
  navRoot.innerHTML = capabilities.focus
    ? renderFocusNavigation(NAV, available, route, actor, !!navRoot.querySelector('.focus-all-tools[open]'), counts)
    : renderNavigation(NAV, available, route, actor, counts);
  const nav = NAV.find((n) => n[0] === route);
  const pageLabel = capabilities.focus ? ({ applications:'Applications', dashboard:'Today', email:'Mail' }[route] || nav?.[1]) : nav?.[1];
  $('#crumb').textContent = pageLabel || 'Dashboard';
  updateMobileDock(available,reviewCount);
  $('#eyebrow').textContent = me().accessRole.toUpperCase();
  $('#title').textContent = route === 'dashboard' ? 'Welcome, ' + me().name + '.' : pageLabel || 'Dashboard';
  $('#description').textContent = '';
  $('#description').hidden = true;
  if (!canEstimate()) document.querySelector('dialog[data-cost-dialog]')?.close();
  $('#pageactions').innerHTML =
    route === 'leads' && canEdit(state, actor, 'leads')
      ? button('Marketing form link', 'marketingLink') + (['Owner','Operations','Marketing Team','Relationship Management'].includes(me().accessRole)?button('Import leads','campaignUpload'):'') + button('＋ New lead', 'newLead', '', 'primary')
      : ['Owner', 'Operations', 'Relationship Management', 'Admission Team'].includes(me().accessRole) &&
          ['applications', 'visa'].includes(route)
        ? button(
            route === 'visa' ? '＋ Apply for visa' : '＋ Add application',
            route === 'visa' ? 'newDirectVisa' : 'newApplication',
            '',
            'primary',
          )
        : '';
  if (blocked()) {
    $('#content').innerHTML =
      `<section class="gate session-frozen"><h2>${me().frozen ? 'Work access is frozen' : 'Session ended'}</h2>${!me().loggedOut && !me().frozen ? button('Sign in again', 'resumeSession', '', 'primary') : ''}</section>`;
    $('#pageactions').innerHTML = '';
    alerts();
    return;
  }
  const mandatory = myNotices();
  if (mandatory.length && route !== 'profile') {
    $('#content').innerHTML = panel(
      'Mandatory Owner messages',
      mandatory
        .map(
          (n) =>
            `<article class="noticeitem"><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p><small>From ${esc(staffName(n.from))} · ${new Date(n.createdAt).toLocaleString()}</small><div class="inline-actions">${button('Acknowledge & continue', 'ackNotice', n.id, 'primary')}</div></article>`,
        )
        .join(''),
    );
    $('#pageactions').innerHTML = '';
    alerts();
    return;
  }
  if (!capabilities.readOnlyPreview && needsTasks(state, actor, taskDay())) {
    $('#content').innerHTML =
      `<section class="gate"><span class="eyebrow">START WITH A CLEAR PLAN</span><h2>What will you work on today?</h2><form data-form="daily"><textarea name="tasks" aria-label="Tasks for today" placeholder="Review new leads&#10;Follow up on pending applications" required maxlength="4000"></textarea><button class="primary">Save today’s plan & open dashboard →</button></form></section>`;
    $('#pageactions').innerHTML = '';
    alerts();
    return;
  }
  if (!capabilities.readOnlyPreview && state.staff.some(p=>p.id===actor)) $('#pageactions').insertAdjacentHTML('beforeend',button('Assign referral / staff','assignHistoricalReferral'));
  if (route === 'payments' && sub === 'office' && $('#officeFinanceContent')) {
    recordPresence();
    alerts();
    addon.update();
    ops.update();
    return;
  }
  if (route === 'enquiries' && $('#schoolEnquiriesWorkspace')) {
    recordPresence();
    alerts();
    return;
  }
  if (route === 'email' && $('#staffEmailWorkspace')) {
    if (route === 'email') positionMailNotices($('#staffEmailWorkspace'));
    recordPresence();
    alerts();
    return;
  }
  const view = {
    enquiries: () => placeholder('enquiries'),
    email: () => placeholder('email'),
    dashboard: dashboard,
    leads: leadsView,
    applications: applicationsView,
    compliance: () => reviewQueue(state, visibleComplianceApps(), true),
    visa: visaView,
    payments: paymentsView,
    reports: reportsView,
    chat: chatView,
    staff: staffView,
    users: usersView,
    admin: adminView,
    monitor: () => ops.monitor() + (pages(state, actor).includes('chat') ? serviceDesk(state) : '') + '<details class="panel"><summary>Work-time report</summary>' + personal.report() + '</details>',
    tasks: tasksView,
    profile: profileView,
    settings: () => healthPanel(isLeadership()) + ops.settings() + addon.settings() + personal.report(),
    referrals: () => addon.referrals(),
    notifications: () => addon.notifications(),
  }[route];

  const compact = capabilities.modules && ['leads', 'applications', 'tasks', 'notifications'].includes(route);
  if (compact) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'secondary smallbtn';
    toggle.textContent = quickList ? 'Full register' : 'Quick list';
    toggle.onclick = () => {
      quickList = !quickList;
      render();
    };
    $('#pageactions').append(toggle);
  }
  if (compact && quickList) {
    const key = route;
    $('#content').innerHTML =
      '<section class="panel" data-list-root><h2>Quick list</h2><p>Read-only summaries. Open the full register to make changes.</p><p role="status">Loading…</p><div class="tablewrap"></div><div class="inline-actions"><button class="secondary" data-back disabled>Previous</button><button class="secondary" data-next disabled>Next</button><button class="secondary" data-reload disabled>Refresh list</button></div></section>';
    const root = $('[data-list-root]');
    feature('summaries')
      .then(
        (m) =>
          root.isConnected &&
          m.mountList(root, { key, actor, staffName,
            leadSnapshot: key === 'leads' ? () => ({leads:scoped(state,actor),applications:state.applications,version:revision}) : null,
            refreshLeads: () => pullState(true), studentName: (id) => leadBy(id)?.name || id }),
      )
      .catch((e) => (root.querySelector('[role=status]').textContent = e.message));
    recordPresence();
    alerts();
    return;
  }
  $('#content').innerHTML = view();
  document.body.toggleAttribute('data-focus-overview', !!$('.focus-dashboard'));
  if (capabilities.workflow && ['dashboard', 'tasks'].includes(route) &&
      !['Management', 'Referral'].includes(me().accessRole)) {
    const queue = document.createElement('details');
    queue.className = 'panel';
    queue.dataset.workflowQueue = '';
    if (route === 'dashboard') queue.dataset.dashboardSection = 'work-queue';
    queue.innerHTML = '<summary>Work queue · Due dates and follow-ups</summary><div></div>';
    const focusQueue = $('[data-focus-queue]');
    if (focusQueue) {
      focusQueue.append(queue);
      $('[data-focus-open-queue]').onclick = () => {
        queue.open = true;
        queue.querySelector('summary').focus({ preventScroll: true });
        queue.scrollIntoView({ block: 'nearest' });
      };
    } else $('#content').prepend(queue);
    const host = queue.querySelector('div');
    queue.ontoggle = async () => {
      host.replaceChildren();
      if (!queue.open) return;
      host.textContent = 'Loading work queue…';
      try {
        const module = await feature('workflow');
        if (queue.isConnected && queue.open) {
          const body = document.createElement('div');
          host.replaceChildren(body);
          module.mountQueue(body, {
            actor, go, openStudent: (id) => act('student360', id).catch((e) => toast(e.message)),
            openFollowups: (leadId, appId) => {
              if (!leadBy(leadId) || appBy(appId)?.leadId !== leadId) return toast('Refresh this case first.');
              dialog('Application follow-ups', casePanel(leadId, appId));
            },
          });
        }
      } catch (e) {
        host.textContent = e.message;
      }
    };
  }
  const slot = $('#content > [data-feature]');
  if (slot) mountPage(slot, positionMailNotices, chooseAttachmentStudent);
  if (route === 'settings' && capabilities.security && me().accessRole === 'Owner') {
    const details = document.createElement('details');
    details.className = 'panel';
    details.dataset.ownerControls = '';
    details.innerHTML = '<summary>Security · Sessions and record history</summary><div>Loading…</div>';
    $('#syncHealth').after(details);
    details.ontoggle = async () => {
      const host = details.querySelector('div');
      if (!details.open) {
        host.replaceChildren();
        return;
      }
      try {
        const m = await feature('security');
        if (details.isConnected && details.open)
          m.mountSecurity(
            host,
            (id) =>
              state.staff.find((x) => x.id === id)?.name || state.referrals?.find((x) => x.id === id)?.name || id,
            actor,
          );
      } catch (e) {
        host.textContent = e.message;
      }
    };
  }
  if (route === 'monitor') {refreshActivity();refreshConnections();}
  mountWorkspaceTools({ root: $('#content'), apiRoot: '/api/gryn', cases: state.leads, context: route });
  if ($('#officeFinanceContent')) loadOfficeFinance();
  if ($('#paymentOfficeOverview')) mountOfficeOverview($('#paymentOfficeOverview'), financeMonth);
  recordPresence();
  alerts();
  addon.update();
  ops.update();
  design?.update();
  if(canEstimate()){
    const launch=document.createElement('button');
    launch.type='button';
    launch.dataset.act='openStudyCosts';
    launch.id='study-cost-launch';
    launch.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;max-width:100%;box-sizing:border-box;padding:15px 18px;margin:0 0 16px;background:#512453;color:white;border:0;border-radius:12px;cursor:pointer;font:600 16px/1.4 system-ui;text-align:left;white-space:normal';
    launch.innerHTML='<span>Calculator, currency converter &amp; study costs</span><span aria-hidden="true">Open ↗</span>';
    $('#content').prepend(launch);
    if(launchEstimator){
      launchEstimator=false;
      const url=new URL(location.href);url.searchParams.delete('tool');url.hash='dashboard';
      history.replaceState(null,'',url);queueMicrotask(()=>{if(launch.isConnected)launch.click()});
    }
  }
  syncController?.show();
}
let monitorData = {}, monitorConnections = {}, monitorKey = '', readingWork = false, readingConnections=false, lastConnectionAttempt=0, away = false;
let lastInteraction = Date.now(), lastInteractionMono=performance.now(),
  lastPublished = 0;
for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'touchmove', 'input'])
  document.addEventListener(
    event,
    (e) => {
      if (e.isTrusted && !document.hidden && !away) {
        lastInteraction = Date.now();lastInteractionMono=performance.now();
        recordPresence();
      }
    },
    { passive: true, capture: true },
  );
async function refreshActivity() {
  if (route !== 'monitor' || document.hidden || signingOut || readingWork || !activityAvailable) return;
  const date = document.querySelector('#monitorDate')?.value || taskDay();
  const period = document.querySelector('[data-monitor-period][aria-pressed="true"]')?.dataset.monitorPeriod || 'day';
  const key = period + date;
  if (key === monitorKey && Date.now()-lastActivityRead < 60000) return;
  readingWork = true;
  try {
    const requestTime=Date.now();
    const [from,to] = periodRange(date,period);
    const res = await fetch('/api/gryn/modules/activity?from='+from+'&to='+to,{cache:'no-store',signal:AbortSignal.timeout(lowData() ? 60000 : 18000)});
    if (!res.ok) throw Error();
    const result = await res.json();
    if (signingOut || route !== 'monitor') return;
    recentPresence = result.presence || {};
    const receivedAt=Date.now();
    monitorData = {...result,key,receivedAt,reportServerTime:result.serverTime};
    mergeMonitorConnection(result,requestTime);
    monitorKey = key;
    lastActivityRead = Date.now();
    if (!document.querySelector('dialog[open]') && !document.activeElement?.closest('#gxDesk input,#gxDesk select')) {
      const expanded=[...document.querySelectorAll('#content details')].map(x=>x.open);
      render();
      document.querySelectorAll('#content details').forEach((x,i)=>{if(expanded[i])x.open=true});
    }
  } catch {
    const status=document.querySelector('[data-work-status]');
    if(status) status.textContent='Live activity unavailable. Last saved records shown.';
  } finally {readingWork=false;}
}
function mergeMonitorConnection(result,requestTime){
 const receivedAt=Date.now();
 // Reject incomplete replies and out-of-order reports; preserve the last good snapshot.
 if(!Number.isFinite(result.serverTime)||!result.liveSessions||!result.presence||result.serverTime<(monitorConnections.serverTime||0))return;
 monitorConnections={liveSessions:result.liveSessions,presence:result.presence,serverTime:result.serverTime,receivedAt,clockOffset:result.serverTime-Math.round((requestTime+receivedAt)/2)};
}
async function refreshConnections(force=false){
 if(route!=='monitor'||document.hidden||signingOut||readingConnections||!activityAvailable||navigator.onLine===false)return;
 if(!force&&Date.now()-lastConnectionAttempt<15000)return;
 readingConnections=true;lastConnectionAttempt=Date.now();
 try{
  const requestTime=Date.now(),res=await fetch('/api/gryn/modules/activity?presence=1',{cache:'no-store',headers:presenceHeaders(),signal:AbortSignal.timeout(lowData()?30000:12000)});
  if(!res.ok)throw Error('Live connections temporarily unavailable');
  const result=await res.json();
  if(signingOut||route!=='monitor')return;
  mergeMonitorConnection(result,requestTime);
 }catch{}finally{
  readingConnections=false;
  if(route==='monitor'&&!signingOut&&!document.hidden&&!document.querySelector('dialog[open]')&&!document.activeElement?.closest('#gxDesk input,#gxDesk select'))render();
 }
}
function presenceIdleMs(){return Math.min(28800000,Math.max(0,Math.round(Date.now()-lastInteraction),Math.round(performance.now()-lastInteractionMono)));}
function presenceHeaders(){
 if(document.hidden||signingOut||blocked()||capabilities.readOnlyPreview)return {};
 return {'X-Gryn-Foreground':'1','X-Gryn-Page':route,'X-Gryn-Device':presenceDevice(),'X-Gryn-Idle-Ms':String(presenceIdleMs()),'X-Gryn-Away':away?'1':'0'};
}
function presenceDevice(){
 return navigator.userAgentData?.mobile||matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'mobile':'desktop';
}
function recordPresence(force=false) {
  if (fromStorage || document.hidden || signingOut || blocked() || capabilities.readOnlyPreview || (!force && route===lastMenu && lastInteraction <= lastPublished)) return;
  if (!force && Date.now() - lastPublished < (route === lastMenu ? 30000 : 1000)) return;
  lastMenu = route;
  if (activityAvailable) {
    if (navigator.onLine === false) return;
    lastPublished = Date.now();
    activity.publish({ menu: route, away, device: presenceDevice(), at: new Date(lastInteraction).toISOString(), idleForMs:presenceIdleMs() }).catch(() => {
      lastPublished = 0;
      if (!activityAvailable) recordPresence();
    });
    return;
  }
  lastPublished = Date.now();
  state.presence[actor] = { menu: route, at: new Date(lastInteraction).toISOString() };
  persist();
}
function workRecord() {
  const key = taskDay() + '-' + actor;
  return (state.work[key] ??= { elapsed: 0, runningSince: null });
}
function timeFor(id = actor) {
  return duration(workTotal(state, id));
}
function chatAlert(list) {
  const target = $('#alerttrack [data-live-messages]');
  if (!target) return;
  const msgs = unreadChat(list);
  const summary = `${myNotices().length+list.filter(n=>!n.read&&n.requiresAck).length} mandatory messages · ${msgs.length} unread messages`;
  target.textContent = msgs.length ? summary + ' · ' + String(msgs[0].body || '').slice(0, 90) : summary;
}
function alerts() {
  const m = metrics(state, actor),
    tasks = state.tasks.filter((t) => t.staffId === actor && t.day === taskDay() && !t.done),
    queue = liveAttention(state, actor, m);
  $('#alerttrack').innerHTML =
    `<span>Signed in: <b data-clock>${timeFor()}</b></span><button data-act="attention" data-id="pending">${queue.pending.length} pending cases</button>
    <button data-act="attention" data-id="cases">${queue.cases.length} unattended cases</button>
    <button data-act="attention" data-id="leads">${queue.leads.length} unattended leads</button>
    <button data-act="attention" data-id="followups">${queue.followups.length} overdue follow-ups</button>
    <button data-route="tasks">${tasks.length} unfinished daily tasks</button>
    <button data-route="chat"><span data-live-messages></span></button>
    <button data-act="attention" data-id="unseen">${queue.unseen.length} unattended issues</button>
    <button data-act="attention" data-id="issues">${queue.issues.length} unresolved issues</button>`;
  chatAlert(updates?.current() || state.notifications);
}
function statCards(items) {
  return `<div class="stats">${items.map(([label, n, note, to, tone = '#9e69b7', light = '#f1e6f8']) => `<button class="stat" style="--tone:${tone};--light:${light}" data-route="${to}"><div class="stat-icon">▦</div><small>${label}</small><strong>${n}</strong><span>${note}</span></button>`).join('')}</div>`;
}
function dashboard() {
  return dashboardPage({
    state,
    actor,
    dashboardPeriod,
    dashboardDate,
    addon,
    ops,
    me,
    isLeadership,
    isHR,
    leadTable,
    myNotices,
    staffName,
    focus: capabilities.focus,
    queue: capabilities.workflow && !['Management', 'Referral'].includes(me().accessRole),
  });
}
function filters() {
  return `<div class="tools"><input id="search" class="search" value="${esc(q)}" placeholder="Search student, application ID, student ID or course…" aria-label="Search records"><select id="statusFilter" aria-label="Status filter"><option value="">All statuses</option>${selectOptions([...new Set([...APP_STATUSES, ...VISA_STATUSES])], statusFilter)}</select><select id="ownerFilter" aria-label="Assigned staff"><option value="">All accessible staff</option>${staffOptions(
    ownerFilter,
    state.staff.filter((s) => scoped(state, actor).some((l) => l.staffId === s.id)),
  )}</select></div>`;
}

function leadDialog(id) {
  const l = leadBy(id);
  if (l && !visibleLead(state, actor, l)) throw Error('Record not available.');
  const edit = canEdit(state, actor, 'leads', l);
  if (!edit) return dialog('Lead details', leadDetails(l) + casePanel(l.id));
  dialog(
    l ? 'Lead · ' + l.name : 'New lead',
    `${l ? leadDetails(l) : '<div class="info">A linked draft is created with In review status. Staff-originated leads auto-assign to that staff member. New social-media leads from Admin route to an available Marketing profile; Share the marketing form link to collect enquiries directly into Leads.</div>'}${leadFields(l || {})}<details><summary>Shareable marketing form link</summary>${marketingLinkPanel()}</details>`,
    'lead',
    id,
  );
  if (l) document.querySelector('#dialogbody').insertAdjacentHTML('beforeend', casePanel(l.id));
}

function documentCategories(docs, receipt = false, visa = false, destination = '', visaType = 'Study visa') {
  return (
    docs
      .map(
        (d) =>
          `<label>${esc(d.name)}<select name="existing-${d.id}"${visa ? ' data-visa-category' : ''}>${visa ? renderVisaDocumentOptions(destination, d.category ?? '', visaType) : selectOptions(receipt ? ['Payment receipt', ...DOC_CATEGORIES] : DOC_CATEGORIES, d.category || 'Other')}</select></label>`,
      )
      .join('') + docsList(docs, visa ? d => visaDocumentLabel(d.category,destination,visaType) : undefined)
  );
}

let platformFilter = '';
document.addEventListener('change', (e) => {
  if (e.target.id === 'submissionPlatformFilter') {
    platformFilter = e.target.value;
    refreshResults();
  }
});

function docsList(documents, categoryLabel = d => d.category || 'Unclassified') {
  return documents.length
    ? documents
        .map(
          (d) =>
            `<div class="docrow"><span><strong>${esc(d.name)}</strong><small>${esc(categoryLabel(d))} · ${Math.ceil(d.size / 1024)} KB ${d.converted ? '· Converted to PDF' : ''}</small></span>${button('Download', 'doc', d.id)}</div>`,
        )
        .join('')
    : '<p class="hint">No documents saved yet.</p>';
}
function openAttentionRecord(id){
  const a=appBy(id);
  if(!a)throw Error('Application not available.');
  const v=state.visas.find(v=>v.appId===id);
  if(v&&pages(state,actor).includes('visa')){go('visa');return visaDialog(v.id);}
  return appDialog(id);
}
function appDialog(id) {
  const a = appBy(id);
  if (!a || !visibleApplication(state, actor, leadOf(a),a)) throw Error('Application not available');
  const baseLead = leadOf(a),
    l = {
      ...baseLead,
      ...Object.fromEntries(
        ['school', 'course', 'country', 'intake', 'intakeYear'].filter((k) => a[k]).map((k) => [k, a[k]]),
      ),
    },
    edit = canEdit(state, actor, 'applications', l);
  let body =
    (visibleLead(state,actor,baseLead)?button('Student 360°', 'student360', l.id, 'secondary') + button('Coridr document review', 'coridrReview', a.id, 'secondary'):'') +
    `<section class="info"><strong>Application preparation</strong><a href="/charlin.html?app=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">Open statement and interview tools ↗</a></section>` +
    (a.documentsInheritedFrom
      ? '<p class="info">Unchanged approved documents retain their approval for up to five applications for this student. Add a separate personal statement for this course. New or changed documents require review.</p>'
      : '') +
    leadDetails(l) +
    `<div class="detailtop"><span>${badge(a.status === 'In review' && approvalCurrent(state, a) ? 'Ready for submission' : a.status)}</span></div>`;
  body += `<div class="detailgrid"><div><small>Application ID</small><p style="overflow-wrap:anywhere;user-select:all">${esc(applicationReference(a))}</p></div><div><small>University student ID</small><p data-university-student-id>${esc(studentIdLabel(a))}</p>${a.studentIdCapture?.status==='review'?'<small>Review the offer for the correct student ID.</small>':''}</div></div>`;
  if (a.visaId)
    body += `<div class="status-lock"><span>Visa processing has started. Update status only in Visa.</span>${button('Open Visa record', 'visa', a.visaId)}</div>`;
  else if (edit)
    body += choose(
      'Application status',
      'status',
      selectOptions(APP_STATUSES, a.status),
      !edit,
    );
  if (edit)
    body += `<div class="formgrid">${choose('Staff application rating', 'manualRank', '<option value="">Choose rating</option>' + selectOptions(['Green', 'Amber', 'Red'], a.manualRank))}${area('Assessment notes / corrections needed', 'manualNotes', a.manualNotes || '')}${choose('Program', 'program', '<option value="">Choose program</option>' + selectOptions(PROGRAMS, a.program))}${choose('Top-Up qualification route', 'topUpQualification', '<option value="">Choose route</option>' + selectOptions(['HND', 'Third-class BSc'], a.topUpQualification))}${area('Additional admission notes (optional)', 'incompleteDocumentsNote', a.incompleteDocumentsNote || '')}${choose('IELTS required for this institution / destination?', 'englishRequired', selectOptions(['Not confirmed', 'Yes', 'No'], a.englishRequired || 'Not confirmed'))}${ops.schoolField(a.school || l.school)}${field('Course', 'course', a.course || l.course)}${ops.countryField(a.country || l.country)}${ops.intakeFields({ ...l, ...a })}${field('Passport number', 'passportNumber', a.passportNumber || l.passportNumber || '')}${choose('Travelling with dependants', 'dependentStatus', '<option value="">Choose</option>' + selectOptions(['Yes', 'No'], a.dependentStatus || l.dependentStatus))}${area('Application details / next action', 'applicationNotes', a.applicationNotes || '')}${choose('Any previous visa refusals?', 'refusalHistory', '<option value="">Select Yes or No</option>' + selectOptions(['Yes', 'No'], a.refusalHistory || l.refusalHistory))}${area('Refusal details: country, date and reason', 'refusalDetails', a.refusalDetails || '')}<label class="field full"><span><input type="checkbox" name="refusalDeclaration" ${a.refusalDeclaration ? 'checked' : ''}> I confirm the visa refusal history has been asked, recorded and checked.</span></label></div><p class="info">Payment receipts must be uploaded from the Payment register. Selecting Deposit paid creates its Tuition deposit entry automatically.</p><div class="docbox"><label for="files">Supporting documents</label><input id="files" name="files" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" multiple><p class="hint">JPG and PNG images automatically become PDFs. Up to 10 MB per file. You can select files in several batches. Choose Conditional offer or Unconditional offer for an offer letter; the CRM will attempt to capture its university student ID after saving. Review each file category before saving.</p><div id="bulkCategories"></div></div>`;
  if (edit && !a.visaId) body += handoffMarkup(state, l.school);
  if(teamWorkflow(state)&&hasOpenAdmissionsCase(state,baseLead)&&canAssignAdmissions(state,actor,baseLead)) body += `<button type="button" class="secondary" data-ops="assignApplication" data-id="${esc(a.id)}">Allocate / transfer Admissions</button>`;
  body += workflowPanel(state, actor, a);
  body += '<div id="applicationChecklist">' + applicationChecklist(a) + '</div>';
  body +=
    addon.qualityBadge(a.id) +
    (edit
      ? a.documents
          .map(
            (d) =>
              `<div class="application-document"><strong>${esc(d.name)}</strong><label>Category<select name="existing-${d.id}">${selectOptions(DOC_CATEGORIES, d.category || 'Other')}</select></label><label><input type="checkbox" name="remove-${esc(d.id)}"> Delete this document when saving</label>${button('Download', 'doc', d.id)}</div>`,
          )
          .join('')
      : docsList(a.documents));
  body += `<div class="inline-actions">${button('Record follow-up today', 'followup', a.id)}${state.payments.find((p) => p.appId === a.id && p.origin === 'application' && p.type === 'Tuition deposit') ? button('Open tuition deposit payment', 'payment', state.payments.find((p) => p.appId === a.id && p.origin === 'application' && p.type === 'Tuition deposit').id) : ''}${canEdit(state, actor, 'leads', l) ? button('Edit lead / assignment', 'lead', l.id) : ''}</div>`;
  dialog('Application · ' + l.name, body, edit ? 'app' : '', id);
  const form = document.querySelector('#dialogbody form[data-form="app"]');
  if (form && form.elements.submissionRoute)
    bindHandoff(form, state, async (event, route, missingUrl) => {
      if (workflowActive(state) && l.admissionId !== actor)
        throw Error('Only the assigned Admission Officer can submit.');
      assertSubmissionRelease(state, a);
      await flush();
      if (syncFailed) throw Error('Resolve pending changes before recording work.');
      const snapshot = structuredClone(baseline);
      const result = await requestJSON('/api/gryn/action', {
        action: 'submissionWork',
        event,
        routeId: route.id,
        missingUrl,
        id: a.id,
      });
      state = applyChanges(result.state, changesBetween(snapshot, state));
      baseline = structuredClone(result.state);
      revision = result.version;
      if (missingUrl)
        return directory(result.state).find(
          (r) =>
            r.kind === route.kind &&
            r.url === missingUrl &&
            r.school.trim().toLowerCase() === route.school.trim().toLowerCase(),
        );
    });
  const savedOffers=(a.documents||[]).filter(d=>['Conditional offer','Unconditional offer'].includes(d.category));
  if(edit&&savedOffers.length){
    const section=document.createElement('section');
    section.className='panel';
    section.innerHTML=`<details><summary>Confirm student ID from saved offer</summary><label>Offer letter<select data-id-offer>${savedOffers.map(d=>`<option value="${esc(d.id)}">${esc(d.name)} · ${esc(d.category)}</option>`).join('')}</select></label><label>University student ID<input data-id-value maxlength="32" autocomplete="off" value="${esc(a.universityStudentId||'')}"></label><p class="hint">Confirm only the ID printed on the selected offer. Do not enter a passport or application reference.</p><button type="button" class="secondary smallbtn" data-id-confirm>Confirm student ID</button><p role="status" data-id-feedback></p></details>`;
    document.querySelector('#dialogbody').append(section);
    const control=section.querySelector('[data-id-confirm]'),feedback=section.querySelector('[data-id-feedback]');
    control.onclick=async()=>{
      const studentId=section.querySelector('[data-id-value]').value.trim(),documentId=section.querySelector('[data-id-offer]').value;
      if(!studentId){feedback.textContent='Enter the ID printed on the offer.';return;}
      control.disabled=true;feedback.textContent='Saving…';
      try{
        await flush();if(syncFailed)throw Error('Save pending changes first.');
        const snapshot=structuredClone(baseline);
        const result=await requestJSON('/api/gryn/action',{action:'confirmOfferStudentId',appId:a.id,documentId,studentId});
        state=applyChanges(result.state,changesBetween(snapshot,state));baseline=structuredClone(result.state);revision=result.version;
        const current=appBy(a.id),label=document.querySelector('[data-university-student-id]');
        if(label)label.textContent=studentIdLabel(current);
        feedback.textContent='Student ID confirmed.';refreshResults();toast('Student ID confirmed.');
      }catch(error){feedback.textContent=error.message||'Unable to save the ID. Please retry.';}
      finally{control.disabled=false;}
    };
  }
  document.querySelector('#dialogbody').insertAdjacentHTML('beforeend', casePanel(l.id, a.id));
}

async function saveDailyTask(data) {
  await flush();
  if (syncFailed) throw Error('Pending changes must sync before this task can be saved.');
  const result = await requestJSON('/api/gryn/action', data);
  state = result.state;
  baseline = structuredClone(state);
  revision = result.version;
  $('#dialog').close();
  render();
  toast(
    data.action === 'assignDailyTask'
      ? 'Task assigned. The team member has been notified.'
      : data.action === 'manageDailyTask'
      ? (data.operation === 'complete' ? 'Task completed with an audit note.' : 'Task moved with an audit note.')
      : 'Task follow-up saved.',
  );
}

let uploadFailures = [],
  uploadSaved = 0;
async function storeDocs(files, target) {
  const result = await uploadBatch(files, async (file, index) => {
    const prepared = await prepareDocument(file),
      id = makeId();
    await fileStore('put', id, prepared.blob);
    stagedFiles.push(id);
    return {
      id,
      name: prepared.name,
      size: prepared.blob.size,
      converted: prepared.converted,
      originalName: file.name,
      category: document.querySelector('[name="upload-' + index + '"]')?.value || 'Other',
    };
  });
  uploadFailures.push(...result.rejected);
  uploadSaved += result.accepted.length;
  target.push(...result.accepted);
  return result.accepted;
}

function mustFinance() {
  if (!['Owner', 'Operations', 'Management'].includes(me().accessRole))
    throw Error('Organisation accounting access is restricted to finance roles.');
}
function canEstimate(){
 return route==='dashboard' && !blocked() && !myNotices().length &&
  state.staff.some(person=>person.id===actor) && !me().disabledMenus?.includes('study-cost') &&
  ['Owner','Operations','Management','Relationship Management','Admission Team','Marketing Team'].includes(me().accessRole);
}
async function openHistoricReferralAssignment(){
  await flush();
  if(syncFailed)throw Error('Save pending CRM changes first.');
  dialog('Assign staff or link a referral',`<div id="historicReferralAssignment"><p>Enter the exact GII application reference. The assignment applies to every existing application under this student case.</p><label>Application reference<input id="historicReference" autocomplete="off" maxlength="150"></label><button type="button" class="primary" id="historicLookup">Find application</button><div id="historicResult" aria-live="polite"></div></div>`);
  const root=$('#historicReferralAssignment'), result=root.querySelector('#historicResult'),lookup=root.querySelector('#historicLookup');
  lookup.onclick=async()=>{
    const q=root.querySelector('#historicReference').value.trim();if(!q){result.textContent='Enter an application reference.';return;}
    lookup.disabled=true;result.textContent='Searching…';
    try{
      const r=await fetch('/api/gryn/referral-assignment?q='+encodeURIComponent(q),{credentials:'same-origin',cache:'no-store'}), data=await r.json();
      if(!r.ok)throw Error(data.error||'Search failed.');
      const a=data.applications.length===1?data.applications[0]:null;
      if(!a){result.textContent='No unique application matches that reference.';return;}
      const local=state.applications.find(x=>x.id===a.id),lead=local&&state.leads.find(l=>l.id===local.leadId);
      const staffAction=teamWorkflow(state)&&allocatableCase(local)&&canAssignAdmissions(state,actor,lead)
        ? '<section class="panel"><strong>'+esc(lead.name)+' · '+esc(a.reference)+'</strong><p>Choose the staff member processing this student’s applications. This keeps referral access unchanged.</p><button type="button" class="primary" data-ops="assignApplication" data-id="'+esc(a.id)+'">Assign to staff</button></section>' : '';
      if(a.studentPortalLinked){result.innerHTML=staffAction+'<p>A student portal is linked. Contact Operations before sharing with an agent.</p>';return;}
      const old=data.agents.find(p=>p.id===a.referralId)?.name|| (a.referralId?'Existing referral':'Unassigned');
      result.innerHTML=staffAction+'<h3>Link external referral</h3><p><strong>'+esc(a.student)+'</strong> · '+esc(a.reference)+'</p><p>'+esc(a.school)+' · '+esc(a.course)+'</p><p>Current referral: '+esc(old)+' · '+a.applicationIds.length+' linked application(s)</p><label>New referral<select id="historicTarget"><option value="">Choose referral</option>'+data.agents.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+esc(p.accessStatus)+'</option>').join('')+'</select></label><label><input type="checkbox" id="historicConfirm"> I have verified the student belongs to this referral and confirm sharing all '+a.applicationIds.length+' linked applications and permitted case details.</label><button type="button" class="primary" id="historicSave">Save referral assignment</button><p id="historicFeedback" role="status"></p>';
      const saveButton=result.querySelector('#historicSave'), feedback=result.querySelector('#historicFeedback');
      saveButton.onclick=async()=>{
        const referralId=result.querySelector('#historicTarget').value;
        if(!referralId||!result.querySelector('#historicConfirm').checked){feedback.textContent='Choose a referral and confirm the student and linked cases.';return;}
        saveButton.disabled=true;
        try{
          await flush();if(syncFailed)throw Error('Save pending CRM changes first.');
          const response=await requestJSON('/api/gryn/referral-assignment',{appId:a.id,referralId,expectedApplicationIds:a.applicationIds,expectedReferralId:a.referralId,identityConfirmed:true});
          state=response.state;baseline=structuredClone(state);revision=response.version;
          $('#dialog').close();render();toast(response.status==='Pending'?'Referral assigned. Portal access begins after activation.':'Referral assigned. Existing applications are now visible to the referral.');
        }catch(e){feedback.textContent=e.message||'Assignment failed. Refresh and retry.';}finally{saveButton.disabled=false;}
      };
    }catch(e){result.textContent=e.message||'Search failed. Try again.';}finally{lookup.disabled=false;}
  };
}
async function act(action, id, operation) {
  assertRecordAvailable(id);
  if(action==='campaignUpload'){
    const user=actor;
    return campaignDialog({dialog,esc,save:async()=>{await flush();if(syncFailed||user!==actor)throw Error('Reopen after syncing changes.');},apply:data=>{
      if(actor!==user)return;
      state=data.state;baseline=structuredClone(state);revision=data.version;$('#dialog').close();render();toast(data.created+' leads imported and assigned.');
    }});
  }
  if(action==='assignHistoricalReferral')return openHistoricReferralAssignment();
  if(action==='openStudyCosts'){
    if(!canEstimate())return;
    const owner=actor,mod=await feature('study-cost');
    if(owner===actor && canEstimate())mod.openStudyCosts();
    return;
  }
  if (action === 'printReport') {
    if(reportCfg.type==='mail'&&reportCfg.mailStatus!=='ready')throw Error('Wait for email activity to load before printing.');
    window.print();
    return;
  }
  if (action === 'routeDirectory' || action === 'editRoute') {
    if (!['Owner', 'Operations'].includes(me().accessRole) || !pages(state, actor).includes('admin'))
      throw Error('Admin Management access required.');
    if (action === 'routeDirectory') return dialog('Submission links', adminList(state));
    return dialog(
      'Submission link',
      adminFields(directory(state).find((r) => r.id === id)),
      'submissionLink',
      id || '',
    );
  }
  if (action === 'coridrSetup') return (await feature('coridr')).openCoridrSetup();
  if (action === 'coridrReview') {
    await flush();
    if (syncFailed) throw Error('Save your application changes before opening Coridr.');
    return (await feature('coridr')).openCoridrReview(id);
  }
  if (action === 'credibility') {
    const a = appBy(id);
    requireEdit(state, actor, 'applications', leadOf(a));
    const checks = a.credibilityChecks || {};
    return dialog(
      'Credibility interview summary',
      Object.entries({
        deposit: 'Deposit payment confirmed',
        interview: 'Pre-CAS interview completed',
        bank: 'Bank statement reviewed and confirmed',
        refusal: 'Visa refusal history confirmed',
      })
        .map(
          ([key, label]) =>
            `<label><input type="checkbox" name="${key}" ${checks[key] ? 'checked' : ''}> ${label}</label>`,
        )
        .join('') + area('Interview summary', 'summary', checks.summary || ''),
      'credibility',
      id,
    );
  }
  if (action === 'inviteDirectStudent') {
    const l = leadBy(id);
    if (!l || !visibleLead(state, actor, l) || !['Owner','Operations'].includes(me().accessRole) || l.referralId || l.studentAccountId) throw Error('Choose a direct student without a portal account.');
    return dialog('Invite student to portal',
      '<p>The existing application, shared documents and payment records will become accessible after the student sets a password and receives Operations approval. Verify their identity and email directly first.</p>'+
      '<p><strong>'+esc(l.name)+'</strong> · '+esc(l.email||'No email recorded')+'</p>'+
      '<form data-form="inviteDirectStudent" data-id="'+esc(id)+'" data-sensitive="true" autocomplete="off"><label>Retype the student email<input type="email" name="confirmEmail" required autocomplete="off"></label><label><input type="checkbox" name="identityConfirmed" required> I have verified the student identity, email and suitability of shared case information.</label><button class="primary" type="submit">Queue secure invitation</button></form>');
  }
  if (action === 'student360') {
    const l = leadBy(id);
    if (!l || !visibleLead(state, actor, l)) throw Error('Student unavailable.');
    const a = appBy(l.applicationId);
    return dialog(
      'Student 360°',
      studentProfile(state, id, pages(state, actor)) +
        (['Owner','Operations'].includes(me().accessRole)&&!l.referralId&&!l.studentAccountId&&l.email?button('Invite student to portal','inviteDirectStudent',id,'primary'):'') +
        (a
          ? `<div class="inline-actions">${me().accessRole === 'Marketing Team' ? ((workflowActive(state)||teamWorkflow(state)&&canAssignAdmissions(state,actor,l)) ? `<button type="button" class="primary smallbtn" data-ops="assignApplication" data-id="${esc(l.applicationId)}">Assign Admissions</button>` : button('Hand to manager', 'handoff', l.id)) : button(a?.visaId || leadActionLabel(a) === 'View application' ? 'View application' : 'Proceed to application', 'proceed', l.id, 'primary')}</div>`
          : ''),
    );
  }
  if (action === 'createExternalAccount')
    return dialog(
      'Create agent / student account',
      `<form data-form="createExternalAccount" data-sensitive="true" autocomplete="off"><label>Account type<select name="accountType"><option value="agent">Agent / referral</option><option value="student">Student</option></select></label><label>Name<input name="name" required maxlength="150"></label><label>Email<input type="email" name="email" required></label><label>Phone / WhatsApp<input name="phone" maxlength="40"></label>${
        isLeadership()
          ? ['Marketing Team', 'Admission Team']
              .map((role, i) =>
                choose(
                  i ? 'Admission officer' : 'Relationship Manager (Marketing)',
                  ['marketingId', 'admissionId'][i],
                  '<option value="">Assign later</option>' +
                    staffOptions(
                      '',
                      state.staff.filter((u) => u.accessRole === role && !u.frozen && !u.loggedOut),
                    ),
                ),
              )
              .join('')
          : me().accessRole==='Marketing Team' ? `<div data-agent-team><p>Relationship Manager · ${esc(me().name)} (you)</p><label>Admission officer<select name="admissionId"><option value="">Assign later</option>${staffOptions('',state.staff.filter(u=>u.accessRole==='Admission Team'&&!u.frozen&&!u.loggedOut))}</select></label></div>` : ''
      }<p>The account stays pending until Operations or the Owner approves portal access. New agents receive their welcome and password setup email only after activation.</p><button class="primary">Create account</button></form>`,
    );
  if (action === 'taskManage') {
    if (!['Owner', 'Operations'].includes(me().accessRole)) throw Error('Owner or Operations access required.');
    const t = state.tasks.find((task) => task.id === id);
    if (!t || t.done) throw Error('This task is already completed or unavailable.');
    if (!['complete', 'rollover'].includes(operation)) throw Error('Choose the task action.');
    const today = taskDay();
    const tomorrow = new Date(Math.max(Date.parse(today + 'T00:00:00Z'), Date.parse(t.day + 'T00:00:00Z')) + 86400000).toISOString().slice(0, 10);
    return dialog(
      operation === 'complete' ? 'Confirm task completed' : 'Carry task to another day',
      `<p><strong>${esc(t.text)}</strong></p><p>Assigned to ${esc(staffName(t.staffId))} · ${esc(t.day)}</p><form data-form="manageDailyTask" data-id="${esc(t.id)}"><input type="hidden" name="operation" value="${operation}">${operation === 'rollover' ? `<label>New task date<input type="date" name="day" min="${tomorrow}" value="${tomorrow}" required></label>` : ''}<label>Reason and work update<textarea name="note" required maxlength="2000"></textarea></label><button type="submit" class="primary">${operation === 'complete' ? 'Confirm completed' : 'Save new task date'}</button></form>`,
    );
  }
  if (action === 'taskFollowup') {
    const t = state.tasks.find((t) => t.id === id);
    if (!t) throw Error('This task is no longer available.');
    const reconciliation=isReconciliationTask(t)&&!t.done&&(t.staffId===actor||isLeadership());
    dialog(
      'Task follow-up',
      `<p><strong>${esc(t.text)}</strong></p><p>${esc(staffName(t.staffId))} · ${esc(t.day)} · ${t.done ? 'Completed' : 'Pending'}</p>${(t.followups || []).map((n) => `<article><strong>${esc(staffName(n.actorId))}</strong> <small>${esc(new Date(n.at).toLocaleString())}</small><p style="white-space:pre-wrap">${esc(n.note)}</p></article>`).join('') || '<p>No follow-up notes yet.</p>'}${reconciliation?reconciliationMarkup():''}<form data-form="followDailyTask" data-id="${t.id}"><label>Progress update or follow-up request<textarea name="note" required maxlength="2000"></textarea></label><button class="primary">Save follow-up</button></form>`,
    );
    if(reconciliation)await mountReferralReconciliation($('#referralReconciliation'),t.id,{save:async payload=>{
      await flush();if(syncFailed)throw Error('Save pending CRM changes first.');
      const response=await requestJSON('/api/gryn/referral-assignment',payload);
      state=response.state;baseline=structuredClone(state);revision=response.version;
      render();toast('Verified referral assignment saved.');
    }});
    return;
  }
  if (action === 'quarterlyCommission') return (await feature('quarterly')).openQuarterlyCommission();
  if (action === 'manageStaffMail') {
    if (!['Owner','Operations'].includes(me().accessRole) || !pages(state,actor).includes('admin')) throw Error('Admin Management access required.');
    return (await feature('email')).openStaffMailSetup(id || '');
  }
  if (action === 'emailSetup') return (await feature('emailSetup')).openEmailSetup();
  if (action === 'smtpStatus') {
    const r = await fetch('/api/gryn/smtp-status'),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    return dialog(
      'Email notifications & delivery',
      `<p><strong>Automation: ${d.automationEnabled ? 'Enabled' : 'Disabled'}</strong></p><p>Last background check: ${d.backgroundCheck?.last_reminder_check ? esc(new Date(d.backgroundCheck.last_reminder_check).toLocaleString()) : 'Waiting for first check'}</p><p>${d.configured ? 'Mailbox credentials are configured.' : 'Mailbox password is missing.'} ${esc(d.host)} · port ${esc(d.port)} · ${esc(d.from)}</p>${table(
        ['Recipient', 'Status', 'Result'],
        d.recent.map((m) => [
          esc(m.recipient),
          esc(m.status),
          esc(m.error || (m.sent_at && new Date(m.sent_at).toLocaleString()) || 'Waiting'),
        ]),
      )}${button('Queue test to business mailbox', 'smtpTest', '', 'primary')}${button('Refresh results', 'smtpStatus')}`,
    );
  }
  if (action === 'smtpTest') {
    const r = await fetch('/api/gryn/smtp-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    toast('SMTP test queued. Refresh results after the send attempt.');
    return act('smtpStatus');
  }
  if (action === 'securityStatus') {
    const r = await fetch('/api/gryn/security'),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    return dialog(
      'Security & backups',
      `${table(
        ['Backup time', 'Status'],
        d.backups.map((b) => [esc(new Date(b.created).toLocaleString()), esc(b.status)]),
      )}${button('Create and verify backup now', 'securityBackup', '', 'primary')}<h3>Recent security events</h3>${table(
        ['Time', 'Event', 'Account'],
        d.events
          .slice(0, 30)
          .map((e) => [esc(new Date(e.at).toLocaleString()), esc(e.event), esc(staffName(e.actor))]),
      )}`,
    );
  }
  if (action === 'securityBackup') {
    toast('Creating and verifying a private backup…');
    const r = await fetch('/api/gryn/security-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    toast(
      'Local backup verified, including ' +
        d.verification.files +
        ' document(s). Remote delivery: ' +
        (d.backup.remote?.status || 'not-connected') +
        '.',
    );
    return act('securityStatus');
  }
  if (action === 'passwordReset') {
    await flush();
    if (syncFailed) throw Error('Resolve unsaved changes first.');
    const r = await fetch('/api/gryn/password-reset'),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    return dialog(
      'Reset account password',
      `<form id="resetAccountPassword"><label>Account<select name="email" required><option value="">Choose account by email</option>${d.accounts.map((a) => `<option value="${esc(a.email)}">${esc(a.email)} · ${esc(a.name)} · ${esc(a.role)} · ${esc(a.portal)}</option>`).join('')}</select></label><label>New password<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><p>This signs the account out of its existing sessions. Share the new password privately. Suspended accounts remain suspended until restored separately.</p><p id="resetPasswordError" role="alert"></p><button class="primary">Reset password & sign out sessions</button>${button('Cancel', 'close')}</form>`,
    );
  }
  if (['requestVisaApproval', 'approveVisaSubmission', 'declineVisaSubmission', 'visaFollowup'].includes(action)) {
    if (route !== 'visa') throw Error('Open the Visa menu first.');
    if ($('#dialogbody form')?.dataset.unsaved)
      throw Error('Save changes before requesting an update or deciding approval.');
    await flush();
    if (syncFailed) throw Error('Resolve unsaved changes first.');
    const r = await fetch('/api/gryn/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          visaId: id,
          ...(action === 'visaFollowup' ? { note: prompt('What visa update do you need?') || '' } : {}),
        }),
      }),
      data = await r.json();
    if (!r.ok) throw Error(data.error);
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    formNav.reset();
    render();
    visaDialog(id);
    return toast(action === 'visaFollowup' ? 'Visa update requested.' : 'Visa approval updated.');
  }
  if (action === 'deleteStudent') {
    if (!isLeadership()) throw Error('Admin access required.');
    const l = leadBy(id);
    return dialog(
      'Delete complete student record',
      `<p>Delete <strong>${esc(l.name)}</strong> and all linked applications, visa records, receipt records and case conversations from the active CRM? Admins can restore it from All users. Posted accounting entries remain in the ledger for audit.</p><label>Type the student’s full name to confirm<input id="deleteStudentName" autocomplete="off"></label>${button('Confirm delete student', 'confirmDeleteStudent', id, 'danger')}`,
    );
  }
  if (action === 'confirmDeleteStudent' || action === 'restoreStudent') {
    if (!isLeadership()) throw Error('Admin access required.');
    if (action === 'restoreStudent' && !confirm('Restore this student and all archived case records?')) return;
    await flush();
    if (syncFailed) throw Error('Save pending changes first.');
    const r = await fetch('/api/gryn/student-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: action === 'restoreStudent' ? 'restoreStudent' : 'deleteStudent',
          leadId: id,
          id,
          confirmName: $('#deleteStudentName')?.value,
          version: revision,
        }),
      }),
      data = await r.json();
    if (!r.ok) throw Error(data.error);
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    $('#dialog').close();
    formNav.reset();
    render();
    return toast(action === 'restoreStudent' ? 'Student restored.' : 'Student moved to deleted records.');
  }
  if (action === 'marketingLink') return dialog('Share your lead enquiry form', marketingLinkPanel());
  if (action === 'copyMarketingLink') {
    const input = $('#marketingUrl');
    try {
      await navigator.clipboard.writeText(input.value);
      toast('Marketing link copied.');
    } catch {
      input.focus();
      input.select();
      toast('Select and copy the link shown.');
    }
    return;
  }
  if (action === 'importLegacy') {
    return (
      dialog(
        'Import existing records',
        `<p>Choose a JSON export from either previous portal. Cases are merged without replacing shared records. Legacy details are retained; documents must be uploaded again. Finance and chat history remain in the original export and are not posted into the shared registers.</p><input type="file" id="legacyFile" accept="application/json"><button class="primary" id="doImport">Import cases</button>`,
      ),
      ($('#doImport').onclick = async () => {
        try {
          const file = $('#legacyFile').files[0];
          const local = file ? JSON.parse(await file.text()) : null;
          if (!local) throw Error('Choose an export first.');
          await flush();
          if (syncFailed) throw Error('Resolve unsaved changes first.');
          const r = await fetch('/api/gryn/import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version: revision, source: local.apps ? 'staff' : 'admin', state: local }),
          });
          const result = await r.json();
          if (!r.ok) throw Error(result.error);
          location.reload();
        } catch (err) {
          toast(err.message);
        }
      })
    );
  }
  if (action === 'close') return formNav.discardClose();
  if (action === 'resumeSession' && !me().frozen && !me().loggedOut) {
    sessionVersion = me().sessionVersion || 0;
    return render();
  }
  if (blocked()) throw Error('Your session is restricted.');
  if (action === 'manageStudentApplications') return manageStudentApplications(id);
  if (action === 'studentApplications') return studentApplications(id);
  if (action === 'addStudentApplication') return extraApplicationDialog(id);
  if (action === 'newApplication')
    return dialog(
      'Add application',
      `<form data-form="chooseStudent"><label>Existing student<select name="leadId" required><option value="">Choose student</option>${scoped(
        state,
        actor,
      )
        .map((l) => `<option value="${esc(l.id)}">${esc(l.name)} · ${esc(l.email)}</option>`)
        .join(
          '',
        )}</select></label><button class="primary">Continue with this student</button></form><div class="inline-actions">${button('New student & application', 'newStudentApplication', '', 'secondary')}</div>`,
    );
  if (action === 'newStudentApplication' || action === 'newDirectVisa')
    return dialog(
      action === 'newDirectVisa' ? 'Apply for visa' : 'Add application',
      leadFields() +
        (action === 'newDirectVisa'
          ? choose('Visa type', 'visaType', selectOptions(['Study visa', 'Visit visa', 'Tourism visa']))
          : ''),
      action === 'newDirectVisa' ? 'directVisa' : 'directApplication',
    );
  if (action === 'newLead') return leadDialog();
  if (action === 'lead') {
    if(id && liveAttention(state,actor,metrics(state,actor)).leads.some(l=>l.id===id))return act('reviewLead',id);
    return leadDialog(id);
  }
  if (action === 'proceed') {
    const l = leadBy(id);
    if (canEdit(state, actor, 'leads', l) && me().accessRole !== 'Marketing Team' && (!teamWorkflow(state)||canEdit(state,actor,'applications',l))) {
      const a = submitLead(state, actor, id);
      persist();
      go('applications');
      return act('app',a.id);
    }
    return act('app',l.applicationId);
  }
  if (action === 'app') {
    if(liveAttention(state,actor,metrics(state,actor)).cases.some(a=>a.id===id))return act('attendCase',id);
    return appDialog(id);
  }
  if (action === 'visa') {
    go('visa');
    return visaDialog(id);
  }
  if (action === 'visaPayment') {
    const p = visaPayment(state, actor, id);
    persist();
    $('#dialog').close();
    go('payments',paymentSection(p));
    return paymentDialog(p.id);
  }
  if (action === 'followup') {
    const a=appBy(id),l=leadOf(a);
    requireEdit(state,actor,'applications',l);
    const note=prompt('Record the follow-up update and next action:');
    if(!note?.trim())return;
    await flush();if(syncFailed)throw Error('Save pending changes before recording follow-up.');
    const result=await requestJSON('/api/gryn/action',{action:'caseFollowup',appId:a.id,leadId:l.id,note:note.trim(),shared:false});
    state=result.state;baseline=structuredClone(state);revision=result.version;render();toast('Follow-up recorded. Assigned team notified.');
    return appDialog(a.id);
  }
  if (action === 'handoff') {
    const l = leadBy(id);
    requireEdit(state, actor, 'leads', l);
    return dialog(
      'Hand lead to Relationship Manager',
      choose(
        'Relationship Manager',
        'managerId',
        staffOptions(
          l.relationshipId,
          state.staff.filter((u) => u.accessRole === 'Relationship Management'),
        ),
      ),
      'handoff',
      id,
    );
  }
  if (action === 'newPayment') {
    if (!canEdit(state, actor, 'payments')) throw Error('Payment record creation is not available.');
    const options=paymentApplicationOptions(state.applications,state.leads,(l,a)=>visiblePayment(state,actor,l,a)&&canEdit(state,actor,'payments',l),id||'');
    dialog('New payment request',
      renderPaymentStudentPicker(options)+
      '<div class="formgrid">'+choose('Origin','origin',selectOptions(['application','visa']))+'</div>' ,'newPayment');
    mountPaymentStudentSearch($('#dialogbody'),options);
    return;
  }
  if (action === 'payment') {
    const p=state.payments.find(p=>p.id===id);
    if(!p)throw Error('Payment record not found.');
    go('payments',paymentSection(p));
    return paymentDialog(id);
  }
  if (action === 'goFinance') {
    go('payments');
    return;
  }
  if (action === 'newVoucher') {
    return voucherDialog();
  }
  if (action === 'approveVoucher') {
    approveVoucher(state, actor, id);
    persist();
    render();
    return toast('Approval stage updated. No money moved.');
  }
  if (action === 'postVoucher') {
    postVoucher(state, actor, id);
    persist();
    render();
    return toast('Authorised disbursement recorded in the ledger.');
  }
  if (action === 'newPayroll') {
    mustFinance();
    return payrollDialog();
  }
  if (action === 'newInvoice') {
    mustFinance();
    if (isHR()) throw Error('HR manages staff finance only.');
    return invoiceDialog();
  }
  if (action === 'settleInvoice') {
    settleInvoice(state, actor, id);
    persist();
    render();
    return toast('Invoice receipt recorded without duplicate revenue.');
  }
  if (action === 'newBudget') {
    mustFinance();
    return budgetDialog();
  }
  if (action === 'menuLimits') {
    const target = who(state, id);
    if (!isLeadership() || !target) throw Error('Leadership required.');
    return dialog(
      'Menu access · ' + target.name,
      '<p>Select the menus this staff member may open. Record scope and approval permissions still apply.</p><div class="checkgroup">' +
        NAV.filter(([k]) => !['dashboard', 'profile', 'tasks'].includes(k))
          .map(
            ([k, t]) =>
              `<label><input type="checkbox" name="allowedMenus" value="${k}" ${pages(state, target.id).includes(k) ? 'checked' : ''}>${t}</label>`,
          )
          .join('') +
        '</div>',
      'menuLimits',
      id,
    );
  }
  if (action === 'newStaff') return staffDialog();
  if (action === 'staffProfile') return staffDialog(id);
  if (['freeze','session','control-freeze','control-session'].includes(action)) {
    const u=who(state,id);
    if(!u||!mayControl(u)||u.accessRole==='Owner')throw Error('This account is outside your authority.');
    return ops.manageAccount(u,u.monitorAccess||u.frozen||u.loggedOut?'restore':action.includes('freeze')?'freeze':'end');
  }
  if (action === 'newQuery' || action === 'newAppraisal') {
    if (!['Owner', 'Operations', 'Management'].includes(me().accessRole))
      throw Error('Staff management role required.');
    return queryDialog(action === 'newQuery' ? 'query' : 'appraisal');
  }
  if (action === 'announcement') return announcementDialog();
  if (action === 'ackNotice') {
    const n = state.notices.find((n) => n.id === id);
    if (n?.recipientIds.includes(actor) && !n.acknowledgedBy.includes(actor)) n.acknowledgedBy.push(actor);
    audit(state, actor, 'Acknowledged mandatory message', id);
    persist();
    return render();
  }
  if (action === 'readMessages') {
    state.messages.filter((m) => m.staffId === actor).forEach((m) => (m.readAt = new Date().toISOString()));
    persist();
    alerts();
    return toast('Messages marked read.');
  }
  if (action === 'reportExport') {
    if(reportCfg.type==='mail'&&reportCfg.mailStatus!=='ready')throw Error('Wait for email activity to load before exporting.');
    const r = buildReport(state, actor, reportCfg);
    if (id === 'pdf-summary') return exportChartPDF(r);
    if (id === 'pdf') return exportReport('pdf', r.title, r.headers, r.rows);
    return exportReport(id, r.title, r.headers, r.rows);
  }
  if(action==='financeDashboardReset'){financeDashboardFilters={period:'all',anchor:financeMonth,currency:'',intake:'',intakeYear:'',staffId:'',agentId:''};return render();}
  if(action==='financeDashboardExport'){
    if(!pages(state,actor).includes('payments')||isHR())throw Error('This finance report is not available to your role.');
    const r=financeDashboardExport(state,actor,financeDashboardFilters,id);return exportReport('csv',r.title,r.headers,r.rows);
  }
  if (action === 'financeExport') {
    return exportReport(
      id,
      isHR() ? 'Staff costs' : 'Financial report',
      ['Period', 'Metric', 'Currency', 'Amount'],
      financeRows(),
    );
  }
  if (action === 'sharedReview') {
    await flush();
    if (syncFailed) throw Error('Pending changes could not sync. Retry after reconnecting.');
    const response = await requestJSON('/api/gryn/compliance-case?appId=' + encodeURIComponent(id), undefined, {attempts:2});
    const context=response.context, a=context.applications.find(x=>x.id===response.appId), l=context.leads.find(x=>x.id===a?.leadId), v=context.visas.find(x=>x.id===response.visaId);
    if (!a || !l) throw Error('Case unavailable.');
    const docs=[...new Map([...(l.caseDocuments||[]),...(a.documents||[]),...(v?.documents||[])].filter(d=>!d.internal).map(d=>[d.id,d])).values()];
    dialog('Compliance decision · '+l.name, '<p>Shared review only · the assigned officer retains responsibility for the case.</p>'+docs.map(d=>'<details data-shared-preview><summary>'+esc(v?.documents?.some(x=>x.id===d.id)?visaDocumentLabel(d.category,a.country||l.country,v.type):d.category||'Document')+' · '+esc(d.name)+'</summary><div data-preview-body></div>'+button('Download original','doc',d.id)+'</details>').join('')+workflowPanel(context,actor,a,v,true));
    const panel=$('#dialog').querySelector('[data-workflow-review]');
    if(panel) panel.dataset.reviewSnapshot=response.reviewSnapshot;
    $('#dialog').querySelectorAll('[data-shared-preview]').forEach((box,i)=>{
      box.ontoggle=async()=>{
        const host=box.querySelector('[data-preview-body]');
        if(!box.open||host.childNodes.length)return;
        host.textContent='Loading preview…';
        try{
          const blob=await fileStore('get',docs[i].id);
          if(!box.isConnected)return;
          const type=blob.type.split(';')[0];
          if(['image/jpeg','image/png','application/pdf'].includes(type)){
            const url=URL.createObjectURL(blob),el=document.createElement(type==='application/pdf'?'iframe':'img');
            el.src=url;el.title=docs[i].name||'Document';el.style.cssText='width:100%;min-height:240px;object-fit:contain';
            if(type==='application/pdf')el.setAttribute('sandbox','');
            host.replaceChildren(el);el.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});
          }else host.textContent='Preview unavailable for this file type. Download the original to review.';
        }catch(err){host.textContent=err.message;}
      };
    });
    return;
  }
  if (action === 'reviewCase') {
    const a = appBy(id);
    if (!a || !visibleLead(state, actor, leadOf(a))) throw Error('Case unavailable');
    return dialog(
      'Compliance decision · ' + leadOf(a).name,
      button('Preview student documents', 'previewCaseDoc', id) + workflowPanel(state, actor, a),
    );
  }
  if (action === 'previewCaseDoc') {
    const a = appBy(id);
    if (!a || !visibleLead(state, actor, leadOf(a))) throw Error('Case unavailable');
    const docs = [
      ...new Map([...(leadOf(a).caseDocuments || []), ...(a.documents || [])].map((d) => [d.id, d])).values(),
    ];
    dialog(
      'Document review · ' + leadOf(a).name,
      docs
        .map(
          (d) =>
            `<details data-case-preview><summary>${esc(d.category || 'Document')} · ${esc(d.name)}</summary><div data-preview-body></div>${button('Download original', 'doc', d.id)}</details>`,
        )
        .join('') + button('Open compliance decision', 'reviewCase', id),
    );
    document.querySelectorAll('[data-case-preview]').forEach((box, i) => {
      box.ontoggle = async () => {
        const host = box.querySelector('[data-preview-body]');
        if (!box.open || host.childNodes.length) return;
        host.textContent = 'Loading preview…';
        try {
          const d = docs[i],
            blob = await fileStore('get', d.id);
          if (!box.isConnected) return;
          const type = blob.type.split(';')[0];
          if (['image/jpeg', 'image/png', 'application/pdf'].includes(type)) {
            const el = document.createElement(type === 'application/pdf' ? 'iframe' : 'img');
            const url = URL.createObjectURL(blob);
            el.src = url;
            el.title = d.name;
            el.style.cssText = 'width:100%;height:min(60vh,600px);object-fit:contain';
            host.replaceChildren(el);
            const observer = new MutationObserver(() => {
              if (!el.isConnected) {
                URL.revokeObjectURL(url);
                observer.disconnect();
              }
            });
            observer.observe(document.body, { subtree: true, childList: true });
          } else host.textContent = 'Download the original to review this format.';
        } catch (e) {
          host.textContent = e.message;
        }
      };
      if (i === 0) box.open = true;
    });
    return;
  }
  if (action === 'doc') {
    const allowed = [
      ...state.applications,
      ...state.visas,
      ...state.payments,
      ...state.vouchers,
      ...state.leads.map((l) => ({ documents: l.caseDocuments || [] })),
    ]
      .flatMap((x) => x.documents || [])
      .find((d) => d.id === id);
    if (!allowed) throw Error('Document not accessible.');
    const blob = await fileStore('get', id);
    if (!blob) throw Error('File no longer available in this browser.');
    return downloadBlob(blob, allowed.name);
  }
  if (action === 'voucherExport') {
    const v = state.vouchers.find((v) => v.id === id);
    if (!v || (isHR() && v.category !== 'Staff')) throw Error('Voucher not accessible.');
    return exportReport(
      'pdf',
      'Payment voucher',
      ['Field', 'Value'],
      Object.entries({
        Reference: v.id,
        Payee: v.payee || staffName(v.staffId),
        Description: v.description,
        Currency: v.currency,
        Amount: (v.amountMinor / 100).toFixed(2),
        Date: v.date,
        Status: v.status,
        HR: staffName(v.hrApprovedBy),
        Owner: staffName(v.ownerApprovedBy),
      }),
    );
  }
  if (action === 'payslipExport') {
    const p = state.payslips.find((p) => p.id === id);
    return exportReport(
      'pdf',
      'Staff payslip',
      ['Field', 'Value'],
      Object.entries({
        Staff: staffName(p.staffId),
        Month: p.month,
        Currency: p.currency,
        Gross: (p.gross / 100).toFixed(2),
        Deductions: (p.deductions / 100).toFixed(2),
        Net: (p.net / 100).toFixed(2),
        Status: state.vouchers.find((v) => v.id === p.voucherId)?.status,
      }),
    );
  }
  if (action === 'invoiceExport') {
    if (isHR()) throw Error('HR cannot access service invoices.');
    const i = state.invoices.find((i) => i.id === id);
    return exportReport(
      'pdf',
      'Service invoice',
      ['Field', 'Value'],
      Object.entries({
        Number: i.id,
        Customer: i.customer,
        Description: i.description,
        Amount: (i.amountMinor / 100).toFixed(2),
        Currency: i.currency,
        Date: i.date,
        Status: i.status,
        Staff: staffName(i.staffId),
      }),
    );
  }
  if (action === 'workToggle') throw Error('Time is controlled by sign-in and sign-out.');
  if (false) {
    const w = workRecord();
    if (w.runningSince) {
      w.elapsed += Date.now() - w.runningSince;
      w.runningSince = null;
    } else w.runningSince = Date.now();
    persist();
    return render();
  }
  if (action === 'backup') {
    if (!isLeadership()) throw Error('Only leadership can export the full backup.');
    return downloadBlob(
      new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
      'gryn-crm-backup.json',
    );
  }
  if (action === 'attention') {
    const labels = {pending:'Pending cases requiring attention',leads:'Unattended leads', cases:'Cases requiring attention', followups:'Overdue follow-ups', unseen:'Unattended issues', issues:'Unresolved issues'};
    if (!Object.hasOwn(labels, id)) return;
    const queue = liveAttention(state, actor, metrics(state, actor));
    if (id==='followups'||id==='pending') return dialog(labels[id],attentionList(queue,id,staffName));
    if (queue[id].length === 1 && id!=='cases') {
      const action = id === 'cases' ? 'attendCase' : id === 'leads' ? 'reviewLead' : 'reviewIssue';
      return act(action, queue[id][0].id);
    }
    return dialog(labels[id], attentionList(queue, id, staffName));
  }
  if(action==='openAttentionCase'){
    const queue=liveAttention(state,actor,metrics(state,actor));
    if(queue.cases.some(a=>a.id===id))return act('attendCase',id);
    return openAttentionRecord(id);
  }
  if(action==='attentionFollowup'){
    const a=appBy(id),l=leadOf(a),queue=liveAttention(state,actor,metrics(state,actor)),due=queue.deadline.get(id);
    if(!due)throw Error('This follow-up is no longer overdue. Refresh the attention list.');
    requireEdit(state,actor,queue.stage.get(id)?'visa':'applications',l);
    const note=prompt(due.followupId?'Enter the outcome of the overdue follow-up:':'Record the follow-up update and next action:');
    if(!note?.trim())return;
    await flush();if(syncFailed)throw Error('Save pending changes before recording follow-up.');
    const result=await requestJSON('/api/gryn/action',{action:due.followupId?'caseFollowupDone':'caseFollowup',appId:id,leadId:l.id,followupId:due.followupId,note:note.trim(),shared:false});
    state=result.state;baseline=structuredClone(state);revision=result.version;render();toast('Follow-up saved.');
    return act('attention','pending');
  }
  if (['reviewIssue', 'attendCase', 'reviewLead'].includes(action)) {
    const queue = liveAttention(state, actor, metrics(state, actor));
    const kind = {reviewIssue:'issues', reviewLead:'leads', attendCase:'cases'}[action];
    const changed = reviewItem(state, actor, queue, kind, id, record => {
      if (kind === 'leads') return leadDialog(id);
      if (kind === 'cases') return openAttentionRecord(id);
      dialog(record.title, `<p>${esc(record.notes)}</p><p>${esc(staffName(record.staffId))}</p>
        ${button('Resolve issue', 'resolveIssue', id)}`);
    });
    if (changed) {
      alerts();
      await flush();
      if (syncFailed) toast('Review pending. Check the save status before leaving.');
    }
    return;
  }
  if (action === 'resolveIssue') {
    const issue = state.issues.find((i) => i.id === id);
    if (!issue || (!isLeadership() && issue.staffId !== actor && who(state, issue.staffId)?.managerId !== actor))
      throw Error('Issue not assigned to this role.');
    if (issue.resolvedAt) return;
    issue.resolvedAt = new Date().toISOString();
    if ($('#dialog').open) $('#dialog').close();
    audit(state, actor, 'Resolved issue', id);
    persist();
    render();
    return;
  }
  if (action === 'newIssue') {
    return dialog(
      'Log unresolved case',
      `<div class="formgrid">${field('Issue title', 'title', '', 'text', true)}${area('Details', 'notes')}</div>`,
      'issue',
    );
  }
}
async function submit(form, submitter) {
  assertRecordAvailable(form.dataset.id);
  if(form.dataset.form==='inviteDirectStudent'){
    await flush();if(syncFailed)throw Error('Wait for pending changes to sync.');
    const data=Object.fromEntries(new FormData(form));
    await requestJSON('/api/gryn/student-invite',{leadId:form.dataset.id,confirmEmail:data.confirmEmail,identityConfirmed:data.identityConfirmed==='on'});
    $('#dialog').close();
    setTimeout(async()=>{try{await pullState(true);}catch{}toast('Invitation queued. Student account pending approval.');},0);
    return;
  }
  if (form.dataset.form === 'submissionLink') {
    await flush();
    if (syncFailed) throw Error('Resolve pending changes first.');
    const result = await requestJSON('/api/gryn/action', {
      ...Object.fromEntries(new FormData(form)),
      id: form.dataset.id,
      action: 'submissionDirectorySave',
    });
    state = result.state;
    baseline = structuredClone(state);
    revision = result.version;
    $('#dialog').close();
    render();
    return act('routeDirectory');
  }
  if (form.dataset.form === 'createExternalAccount') {
    await flush();
    if (syncFailed) throw Error('Wait for pending changes to sync.');
    const data = Object.fromEntries(new FormData(form));
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const password = 'Gii#' + Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
    if(data.accountType==='student'&&me().accessRole==='Marketing Team')delete data.admissionId;
    const saved = await requestJSON('/api/gryn/register', { ...data, password });
    $('#dialog').close();
    // The submit listener clears the dirty form before the forced refresh runs.
    setTimeout(async () => {
      try {
        await pullState(true);
      } catch {
        // Registration has already committed. Never retry the creation here.
      }
      const visible = state.referrals?.some(r => r.id === saved.accountId);
      toast(visible
        ? 'Account saved. Open Referrals to activate it if assigned to you; otherwise contact Operations.'
        : 'Account saved. Refresh the list or ask Operations to check the assignment.');
    }, 0);
    return;
  }
  if (['assignDailyTask', 'followDailyTask', 'manageDailyTask'].includes(form.dataset.form))
    return saveDailyTask({
      ...Object.fromEntries(new FormData(form)),
      action: form.dataset.form,
      id: form.dataset.id,
    });
  const savingCase = ['app','visa'].includes(form.dataset.form);
  if (savingCase) {
    await flush();
    if(syncFailed&&retryableSave&&navigator.onLine!==false){await new Promise(resolve=>setTimeout(resolve,850));await flush();}
    if (syncFailed) throw Error(retryableSave?'The CRM is reconnecting and will save the submitted changes automatically. Please wait for confirmation.':'A previous save could not be accepted. Review the specific error above.');
  }
  uploadFailures = [];
  uploadSaved = 0;
  const kind = form.dataset.form,id = form.dataset.id,raw=Object.fromEntries(new FormData(form));
  const d=savingCase&&form.grynInitial?rebaseCaseForm(form.grynInitial.input,form.grynInitial.record,caseFormValues(state,kind,id),raw):raw,
    before=structuredClone(state);
  if (kind === 'visa' && route !== 'visa') throw Error('Submit visas from the Visa menu only.');
  if (submitter?.hasAttribute('data-submit-case')) {
    if (kind === 'app' && appBy(id)?.visaId) throw Error('Use the linked Visa form to update this case.');
    d.status = caseStatus(kind,kind==='visa'?state.visas.find(v=>v.id===id)?.status:appBy(id)?.status,d.status,true);
  }
  if (blocked()) throw Error('Work access is restricted.');
  let keepDialog = false, submissionBlocked = '';
  if(savingCase) preparingCase = true;
  try {
    if (kind === 'chooseStudent') {
      extraApplicationDialog(d.leadId);
      return;
    }
    if (kind === 'multiApplication') {
      await flush();
      if (syncFailed) throw Error('Resolve unsaved changes first.');
      const r = await fetch('/api/gryn/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...d, action: 'addStudentApplication', leadId: id }),
        }),
        result = await r.json();
      if (!r.ok) throw Error(result.error);
      const newApp = result.state.applications.find(
        (a) => a.leadId === id && !state.applications.some((old) => old.id === a.id),
      );
      state = result.state;
      baseline = structuredClone(state);
      revision = result.version;
      $('#dialog').close();
      go('applications');
      appDialog(newApp.id);
      return;
    }
    if (kind === 'directVisa' || kind === 'directApplication') {
      await flush();
      if (syncFailed) throw Error('Resolve unsaved changes first.');
      const files = [];
      await storeDocs(Array.from(form.elements.files?.files || []), files);
      if (uploadFailures.length) throw Error(uploadFailures.map((f) => f.name + ': ' + f.error).join(' · '));
      const result = await requestJSON('/api/gryn/action', {
        ...d,
        files,
        action: 'createCase',
        caseType: kind === 'directVisa' ? 'visa' : 'application',
      });
      stagedFiles = [];
      await formNav.saved(form);
      state = result.state;
      baseline = structuredClone(state);
      revision = result.version;
      const lead = state.leads.find((l) => !before.leads.some((old) => old.id === l.id));
      if (!lead) throw Error('Case created. Refresh the register to open it.');
      $('#dialog').close();
      go(kind === 'directVisa' ? 'visa' : 'applications');
      return kind === 'directVisa' ? visaDialog(appBy(lead.applicationId).visaId) : appDialog(lead.applicationId);
    }
    if (kind === 'daily') {
      const tasks = d.tasks
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
      if (!tasks.length) throw Error('Enter at least one task.');
      tasks.forEach((text) =>
        state.tasks.push({ id: makeId(), staffId: actor, day: taskDay(), text, done: false }),
      );
      audit(state, actor, 'Entered daily work plan');
      lastTaskReminder = Date.now();
    } else if (kind === 'addTask') {
      if (!d.text.trim()) throw Error('Enter a task');
      state.tasks.push({ id: makeId(), staffId: actor, day: taskDay(), text: d.text.trim(), done: false });
    } else if (kind === 'credibility') {
      const a = appBy(id);
      requireEdit(state, actor, 'applications', leadOf(a));
      a.credibilityChecks = {
        deposit: !!d.deposit,
        interview: !!d.interview,
        bank: !!d.bank,
        refusal: !!d.refusal,
        summary: (d.summary || '').slice(0, 4000),
        by: actor,
        at: new Date().toISOString(),
      };
      audit(state, actor, 'Updated credibility interview summary', id);
    } else if (kind === 'lead') {
      let l;
      if (id) l = updateLead(state, actor, id, d);
      else {
        l = createLead(state, actor, d);
        l.relationshipId = d.relationshipId || l.relationshipId;
      }
      for (const key of ['dateOfBirth', 'passportNumber', 'refusalHistory', 'dependentStatus', 'program'])
        if (d[key] !== undefined) l[key] = d[key];
      l.caseDocuments ??= [];
      if (form.elements.files?.files.length) await storeDocs([...form.elements.files.files], l.caseDocuments);
      if (d.staffNotes !== undefined) l.staffNotes = d.staffNotes;
      if (!id && !isLeadership() && d.notes) l.notes = d.notes;
    } else if (kind === 'app') {
      const a = appBy(id),
        l = leadOf(a);
      requireEdit(state, actor, 'applications', l);
      a.refusalHistory = d.refusalHistory || '';
      a.refusalDetails = d.refusalDetails || '';
      a.refusalDeclaration = !!d.refusalDeclaration;
      const files = [...form.querySelector('input[type="file"]').files];
      const removed = a.documents.filter((doc) => d['remove-' + doc.id]);
      a.documents = a.documents.filter((doc) => !d['remove-' + doc.id]);
      if (removed.length) audit(state, actor, 'Removed ' + removed.length + ' application document(s)', id);
      const previousCount = a.documents.length;
      await storeDocs(files, a.documents);
      a.documents
        .slice(previousCount)
        .forEach((doc, i) => (doc.category = form.querySelector(`[name="upload-${i}"]`)?.value || 'Other'));
      for (const doc of a.documents.slice(0, previousCount))
        doc.category = d['existing-' + doc.id] || doc.category;
      a.program = d.program || '';
      a.topUpQualification = d.topUpQualification || '';
      a.incompleteDocumentsNote = d.incompleteDocumentsNote || '';
      a.englishRequired = d.englishRequired || 'Not confirmed';
      a.manualRank = d.manualRank || '';
      a.manualNotes = d.manualNotes || '';
      if (!canEdit(state,actor,'applications',state.leads.find(l=>l.id===a.leadId))) d.status = a.status;
      for (const key of [
        'school',
        'course',
        'country',
        'intake',
        'intakeYear',
        'passportNumber',
        'dependentStatus',
        'applicationNotes',
      ])
        a[key] = d[key] || '';
      const original=before.applications.find(row=>row.id===id);
      for(const key of ['refusalDetails','incompleteDocumentsNote','topUpQualification','program','refusalHistory','school','course','country']){
        if(a[key]==='' && original[key]===undefined)delete a[key];
      }
      if (!a.visaId && d.status === 'Application submitted' && original.status!==d.status) {
        // All reviewed fields and uploaded documents must be saved before a reviewer
        // can approve them. Never change status or record an external submission on a blocked attempt.
        try{
          assertSubmissionRelease(state,a);
          if(!a.refusalDeclaration || !['Yes','No'].includes(a.refusalHistory))throw Error('Record visa refusal history and tick the declaration before submitting.');
          validateSubmission(a);
          if(workflowActive(state)&&l.admissionId!==actor)throw Error('Only the assigned Admission Officer may submit.');
          if(matchingSubmission(state.applications,a,d)&&!window.confirm('Another active submission already exists for this student, course, school and intake. Confirm a separate application is intended.'))throw Error('Submission paused. Review the existing application.');
          if(!d.submissionRoute)throw Error('Choose the school or partner you submitted through.');
          const external=form.openedSubmissionRoute!==d.submissionRoute;
          if(external&&!window.confirm('Confirm that the school or partner has already received this application outside the CRM.'))throw Error('Submission confirmation cancelled.');
          a.submissionPlatform={...selectedRoute(state,d.school||l.school,d.submissionRoute),method:external?'external':'portal'};
        }catch(error){
          submissionBlocked=error.message;
          d.status=original.status;
        }
      }
      if (!a.visaId && d.status!==original.status) appStatus(state, actor, id, d.status);
      a.lastWorkedAt = new Date().toISOString();
      l.attendedAt = a.lastWorkedAt;
      audit(state, actor, 'Saved Application details', id);
    } else if (kind === 'visa') {
      const v = state.visas.find((v) => v.id === id);
      requireEdit(state, actor, 'visa', leadBy(v.leadId));
      if (d.status === 'Visa Submitted' && v.status !== d.status) assertVisaSubmission(state, actor, v);
      await storeDocs([...form.querySelector('input[type="file"]').files], v.documents);
      for (const [i, doc] of v.documents.entries())
        doc.category =
          d['existing-' + doc.id] ||
          form.querySelector(
            `[name="upload-${i - (v.documents.length - form.querySelector('input[type=file]').files.length)}"]`,
          )?.value ||
          doc.category;
      visaStatus(state, actor, id, d.status);
      for (const key of ['type', 'passport', 'travelDate', 'appointmentDate', 'reference', 'notes'])
        v[key] = d[key] || '';
      if (d.assigneeId) {
        if (!['Owner', 'Operations', 'Relationship Management'].includes(me().accessRole))
          throw Error('Only leadership or Relationship Management assigns Visa tasks.');
        if (
          me().accessRole === 'Relationship Management' &&
          d.assigneeId !== actor &&
          who(state, d.assigneeId)?.managerId !== actor
        )
          throw Error('Assign to a member of your team.');
        v.assigneeId = d.assigneeId;
      }
    } else if (kind === 'handoff') {
      const l = leadBy(id);
      requireEdit(state, actor, 'leads', l);
      if (who(state, d.managerId)?.accessRole !== 'Relationship Management')
        throw Error('Select a Relationship Manager.');
      l.relationshipId = d.managerId;
      l.staffId = d.managerId;
      audit(state, actor, 'Handed lead to Relationship Manager', id);
    } else if (kind === 'newPayment') {
      if(form.dataset.pendingPaymentId){
        await flush();const created=baseline.payments.find(p=>p.id===form.dataset.pendingPaymentId);
        if(syncFailed||!created){form.dataset.conflictHeld='true';return formError(Error('The earlier payment entry is still awaiting confirmation. Do not create a duplicate.'));}
        await formNav.saved(form);go('payments',paymentSection(created));paymentDialog(created.id);return;
      }
      const a=appBy(d.appId);
      if(!a)throw Error('Search and select the correct student application.');
      assertRecordAvailable(a.id);
      const l=leadOf(a);
      requireEdit(state, actor, 'payments', l);
      if (d.origin === 'visa' && !a.visaId) throw Error('This Application has not reached Visa yet.');
      const p = {
        id: makeId(),
        appId: a.id,
        origin: d.origin,
        amount: 0,
        currency: 'NGN',
        type: 'Service charges',
        staffId: l.staffId,
        status: 'Awaiting details',
        createdAt: new Date().toISOString(),
      };
      state.payments.unshift(p);form.dataset.pendingPaymentId=p.id;
      persist();
      await flush();
      if(syncFailed||!baseline.payments.some(saved=>saved.id===p.id)){form.dataset.conflictHeld='true';return formError(Error('The new payment entry has not been confirmed. Review the save status before entering receipt details.'));}
      await formNav.saved(form);go('payments','pending');paymentDialog(p.id);
      return;
    } else if (kind === 'payment') {
      const payment = savePayment(state, actor, id, d);
      payment.documents ??= [];
      const priorCount = payment.documents.length;
      await storeDocs([...form.querySelector('input[type="file"]').files], payment.documents);
      for (const [i, doc] of payment.documents.entries())
        doc.category =
          d['existing-' + doc.id] ||
          (i >= priorCount
            ? form.querySelector(`[name="upload-${i - priorCount}"]`)?.value || 'Payment receipt'
            : doc.category);
    } else if (kind === 'voucher') {
      if (isHR()) d.category = 'Staff';
      const v = createVoucher(state, actor, d);
      v.documents = [];
      await storeDocs([...form.elements.files.files], v.documents);
    } else if (kind === 'payroll') {
      mustFinance();
      const gross = minor(d.gross),
        deductions = minor(d.deductions);
      if (!gross || deductions >= gross) throw Error('Gross pay must exceed deductions.');
      const staff = who(state, d.staffId);
      if (!staff) throw Error('Choose staff.');
      const net = gross - deductions,
        v = createVoucher(state, actor, {
          description: 'Payroll ' + d.month,
          payee: staff.name,
          category: 'Staff',
          staffId: staff.id,
          amount: (net / 100).toFixed(2),
          currency: d.currency,
          date: d.date,
        });
      state.payslips.unshift({
        id: makeId(),
        staffId: staff.id,
        month: d.month,
        gross,
        deductions,
        net,
        currency: d.currency,
        notes: d.notes,
        voucherId: v.id,
      });
      audit(state, actor, 'Created staff payslip', v.id);
    } else if (kind === 'invoice') {
      mustFinance();
      if (isHR()) throw Error('HR has staff-finance access only.');
      createInvoice(state, actor, d);
    } else if (kind === 'budget') {
      mustFinance();
      state.budgets.push({
        id: makeId(),
        ...d,
        category: isHR() ? 'Staff' : d.category,
        amountMinor: minor(d.amount),
      });
      audit(state, actor, 'Created monthly budget');
    } else if (kind === 'menuLimits') {
      const allowed = new FormData(form).getAll('allowedMenus');
      setMenuRestrictions(
        state,
        actor,
        id,
        NAV.map(([k]) => k).filter((k) => !allowed.includes(k)),
      );
      who(state, id).grantedMenus = allowed;
    } else if (kind === 'role') {
      setRole(state, actor, id, d.role);
    } else if (kind === 'staff') {
      if (!['Owner', 'Operations', 'Management'].includes(me().accessRole))
        throw Error('Staff management access required.');
      let u = who(state, id);
      if (u && !mayControl(u) && u.id !== actor && me().accessRole !== 'Owner')
        throw Error('Cannot edit this staff profile.');
      if (!d.name.trim()) throw Error('Name is required.');
      if (!u) {
        u = { id: makeId(), accessRole: 'Admission Team', sessionVersion: 0 };
        state.staff.push(u);
      }
      for (const key of ['name', 'email', 'role', 'managerId', 'duties']) u[key] = d[key] || '';
      u.leadTarget = Number(d.leadTarget || 0);
      u.appTarget = Number(d.appTarget || 0);
      audit(state, actor, 'Updated staff profile', u.id);
    } else if (kind === 'query' || kind === 'appraisal') {
      const target = who(state, d.staffId);
      if (!target || !mayControl(target)) throw Error('This role cannot query or appraise that staff profile.');
      state[kind === 'query' ? 'queries' : 'appraisals'].unshift({
        id: makeId(),
        ...d,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      });
      audit(state, actor, kind === 'query' ? 'Issued staff query' : 'Created staff appraisal', d.staffId);
    } else if (kind === 'respondQuery') {
      const query = state.queries.find((q) => q.id === id && q.staffId === actor);
      if (!query) throw Error('Query not assigned to you.');
      query.response = d.response;
      audit(state, actor, 'Responded to staff query', id);
    } else if (kind === 'chat') {
      const target = isLeadership()
        ? d.staffId
        : state.staff.find((u) => u.id === me().managerId && !u.frozen)?.id ||
          state.staff.find((u) => ['Operations', 'Owner'].includes(u.accessRole) && !u.frozen)?.id;
      if (!target) throw Error('No manager is available. Please contact Operations.');
      if (isLeadership()) {
        if (!who(state, target)) throw Error('Select recipient');
        state.messages.push({
          id: makeId(),
          staffId: target,
          from: actor,
          body: d.body,
          createdAt: new Date().toISOString(),
        });
      } else {
        state.chats.push({
          id: makeId(),
          staffId: actor,
          from: actor,
          to: target,
          direction: 'out',
          body: d.body,
          createdAt: new Date().toISOString(),
        });
      }
      audit(state, actor, 'Sent team feedback');
    } else if (kind === 'announcement') {
      if (!isLeadership()) throw Error('Leadership required');
      if (!d.body.trim()) throw Error('Enter the announcement');
      const recipients = state.staff.filter((u) => u.id !== actor).map((u) => u.id);
      state.notices.unshift({
        id: makeId(),
        ...d,
        from: actor,
        recipientIds: recipients,
        acknowledgedBy: [],
        mandatory: true,
        createdAt: new Date().toISOString(),
      });
      audit(state, actor, 'Published team announcement');
    } else if (kind === 'issue') {
      state.issues.push({ id: makeId(), staffId: actor, ...d, createdAt: new Date().toISOString() });
      audit(state, actor, 'Logged unresolved issue');
    }
    if (savingCase) preparingCase = false;
    const submittedEdits=changesBetween(before,state);
    persist();
    stagedFiles = [];
    await flush();
    if(containsHeldLane(submittedEdits,pendingConflict?.edits,state)){form.dataset.conflictHeld='true';return formError(Error('This record needs conflict review. Your changes are held for review; other CRM work can continue.'));}
    if (syncFailed) return toast('Changes are not saved yet. Resolve the sync error shown above.');
    if (kind === 'lead' && !id && route === 'leads') {
      // A successful save should reveal the arrival even after a filtered search.
      q = statusFilter = ownerFilter = '';
      quickList = false;
    }
    if (savingCase) {
      try { verifyCaseStatus(baseline,kind,id,d.status); }
      catch (error) { formError(error); return; }
    }
    if(submissionBlocked){
      // Only clear this draft after the server confirms the preparation was persisted.
      await formNav.saved(form);
      let handoff='';
      const saved=appBy(id),details=reviewedCaseDetails(state,saved);
      if(complianceRequired(state)&&!directApplication(state,saved)&&!approvalCurrent(state,saved)&&saved.status==='In review'&&details.school&&details.program&&details.course&&details.country){
        try{
          const result=await requestJSON('/api/gryn/action',{action:'workflowRequestReview',appId:id});
          state=result.state;baseline=structuredClone(state);revision=result.version;
          handoff=' Latest saved details sent to compliance reviewers.';
        }catch(error){handoff=' Review request could not be sent automatically. Use Request review of saved details. '+error.message;}
      }
      $('#dialog').close();
      render();
      appDialog(id);
      formError(Error('Application details saved. Submission not recorded. '+submissionBlocked+handoff));
      toast('Application details saved. Complete the indicated requirement before submission.');
      showUploadResults(uploadFailures,uploadSaved);
      return;
    }
    if(kind==='payment'&&route==='payments'){
      const saved=baseline.payments.find(p=>p.id===id);
      if(!isConfirmedReceipt(saved))return formError(Error('The receipt has not been confirmed by the server. Review its save status.'));
      sub='register';paymentSearch='';paymentPurpose='';
    }
    $('#dialog').close();
    render();
    toast(kind==='payment'?'Receipt saved.':'Changes saved.');
    showUploadResults(uploadFailures, uploadSaved);
  } catch (err) {
    for (const fileId of stagedFiles)
      try {
        await fileStore('delete', fileId);
      } catch {}
    stagedFiles = [];
    state = before;
    throw err;
  } finally {
    if(savingCase) preparingCase = false;
  }
}
// Delegation keeps every interaction attached after rendering.
document.addEventListener('click', async (e) => {
  const stageButton = e.target.closest('[data-stage-register]');
  if (stageButton) {
    go('applications');
    statusFilter = stageButton.dataset.stageRegister;
    render();
    return;
  }
  const b = e.target.closest('[data-act],[data-route],[data-sub]');
  if (!b) return;
  try {
    if (b.dataset.route) return go(b.dataset.route);
    if (b.dataset.sub) {
      sub = b.dataset.sub;
      return render();
    }
    await act(b.dataset.act, b.dataset.id, b.dataset.taskOperation);
  } catch (err) {
    formError(err);
  }
});
document.addEventListener('submit', async (e) => {
  const form = e.target;
  if (!form.dataset.form) return;
  e.preventDefault();
  if (form.dataset.submitting === 'true') return;
  if (navigator.onLine === false) {
    formError(Error('Offline. Keep this tab open and submit when reconnected.'));
    return;
  }
  delete form.dataset.conflictHeld;
  form.dataset.submitting = 'true';
  const submitButtons = [
    ...form.querySelectorAll('button[type="submit"]:not(:disabled),button:not([type]):not(:disabled)'),
  ];
  submitButtons.forEach((b) => (b.disabled = true));
  try {
    await submit(form, e.submitter);
    if (!syncFailed && form.dataset.conflictHeld!=='true' && !heldRecord(form.dataset.id,pendingConflict?.edits,state) && !(form.closest('dialog')?.open && ['app','visa'].includes(form.dataset.form))) await formNav.saved(form);
  } catch (err) {
    formError(err);
  } finally {
    delete form.dataset.submitting;
    submitButtons.forEach((b) => (b.disabled = false));
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    q = e.target.value;
    refreshResults();
  }
  if(e.target.id==='payment-register-search'){paymentSearch=e.target.value;refreshPaymentRegister();}
});
function refreshResults() {
  if (!$('#results')) return;
  if (route === 'leads')
    $('#results').innerHTML = leadTable(
      filterLeads(scoped(state, actor)).filter((l) => !statusFilter || leadStatus(state, l) === statusFilter),
    );
  if (route === 'applications')
    $('#results').innerHTML = appTable(
      state.applications.filter(
        (a) =>
          isApplication(a) &&
          visibleApplication(state, actor, leadOf(a),a) &&
          filterLeads([
            {
              ...leadOf(a),
              school: a.school || leadOf(a).school,
              course: a.course || leadOf(a).course,
              country: a.country || leadOf(a).country,
              applicationSearchTerms:applicationSearchTerms(a),
            },
          ]).length &&
          (!statusFilter || a.status === statusFilter),
      ),
    );
  if (route === 'visa')
    $('#results').innerHTML = visaTable(
      state.visas.filter(
        (v) =>
          visibleLead(state, actor, leadBy(v.leadId)) &&
          filterLeads([leadBy(v.leadId)]).length &&
          (!statusFilter || v.status === statusFilter) &&
          (['Owner', 'Operations', 'Relationship Management'].includes(me().accessRole) || v.assigneeId === actor),
      ),
    );
}
document.addEventListener('change', (e) => {
  try {
    if (e.target.id === 'actor') {
      const next = e.target.value;
      e.target.disabled = true;
      flush()
        .then(async () => {
          if (syncFailed) throw Error('Save pending changes before switching platforms.');
          const response = await fetch('/api/gryn/switch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ actor: next }),
          });
          if (!response.ok) throw Error((await response.json()).error);
          location.reload();
        })
        .catch((err) => toast(err.message));
      return;
    }
    if (e.target.id === 'statusFilter') {
      statusFilter = e.target.value;
      return refreshResults();
    }
    if (e.target.id === 'ownerFilter') {
      ownerFilter = e.target.value;
      return refreshResults();
    }
    if (e.target.dataset.report) {
      if (e.target.dataset.report === 'type') Object.assign(reportCfg, { school: '', country: '', agent: '', source: '', status: '', staffId: '' });
      reportCfg[e.target.dataset.report] = e.target.value;
      if(['from','to','year','type'].includes(e.target.dataset.report)){reportCfg.mailStatus='loading';reportMailKey='';}
      return render();
    }
    if(e.target.dataset.financeFilter){
      const k=e.target.dataset.financeFilter;if(Object.hasOwn(financeDashboardFilters,k)){financeDashboardFilters[k]=e.target.value;return render();}
    }
    if (e.target.id === 'paymentChartCurrency') {
      financeCurrency = e.target.value;
      return render();
    }
    if (e.target.id === 'paymentChartMonth' && e.target.value) {
      financeMonth = e.target.value;
      return render();
    }
    if (e.target.id === 'visualPeriod') {
      dashboardPeriod = e.target.value;
      return render();
    }
    if (e.target.id === 'visualDate' && e.target.value) {
      dashboardDate = e.target.value;
      return render();
    }
    if (e.target.id === 'financeCurrency') {
      financeCurrency = e.target.value;
      return render();
    }
    if (e.target.id === 'financeMonth') {
      financeMonth = e.target.value;
      return render();
    }
    if (e.target.dataset.task) {
      const t = state.tasks.find((t) => t.id === e.target.dataset.task && t.staffId === actor);
      if (t) {
        t.done = e.target.checked;
        audit(state, actor, t.done ? 'Completed daily task' : 'Reopened daily task', t.id);
        persist();
        render();
      }
    }
  } catch (err) {
    toast(err.message);
  }
});
$('#menu').onclick = () => $('#sidebar').classList.toggle('open');
$('#closedialog').onclick = () => formNav.discardClose();
$('#pausealerts').onclick = () => {
  const b = $('#alertbar');
  b.classList.toggle('paused');
  $('#pausealerts').textContent = b.classList.contains('paused') ? '▶' : 'Ⅱ';
};
window.addEventListener('hashchange', () => {
  const next = location.hash.slice(1);
  if (next !== route) go(next);
});
const personal = installPersonalWorkspace({
  state: () => state,
  actor: () => actor,
  go,
  dialog,
  render,
  toast,
  flush,
  failed: () => syncFailed,
  apply: (d) => {
    state = d.state;
    baseline = structuredClone(state);
    revision = d.version;
    render();
  },
});
const formNav = installFormNavigation({ actor: () => actor, route: () => route, go });
let updates;
const addon = createEnhancements({
  state: () => state,
  actor: () => actor,
  flush,
  failed: () => syncFailed,
  apply: (data) => {
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    fromStorage = true;
    render();
    fromStorage = false;
  },
  toast,
  go,
  dialog,
  notify: (list) => updates?.notify(list),
});
const ops = createOperations({
  open: act, mayControl, readyCase: a=>a.status==='In review'&&approvalCurrent(state,a),
  menuAllowed:(id,menu)=>pages(state,id).includes(menu),
  complianceCases:id=>pages(state,id).includes('compliance')?pendingReviewApps(state,state.applications.filter(a=>{
   const l=leadOf(a);return l&&visibleLead(state,id,l)&&(isApplication(a)||l.caseDocuments?.some(d=>d.id&&!d.internal));
  })):[],
  state: () => (route === 'monitor' ? { ...state, workReport: {...monitorData,...monitorConnections}, presence:monitorConnections.presence??recentPresence } : state),
  actor: () => actor,
  flush,
  failed: () => syncFailed,
  apply: (data) => {
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    fromStorage = true;
    render();
    fromStorage = false;
  },
  toast,
  go,
  dialog,
  render,
  timeFor,
});
function chatView() {
  return (
    smartInbox(state,actor) + '<details class="panel"><summary>Additional chat tools, service channels and meetings</summary>' + serviceDesk(state) + ops.chat() + addon.inbox() + '</details>'
  );
}
updates = installWorkspaceUpdates({
  chatAlert,
  openRecord: (kind, id) => {
    const queue = liveAttention(state, actor, metrics(state, actor));
    if (kind === 'lead' && queue.leads.some(l => l.id === id)) return act('reviewLead', id);
    if (kind === 'app' && queue.cases.some(a => a.id === id)) return act('attendCase', id);
    return act(kind, id);
  },
  state: () => state,
  actor: () => actor,
  flush,
  failed: () => syncFailed,
  apply: (data) => {
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    render();
  },
  toast,
  go,
  dialog,
  open: act,
  thread: (id) => addon.openThread(id),
  quickThread: id=>ops.openQuick(id),
});
design = installWorkspaceDesign({
  state: () => state,
  actor: () => actor,
  route: () => route,
  allowed: () => pages(state, actor),
  nav: () => NAV,
  go,
  open: act,
  render,
});
installStudentTabs();
const ticker = setInterval(() => {
  if ($('#headerTime')) $('#headerTime').textContent = new Date().toLocaleString();
  document
    .querySelectorAll('[data-clock]')
    .forEach((n) => (n.textContent = timeFor(n.dataset.clockActor || actor)));
  if (Date.now() - lastTaskReminder >= 30 * 60000) {
    const unfinished = state.tasks.filter((t) => t.staffId === actor && t.day === taskDay() && !t.done);
    if (unfinished.length) {
      toast(unfinished.length + ' daily tasks are still pending. Open Daily tasks to review.');
      alerts();
    }
    lastTaskReminder = Date.now();
  }
}, 1000);
ticker.unref?.();
const awayButton = document.createElement('button');
awayButton.type='button';
awayButton.className='secondary smallbtn';
awayButton.textContent='Set away';
awayButton.onclick=()=>{
  away=!away;
  awayButton.textContent=away?'Resume work':'Set away';
  if (!away) {lastInteraction=Date.now();lastInteractionMono=performance.now();}
  recordPresence(true);
};
$('#signout')?.before(awayButton);
function resumePresence(){
  if(document.hidden || signingOut || blocked())return;
  recordPresence(true);
  refreshActivity();refreshConnections(true);
}
document.addEventListener('visibilitychange',resumePresence);
window.addEventListener('pageshow',resumePresence);
window.addEventListener('focus',resumePresence);
window.addEventListener('gryn:native-resume',resumePresence);
window.addEventListener('online',resumePresence);
const sessionLocation=installSessionLocation({actor,active:()=>!signingOut&&!leaving&&!blocked(),anchor:$('#signout'),toast});
const heartbeat = setInterval(() => {
  if (!signingOut && !blocked() && !document.hidden) {
    recordPresence(activityAvailable);
    refreshActivity();refreshConnections();
    alerts();
  }
}, 25000);
heartbeat.unref?.();
watchInbox(
  () => !signingOut && !leaving && !blocked() && pages(state, actor).includes('email'),
  () => {
    if (route !== 'email') { go('email'); return route === 'email'; }
    const chooser=document.querySelector('#staffEmailWorkspace select[aria-label="Choose mailbox"]');
    if(chooser?.value){chooser.value='';chooser.dispatchEvent(new Event('change'));return chooser.value==='';}
    const inbox = document.querySelector('#staffEmailWorkspace [data-folder="inbox"]');
    if (!inbox || inbox.disabled) return false;
    inbox.click();
    return true;
  },
);
persist();
render();
resumePresence();
syncController = startSync({
  pull: (force) => {
    refreshActivity();refreshConnections();
    return pullState(force);
  },
  status: () =>
    pendingConflict
      ? 'Review conflicting edits'
      : syncFailed
        ? 'Reconnecting pending changes'
        : syncing
          ? 'Saving'
          : '',
  route: () => route,
  idle: () => Date.now() - lastInteraction > 120000,
});
// Notification polling stays independent of workspace syncing, edits and idle mode.
let alertPollRunning=false,alertPollTimer;
async function pollMessageAlerts(){
 if(alertPollRunning)return;
 clearTimeout(alertPollTimer);
 if(signingOut||leaving||blocked())return;
 alertPollRunning=true;
 try{
  if(!document.hidden&&navigator.onLine!==false){
   const response=await fetch('/api/gryn/notifications',{cache:'no-store',credentials:'same-origin',headers:presenceHeaders(),signal:AbortSignal.timeout(12000)});
   if(response.ok&&!signingOut&&!leaving&&!blocked()){
    const data=await response.json();
    if(Array.isArray(data.notifications))updates.notify(data.notifications);
   }
  }
 }catch{}finally{
  alertPollRunning=false;
  if(!signingOut&&!leaving)alertPollTimer=setTimeout(pollMessageAlerts,20000);
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollMessageAlerts();});
window.addEventListener('online',pollMessageAlerts);
alertPollTimer=setTimeout(pollMessageAlerts,5000);
let livePull=false,livePending=false;
async function liveSignal(){livePending=true;pollMessageAlerts();if(livePull)return;livePull=true;try{while(livePending&&!signingOut&&!leaving&&!blocked()){livePending=false;await pullState(false);}}finally{livePull=false;}}
const realtime=createLiveInbox({root:'/api/gryn',active:()=>!signingOut&&!leaving&&!blocked(),onSignal:liveSignal});
installInbox({openQuick:id=>ops.openQuick(id),status:realtime.status});realtime.connect();
document.addEventListener('close',()=>{if(route==='chat')setTimeout(liveSignal,200)},true);

window.addEventListener('offline', () => syncLabel('● Offline — keep this tab open'));

document.addEventListener('change', (e) => {
  if(e.target.id==='payment-purpose-filter'){paymentPurpose=e.target.value;refreshPaymentRegister();}
  if (e.target.id === 'dashboardPeriod') {
    dashboardPeriod = e.target.value;
    render();
  }
  if (e.target.id === 'dashboardDate' && e.target.value) {
    dashboardDate = e.target.value;
    render();
  }
});

document.querySelector('#signout').onclick = async () => {
  if (signingOut) return;
  if (formNav.hasDrafts() && !confirm('You have unfinished forms. Sign out and discard these temporary drafts?'))
    return;
  const button = $('#signout');
  signingOut = true;
  button.disabled = true;
  clearTimeout(syncTimer);
  try {
    await flush();
    if (syncFailed || pendingConflict) {
      if (!confirm('Some changes could not be saved. Download a copy of your unsaved work and sign out now?'))
        return;
      downloadBlob(
        new Blob([JSON.stringify(pendingConflict ? {state,heldChanges:pendingConflict.edits} : state, null, 2)], { type: 'application/json' }),
        'gryn-unsaved-work.json',
      );
    }
    await requestSignOut('/api/gryn/logout');
    leaving = true;
    sessionLocation.stop(false);
    realtime.stop();
    clearTimeout(retryTimer);
    clearTimeout(syncTimer);
    clearInterval(ticker);
    clearInterval(heartbeat);
    formNav.reset();
    location.replace('/index.html');
  } catch (err) {
    toast(err.name === 'TimeoutError' ? 'Sign out timed out. Check your connection and retry.' : err.message);
  } finally {
    if (!leaving) {
      signingOut = false;
      button.disabled = false;
      if (!syncFailed && changesBetween(baseline, state).length) persist();
    }
  }
};

function marketingLinkPanel() {
  return `<div class="formgrid"><label>Marketing channel<select id="marketingSource">${selectOptions(['Website', 'WhatsApp', 'Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'X'], 'Website')}</select></label><label>Campaign name (optional)<input id="marketingCampaign" maxlength="120" placeholder="e.g. September intake"></label></div><label>Shareable link<input id="marketingUrl" readonly value="${esc(location.origin + '/enquire.html?utm_source=Website')}" style="width:100%"></label><div class="inline-actions">${button('Copy link', 'copyMarketingLink')}<a id="marketingPreview" href="/enquire.html?utm_source=Website" target="_blank" rel="noopener">Preview form ↗</a></div>`;
}
document.addEventListener('input', (e) => {
  if (!['marketingSource', 'marketingCampaign'].includes(e.target.id)) return;
  const url = new URL('/enquire.html', location.origin);
  url.searchParams.set('utm_source', $('#marketingSource').value);
  if ($('#marketingCampaign').value.trim())
    url.searchParams.set('utm_campaign', $('#marketingCampaign').value.trim());
  $('#marketingUrl').value = url.href;
  $('#marketingPreview').href = url.href;
});

function applicationChecklist(a) {
  return `<section class="info"><strong>Supporting documents</strong>${(a.documents || []).map((d) => `<div>📎 ${esc(d.name)} — ${esc(d.category || 'Other')}</div>`).join('')}</section>`;
}
function refreshApplicationChecklist(f) {
  if (!f?.matches('[data-form="app"]')) return;
  syncTopUpRoute(f);
  const a = appBy(f.dataset.id),
    d = Object.fromEntries(new FormData(f));
  const docs = a.documents
    .filter((x) => !d['remove-' + x.id])
    .map((x) => ({ ...x, category: d['existing-' + x.id] || x.category }));
  [...f.elements.files.files].forEach((file, i) =>
    docs.push({ id: 'pending-' + i, category: f.querySelector(`[name="upload-${i}"]`)?.value || 'Other' }),
  );
  const next = {
    ...a,
    program: d.program,
    topUpQualification: d.topUpQualification,
    englishRequired: d.englishRequired,
    documents: docs,
  };
  const el = $('#applicationChecklist');
  if (el) el.innerHTML = applicationChecklist(next);
}
document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-form="app"]');
  if (f) refreshApplicationChecklist(f);
});
installDocumentPicker({ categories: DOC_CATEGORIES, visaCategories: VISA_DOC_CATEGORIES, onChange: refreshApplicationChecklist });

function syncTopUpRoute(root) {
  const program = root?.querySelector('[name="program"]'),
    routeField = root?.querySelector('[name="topUpQualification"]');
  if (!program || !routeField) return;
  const show = program.value === 'Top-Up';
  routeField.closest('.field').style.display = show ? '' : 'none';
  routeField.disabled = !show;
}

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id !== 'resetAccountPassword') return;
  e.preventDefault();
  const b = e.submitter;
  b.disabled = true;
  try {
    const payload = Object.fromEntries(new FormData(f));
    if (payload.password !== payload.confirmPassword) throw Error('The new passwords do not match.');
    const r = await fetch('/api/gryn/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    f.reset();
    $('#dialog').close();
    if (d.signedOut) {
      alert('Password changed. Sign in again using the new password.');
      location.reload();
      return;
    }
    toast('Password reset. The account must sign in with the new password.');
  } catch (err) {
    $('#resetPasswordError').textContent = err.message;
  } finally {
    b.disabled = false;
  }
});

document.addEventListener('click', (event) => {
  const id = event.target.closest('[data-service-thread]')?.dataset.serviceThread;
  if (id && pages(state, actor).includes('chat') && state.conversations?.some(c => c.id === id && c.kind === 'referral')) addon.openThread(id);
});
document.addEventListener('gii-open-thread', (e) => {
  if (state.conversations?.some((c) => c.id === e.detail?.id)) addon.openThread(e.detail.id);
});

installCaseWorkspace({
  beforeAction: async () => {
    await flush();
    if (syncFailed) throw Error('Wait for pending changes to sync first.');
  },
  afterAction: (data) => {
    state = data.state;
    baseline = structuredClone(state);
    revision = data.version;
    fromStorage = true;
    render();
    fromStorage = false;
  },
});

installChatExpressions();

let callReadiness;
new MutationObserver(() => {
  const el = document.querySelector('[data-call-readiness]');
  if (!el || el.dataset.checked) return;
  el.dataset.checked = 'true';
  (callReadiness ??= fetch('/api/gryn/call-status')
    .then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      return d;
    })
    .catch((e) => {
      callReadiness = undefined;
      return { message: e.message };
    })).then((d) => {
    el.textContent = d.message;
    for (const button of document.querySelectorAll('[data-ops="meetingCreate"]')) {
      button.disabled = !d.configured;
      button.title = d.configured ? 'Start an invited voice or video meeting' : d.message;
    }
  });
}).observe(document.body, { subtree: true, childList: true });

installWorkflowReview({
  flush,
  hasDrafts: (button) => !!button.closest('form[data-unsaved]'),
  failed: () => syncFailed,
  apply: (d) => {
    state = d.state;
    baseline = structuredClone(state);
    revision = d.version;
    render();
  },
  finish: (button, text) => {
    if (route === 'compliance') {
      const dlg = $('#dialog');
      if (dlg.open) dlg.close();
      const feedback = document.querySelector('[data-queue-feedback]');
      if (feedback) feedback.textContent = text;
    } else if (button.dataset.visa) visaDialog(button.dataset.visa);
    else act('app',button.dataset.app).catch(err=>toast(err.message));
  },
  toast,
});

installMetaverseUI();

document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-recheck-calling]')) return;
  callReadiness = undefined;
  const el = document.querySelector('[data-call-readiness]');
  if (el) {
    delete el.dataset.checked;
    el.textContent = 'Rechecking calling setup…';
    el.append(document.createTextNode(''));
  }
});

installAssistant({
  apiRoot: '/api/gryn',
  isSignedIn: () => !!state?.staff?.some((u) => u.id === actor),
  page: () => route,
  getApps: () =>
    state?.applications?.map((a) => ({
      id: a.id,
      label:
        (state.leads.find((l) => l.id === a.leadId)?.name || 'Student') +
        ' · ' +
        (a.school || a.course || 'Application'),
      documents: a.documents || [],
    })) || [],
});

function financeScreen() {
  return financeViews({
    formNav,
    me,
    isHR,
    sub,
    state,
    financeCurrency,
    financeMonth,
    financeDashboardFilters,
    paymentSearch,paymentPurpose,
    actor,
    appBy,
    money,
    staffName,
    dialog,
    staffOptions,
    documentCategories,
    docsList,
    isLeadership,
    statCards,
  });
}
function loadOfficeFinance(...args) {
  return financeScreen().loadOfficeFinance(...args);
}
function paymentsView(...args) {
  return financeScreen().paymentsView(...args);
}
function refreshPaymentRegister(){const target=$('#payment-register-results');if(target)target.innerHTML=financeScreen().paymentRegisterRows();}
function paymentDialog(...args) {
  return financeScreen().paymentDialog(...args);
}
function voucherDialog(...args) {
  return financeScreen().voucherDialog(...args);
}
function payrollDialog(...args) {
  return financeScreen().payrollDialog(...args);
}
function invoiceDialog(...args) {
  return financeScreen().invoiceDialog(...args);
}
function budgetDialog(...args) {
  return financeScreen().budgetDialog(...args);
}
function financeRows(...args) {
  return financeScreen().financeRows(...args);
}

function peopleScreen() {
  return peopleViews({
    canManageMail: ['Owner','Operations'].includes(me().accessRole) && pages(state, actor).includes('admin'),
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
  });
}
function tasksView(...args) {
  return peopleScreen().tasksView(...args);
}
function announcementDialog(...args) {
  return peopleScreen().announcementDialog(...args);
}
function staffView(...args) {
  return peopleScreen().staffView(...args);
}
function mayControl(...args) {
  return peopleScreen().mayControl(...args);
}
function staffDialog(...args) {
  return peopleScreen().staffDialog(...args);
}
function queryDialog(...args) {
  return peopleScreen().queryDialog(...args);
}
function usersView(...args) {
  return peopleScreen().usersView(...args);
}
function adminView(...args) {
  return peopleScreen().adminView(...args);
}
function profileView(...args) {
  return '<button type="button" class="primary" data-calendar-open="leave">Leave and relief cover</button>'+peopleScreen().profileView(...args);
}

function admissionsScreen() {
  return admissionsViews({
    focus: capabilities.focus,
    staffName,
    q,
    ownerFilter,
    isLeadership,
    filters,
    state,
    actor,
    statusFilter,
    route,
    addon,
    staffOptions,
    me,
    ops,
    appBy,
    platformFilter,
    leadOf,
    leadBy,
    dialog,
  });
}
function filterLeads(...args) {
  return admissionsScreen().filterLeads(...args);
}
function leadsView(...args) {
  return admissionsScreen().leadsView(...args);
}
function leadTable(...args) {
  return admissionsScreen().leadTable(...args);
}
function leadFields(...args) {
  return admissionsScreen().leadFields(...args);
}
function leadDetails(...args) {
  return admissionsScreen().leadDetails(...args);
}
function applicationsView(...args) {
  return admissionsScreen().applicationsView(...args);
}
function appTable(...args) {
  return admissionsScreen().appTable(...args);
}
function chooseAttachmentStudent(...args) {
  return admissionsScreen().chooseAttachmentStudent(...args);
}
function studentApplications(...args) {
  return admissionsScreen().studentApplications(...args);
}
function manageStudentApplications(...args) {
  return admissionsScreen().manageStudentApplications(...args);
}
function extraApplicationDialog(...args) {
  return admissionsScreen().extraApplicationDialog(...args);
}

function visaScreen() {
  return visaViews({
    state,
    leadBy,
    actor,
    me,
    filters,
    filterLeads,
    statusFilter,
    appBy,
    staffName,
    leadDetails,
    staffOptions,
    documentCategories,
    docsList,
    dialog,
  });
}
function visaView(...args) {
  return visaScreen().visaView(...args);
}
function visaTable(...args) {
  return visaScreen().visaTable(...args);
}
function visaDialog(...args) {
  return visaScreen().visaDialog(...args);
}

function reportsScreen() {
  return reportsViews({ isHR, me, isLeadership, reportCfg, state, actor, staffOptions });
}
async function refreshReportMail(){
 if(reportCfg.type!=='mail'||reportMailLoading)return;
 const today=new Date().toISOString().slice(0,10),year=String(reportCfg.year||'');
 const from=reportCfg.from||(year?year+'-01-01':new Date(Date.now()-30*86400000).toISOString().slice(0,10));
 const to=reportCfg.to||(year?year+'-12-31':today),key=from+'|'+to;
 if(key===reportMailKey&&reportCfg.mailStatus==='ready')return;
 const start=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z')+86400000;
 reportCfg.mailStatus='loading';reportCfg.mailRows=[];reportMailLoading=true;
 try{
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>367*86400000)throw Error('Choose a date period no longer than one year.');
  const res=await fetch('/api/gryn/modules/activity?from='+start+'&to='+end,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('Email activity unavailable');
  const data=await res.json();reportCfg.mailRows=data.mail||[];reportCfg.mailStatus='ready';reportMailKey=key;
 }catch{reportCfg.mailStatus='error';reportMailKey=key;}finally{reportMailLoading=false;if(route==='reports'&&reportCfg.type==='mail')render();}
}
let annualArchive={status:'loading',data:null,key:''},annualRequest='';
function annualKey(){return String(actor)+'|'+taskDay()}
async function refreshYearEnd(force=false){
 if(!isLeadership()||route!=='reports')return;
 const key=annualKey();if(annualRequest===key||!force&&annualArchive.key===key)return;
 annualRequest=key;annualArchive={status:'loading',data:null,key};
 try{const response=await fetch('/api/gryn/year-end',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Archive unavailable');const data=await response.json();if(annualKey()===key&&isLeadership())annualArchive={status:'ready',data,key};}
 catch{if(annualKey()===key&&isLeadership())annualArchive={status:'error',data:null,key};}
 finally{if(annualRequest===key)annualRequest='';if(route==='reports'&&annualKey()===key&&isLeadership())render();}
}
function reportsView(...args) {
 if(reportCfg.type==='mail'&&!reportMailLoading&&reportCfg.mailStatus!=='error')queueMicrotask(refreshReportMail);
 if(isLeadership()&&annualArchive.key!==annualKey())queueMicrotask(()=>refreshYearEnd());
 return (isLeadership()?'<button type="button" class="secondary" data-calendar-open="reports">Weekly and monthly performance</button>'+yearEndPanel(annualArchive.key===annualKey()?annualArchive:{status:'loading'}):'')+reportsScreen().reportsView(...args);
}
document.addEventListener('click',e=>{
 const refresh=e.target.closest('[data-year-end-refresh]');if(refresh&&isLeadership()){e.preventDefault();refreshYearEnd(true);return;}
 const button=e.target.closest('[data-year-end-export]');if(!button||!isLeadership()||annualArchive.key!==annualKey())return;
 const report=annualArchive.data?.reports?.find(r=>String(r.year)===button.dataset.yearEndExport);if(!report)return;
 const file=new Blob([yearEndCSV(report)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='GRYN_Year_End_'+report.year+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

document.addEventListener('change',event=>{if(event.target.matches('form[data-form="createExternalAccount"] [name="accountType"]')){const panel=event.target.form.querySelector('[data-agent-team]');if(panel)panel.hidden=event.target.value==='student';}});


// Keep the referral selector out of unrelated intake forms.
function syncReferralField(source){
 if(!source)return;
 const field=source.form?.querySelector('[data-referral-field]'),select=field?.querySelector('select');
 if(!field||!select)return;
 const show=source.value==='Referral';field.hidden=!show;select.disabled=!show;select.required=show;
 field.style.display=show?'':'none';
}
document.addEventListener('change',e=>{if(e.target.name==='source'&&e.target instanceof HTMLSelectElement)syncReferralField(e.target);});
document.addEventListener('gryn:form-restored',e=>{
 restorePaymentStudentPicker(e.detail);
 const form=e.detail;if(!form?.querySelector)return;
 syncReferralField(form.elements?.source);
 syncTopUpRoute(form);
 if(form.matches('[data-form="app"]'))refreshApplicationChecklist(form);
 form.elements?.submissionRoute?.dispatchEvent(new Event('change',{bubbles:true}));
});


document.addEventListener('click',e=>{const b=e.target.closest('[data-report-group]');if(!b)return;const select=document.querySelector('[data-report="type"]');if(select){select.value=b.dataset.reportGroup;select.dispatchEvent(new Event('change',{bubbles:true}));}});

installCalendar({dialog,toast,flush,failed:()=>syncFailed,actor:()=>actor});
