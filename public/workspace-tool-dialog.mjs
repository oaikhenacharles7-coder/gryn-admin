// Additive panels. Original CRM submission forms and file inputs are never replaced.
const E = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
let panel;
const input = (label, name, type = 'text', required = true) =>
  `<label>${E(label)}<input name="${E(name)}" type="${E(type)}" ${required ? 'required' : ''} ${type === 'number' ? 'step="any"' : ''}></label>`;
const area = (label, name, required = true) =>
  `<label>${E(label)}<textarea name="${E(name)}" rows="4" ${required ? 'required' : ''}></textarea></label>`;
const select = (label, name, options) =>
  `<label>${E(label)}<select name="${E(name)}" required><option value="">Choose…</option>${options.map(([id, label]) => `<option value="${E(id)}">${E(label)}</option>`).join('')}</select></label>`;
const section = (title, content, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${E(title)}</summary>${content}</details>`;
const form = (action, body, label, id = '', revision) =>
  `<form data-tool="${E(action)}" ${id ? `data-id="${E(id)}"` : ''} ${revision !== undefined ? `data-revision="${revision}"` : ''}>${body}<button>${E(label)}</button></form>`;
const article = (title, text) => `<article><strong>${E(title)}</strong><p>${E(text)}</p></article>`;
const costLine = () =>
  `<div data-cost-line>${input('Cost item', 'cost-label', 'text', false)}${input('Amount', 'cost-amount', 'number', false)}${select(
    'Currency',
    'cost-currency',
    ['GBP', 'NGN', 'GHS', 'EUR', 'USD', 'CAD', 'AUD', 'NZD'].map((x) => [x, x]),
  ).replace('required', '')}</div>`;
function showResult(result) {
  if (result.steps)
    return `<h4>${E(result.name)}</h4><ol>${result.steps.map((x) => `<li>${E(x)}</li>`).join('')}</ol>`;
  if (result.matches)
    return (
      result.matches
        .map(
          (x) =>
            article(x.school, x.status.replaceAll('-', ' ')) +
            x.programs
              .map(
                (p) =>
                  article(
                    p.name,
                    `${p.tuition} ${p.currency} · ${p.checks.academic.replaceAll('-', ' ')} · ${p.checks.budget.replaceAll('-', ' ')}`,
                  ) +
                  `<p><a target="_blank" rel="noopener noreferrer" href="${E(p.sourceUrl)}">Official course source</a> · reviewed ${E(p.verifiedAt)}</p><p>${E(p.notice)}</p>`,
              )
              .join(''),
        )
        .join('') || '<p>No schools match this destination.</p>'
    );
  if (result.checklist)
    return (
      article('Statement topic checklist', `${result.checklist.words} words. ${result.checklist.notice}`) +
      (result.checklist.criteria || []).map((x) => article(x.label, x.status)).join('')
    );
  const assessment = result.assessment || result,
    k = assessment.result || {};
  const grading = k.grading
    ? section(
        'Six-part preparation grade',
        article(
          k.grading.total === null ? 'Incomplete preparation assessment' : String(k.grading.total) + ' / 100',
          k.grading.notice,
        ) +
          k.grading.criteria
            .map((x) =>
              article(
                x.label,
                (x.score === null ? 'Not graded' : String(x.score) + ' / ' + x.max) + ' · ' + x.feedback,
              ),
            )
            .join(''),
      )
    : '';
  return (
    grading +
    article(k.summary || 'Saved successfully', assessment.notice || '') +
    (k.checks || [])
      .map((x) =>
        article(
          x.key.replaceAll('_', ' '),
          `${x.status.replaceAll('_', ' ')}: ${x.feedback} ${x.evidence ? 'Excerpt: ' + x.evidence : ''}`,
        ),
      )
      .join('') +
    (k.feedback || [])
      .map((x) => article('Interview feedback', `${x.strength} ${x.improvement} Follow-up: ${x.followUp}`))
      .join('') +
    ['criticalQuestions', 'nextSteps', 'consistencyNotes', 'unverifiedClaims', 'uncertainties']
      .map((key) =>
        (k[key] || []).length
          ? section(key.replace(/([A-Z])/g, ' $1'), `<ul>${k[key].map((x) => `<li>${E(x)}</li>`).join('')}</ul>`)
          : '',
      )
      .join('')
  );
}

export async function openTools({ apiRoot, cases, context }) {
  if (panel?.open) {
    panel.focus();
    return;
  }
  const paneArea = context === 'payments' ? 'finance' : context === 'reports' ? 'reports' : 'support';
  let period = 'month',
    data;
  const dialog = document.createElement('dialog');
  panel = dialog;
  dialog.className = 'gii-tools';
  dialog.setAttribute(
    'aria-label',
    paneArea === 'finance' ? 'Funding and reconciliation' : 'GII Bot and application support',
  );
  dialog.innerHTML = `<style>.gii-tools{box-sizing:border-box;max-width:1000px;width:94vw;max-height:90vh;overflow:auto;border:1px solid #9676ab;border-radius:18px;padding:24px;background:#fff;color:#241d30}.gii-tools::backdrop{background:#19102488}.gii-tools details{margin:16px 0;border:1px solid #a493b6;border-radius:10px;padding:14px}.gii-tools summary{font-weight:700;cursor:pointer}.gii-tools article{padding:12px 0;border-bottom:1px solid #b5a5c2}.gii-tools form{display:grid;gap:10px;padding:12px 0}.gii-tools label{display:grid;gap:5px}.gii-tools input,.gii-tools textarea,.gii-tools select{box-sizing:border-box;width:100%;font:inherit;padding:9px;color:inherit;background:transparent;border:1px solid #9884a8;border-radius:7px}.gii-tools button{font:inherit;padding:10px;cursor:pointer;border:1px solid #9371ad;border-radius:8px}.gii-tools [data-results]{white-space:pre-wrap}.gii-tools a{color:#7843a0}.gii-tools [role=status]{white-space:pre-wrap}.gii-tools table{width:100%;border-collapse:collapse}.gii-tools td,.gii-tools th{text-align:left;padding:8px;border-bottom:1px solid #aaa}@media(prefers-color-scheme:dark){.gii-tools{background:#241d30;color:#f6effc}.gii-tools button{background:#493451;color:#fff}.gii-tools option{background:#241d30}.gii-tools a{color:#d7b3ff}}[data-theme=dark] .gii-tools,body.dark .gii-tools{background:#241d30;color:#f6effc}</style><button type="button" data-close style="float:right">Close</button><h2>${paneArea === 'finance' ? 'Funding & reconciliation' : paneArea === 'reports' ? 'CRM insights' : 'GII Bot & application support'}</h2><p role="status">Loading…</p>`;
  document.body.append(dialog);
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    globalThis.speechSynthesis?.cancel();
    dialog.remove();
  });
  dialog.showModal();
  const request = async (body) => {
    const url = apiRoot + '/tools?area=' + paneArea + '&period=' + period;
    const r = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify({ ...body, _requestId: crypto.randomUUID() }) : undefined,
      signal: AbortSignal.timeout(65000),
    });
    let d;
    try {
      d = await r.json();
    } catch {
      throw Error('CRM tools could not be loaded.');
    }
    if (!r.ok) throw Error(d.error || 'Request failed.');
    return d;
  };
  const caseSelect = () =>
    select(
      'Student / case',
      'leadId',
      cases.map((x) => [x.id, x.name]),
    );
  const appOptions = () =>
    (data.suite.readiness || data.suite.applications || []).map((x) => [
      x.appId,
      `${x.student || cases.find((l) => l.id === x.leadId)?.name || 'Application'} · ${x.course || x.school || x.appId}`,
    ]);
  const appSelect = () => select('Application', 'appId', appOptions());
  const history = (x) =>
    section('History', (x.history || []).map((h) => article(h.event, `${h.at} · ${h.note}`)).join(''));
  const consent = () =>
    `<label><span><input name="aiConsent" type="checkbox" required style="width:auto"> The participant has been informed and consents to sending the selected case and supplied responses to the configured AI provider for preparation feedback.</span></label>`;
  async function load() {
    data = await request();
    if (dialog.isConnected) render();
  }
  function finance() {
    const k = data.suite;
    return (
      `<p>${E(k.notice)}</p>` +
      preparationFinance() +
      section(
        'Student cost and funding plan',
        form(
          'budget',
          caseSelect() +
            '<div data-cost-lines>' +
            costLine() +
            costLine() +
            costLine() +
            '</div><button type="button" data-add-cost>Add cost line</button>',
          'Save funding plan',
        ) +
          k.budgets
            .map((x) =>
              article(
                cases.find((l) => l.id === x.leadId)?.name || 'Case',
                Object.entries(x.totals)
                  .map(([c, n]) => `${c} ${(n / 100).toFixed(2)}`)
                  .join(' · '),
              ),
            )
            .join(''),
        true,
      ) +
      (data.canReview
        ? section(
            'Commission and refund reconciliation',
            form(
              'financeRecord',
              appSelect() +
                select('Type', 'kind', [
                  ['commission', 'Commission'],
                  ['refund', 'Refund'],
                ]) +
                input('Amount', 'amount', 'number') +
                input('Currency', 'currency') +
                input('Reference', 'reference') +
                area('Evidence / note', 'note'),
              'Request reconciliation',
            ) +
              k.ledger
                .map(
                  (x) =>
                    article(
                      `${x.kind} · ${x.status}`,
                      `${(x.cents / 100).toFixed(2)} ${x.currency} · ${x.reference}`,
                    ) +
                    history(x) +
                    (k.canDecide && ['requested', 'approved'].includes(x.status)
                      ? form(
                          'financeDecision',
                          select(
                            'Decision',
                            'status',
                            (x.status === 'requested' ? ['approved', 'rejected'] : ['settled', 'cancelled']).map(
                              (v) => [v, v],
                            ),
                          ) + area('Decision evidence / note', 'note'),
                          'Save decision',
                          x.id,
                          x.revision,
                        )
                      : ''),
                )
                .join(''),
          )
        : '') +
      (k.canDecide
        ? section(
            'Campaign spend',
            form(
              'campaign',
              input('Campaign name (match the recorded lead campaign)', 'name') +
                input('Source', 'source') +
                input('Spend', 'amount', 'number') +
                input('Currency', 'currency'),
              'Record spend',
            ) +
              k.campaigns
                .map((x) => article(x.name, `${x.source} · ${(x.spendCents / 100).toFixed(2)} ${x.currency}`))
                .join(''),
          )
        : '')
    );
  }
  function preparationFinance() {
    if (!data.studyUpdates.canEdit)
      return section(
        'Reviewed study preparation figures',
        data.studyUpdates.plans
          .map((x) =>
            article(
              appOptions().find((a) => a[0] === x.appId)?.[1] || 'Application',
              `Starts ${x.startDate} · tuition ${(x.tuitionCents / 100).toFixed(2)} ${x.currency} (${x.feePeriod}) · balance ${(x.balanceCents / 100).toFixed(2)} ${x.currency} · living budget ${(x.livingCents / 100).toFixed(2)} ${x.currency} (${x.livingPeriod}) · reviewed ${x.verifiedAt} ${x.current === false ? '· RECONFIRMATION NEEDED' : ''}`,
            ),
          )
          .join('') || '',
      );
    const fees = () =>
      `<div data-preparation-fee>${input('Fee name (optional)', 'fee-name', 'text', false)}${input('Amount', 'fee-amount', 'number', false)}${input('Currency', 'fee-currency', 'text', false)}${input('Official provider fee page', 'fee-source', 'url', false)}</div>`;
    return section(
      'School facts and figures for preparation emails',
      `<p>These staff-confirmed figures are used in student preparation emails. They do not approve a payment or upload a receipt. Use the existing Payment register for those actions. Confirm the fee period and current offer/CAS.</p>` +
        form(
          'studyPreparationPlan',
          appSelect() +
            input('Programme start date', 'startDate', 'date') +
            select(
              'Tuition fee period',
              'feePeriod',
              ['first academic year', 'full programme', 'specified term'].map((x) => [x, x]),
            ) +
            input('Tuition for the reviewed fee period', 'tuition', 'number') +
            input('Confirmed amount paid to university', 'paid', 'number') +
            input('Required deposit', 'deposit', 'number') +
            select(
              'Living-cost period',
              'livingPeriod',
              ['per month', 'nine months', 'twelve months', 'full programme'].map((x) => [x, x]),
            ) +
            input('Living-cost planning amount', 'living', 'number') +
            input('Currency', 'currency') +
            input('Official university source', 'sourceUrl', 'url') +
            area('Verification note (offer/CAS and approved payment evidence)', 'note') +
            '<p>Other applicable fees: leave unused rows blank.</p>' +
            fees() +
            fees() +
            fees(),
          'Save reviewed preparation figures',
        ) +
        data.studyUpdates.plans
          .map((x) =>
            article(
              appOptions().find((a) => a[0] === x.appId)?.[1] || 'Application',
              `Starts ${x.startDate} · tuition ${(x.tuitionCents / 100).toFixed(2)} ${x.currency} · balance ${(x.balanceCents / 100).toFixed(2)} ${x.currency} · reviewed ${x.verifiedAt} ${x.current === false ? '· RECONFIRMATION NEEDED' : ''}`,
            ),
          )
          .join(''),
    );
  }
  function reports() {
    const a = data.suite.analytics,
      table = (rows) =>
        `<table><thead><tr><th>Category</th><th>Count</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${E(x.name)}</td><td>${x.count}</td></tr>`).join('')}</tbody></table>`;
    return (
      `<p>${E(a.notice)}</p>` +
      form(
        'reportPeriod',
        select(
          'Period',
          'period',
          ['day', 'week', 'month', 'year'].map((v) => [v, v]),
        ),
        'Show period',
      ) +
      article(`${a.applications} applications`, `${a.start} — ${a.end} · ${a.timezone}`) +
      section('Universities', table(a.universities), true) +
      section('Destinations', table(a.countries)) +
      section('Stages', table(a.stages)) +
      section('Marketing sources and campaigns', table(a.sources)) +
      section(
        'Source-to-enrolment attribution',
        a.attribution
          .map((x) =>
            article(
              x.campaign,
              `${x.leads} leads · ${x.studentsWithApplications} students with applications · ${x.applications} applications · ${x.casIssued} CAS issued · ${x.visasSubmitted} visas submitted · ${x.enrolled} enrolled`,
            ),
          )
          .join(''),
      ) +
      section(
        'Case age and potential bottlenecks',
        a.caseAgeByStage.map((x) => article(x.stage, `${x.days} days since ${x.basis}`)).join(''),
      ) +
      section('Workload allocations', table(a.workload)) +
      article('Overdue case actions', a.overdueActions)
    );
  }
  function support() {
    const k = data.suite;
    return (
      section(
        '1. Get guidance and review a statement',
        `<p>${E(data.providerStatus.bot.notice)}</p><p>AI guidance availability: ${data.providerStatus.bot.modelConfigured ? 'connected' : 'awaiting configuration'}. The bot explains workflows and assists preparation; staff review all decisions.</p>${form('botGuide', '', 'Show my next steps')}${form('botCaseHelp', appSelect() + area('What do you need help with?', 'question') + consent(), 'Ask about this case')}${form('botChecklist', appSelect() + area('Statement text for topic checklist', 'statement'), 'Check statement topics')}${form('botStatement', appSelect() + area('Personal statement text to review', 'statement') + `<label>Optional reviewed comparison programmes (choose up to three different universities)<select name="comparisonProgramIds" multiple>${data.programs.map((x) => `<option value="${E(x.id)}">${E(data.schools.find((y) => y.id === x.schoolId)?.name)} · ${E(x.name)}</option>`).join('')}</select></label>` + consent(), 'Review against official course evidence')}<p><a href="/charlin-student-guide.txt" download>Download the Gryn personal statement guide and illustrative sample</a></p>`,
        true,
      ) +
      section(
        '2. Prepare for credibility interview',
        form('interviewQuestions', appSelect(), 'Open interview questions') + '<div data-interview></div>',
      ) +
      section(
        'Preparation email preferences',
        data.studyUpdates.preferences
          .map((x) =>
            form(
              'studyUpdatePreference',
              `<input type="hidden" name="leadId" value="${E(x.leadId)}"><p>${E(cases.find((l) => l.id === x.leadId)?.name || 'Student')} · currently ${x.enabled ? 'enabled' : 'stopped'}</p>` +
                select('Optional preparation emails', 'enabled', [
                  ['true', 'Enable weekly preparation emails'],
                  ['false', 'Stop preparation emails'],
                ]),
              'Save preference',
            ),
          )
          .join('') ||
          '<p>Referral-owned cases continue to communicate through the referral; direct-student preparation emails do not bypass that rule.</p>',
      ) +
      section(
        '3. Check application readiness',
        k.readiness
          .map((x) =>
            article(
              `${x.student} · ${x.course || x.school} · ${x.status}`,
              `Documents to review: ${x.missingDocuments.join(', ') || 'none'}; open issues: ${x.documentIssues.length}; outstanding actions: ${x.outstandingActions.length}; official source: ${x.sourceStatus}; automatic statement review: ${x.statementQueue?.map((y) => y.status).join(', ') || 'no statement received'}. ${x.notice}`,
            ),
          )
          .join('') || '<p>No accessible applications.</p>',
      ) +
      section(
        '4. Find suitable programmes',
        `${form('match', input('Destination (exact directory country)', 'country', 'text', false) + input('Programme level', 'level', 'text', false) + input('Academic grade', 'grade', 'number', false) + input('Grade scale', 'gradeScale', 'text', false) + input('Tuition budget', 'budget', 'number', false) + input('Currency', 'currency', 'text', false), 'Find options')}`,
      ) +
      section(
        '5. Documents and actions',
        (k.canReview
          ? form(
              'raiseIssue',
              caseSelect() + input('Document', 'document') + area('Correction required', 'note'),
              'Request correction',
            ) +
            form(
              'addAction',
              caseSelect() + input('Next action', 'title') + input('Deadline', 'dueAt', 'datetime-local'),
              'Add action',
            ) +
            form(
              'planBackwards',
              caseSelect() + input('Target arrival / intake date', 'deadline', 'datetime-local'),
              'Build backward plan',
            )
          : '') +
          data.issues
            .map(
              (x) =>
                article(
                  `${cases.find((l) => l.id === x.leadId)?.name || 'Application'} · ${x.document} · ${x.status}`,
                  x.note,
                ) +
                history(x) +
                form('replyIssue', area('Correction note', 'note'), 'Send correction update', x.id, x.revision) +
                (k.canReview
                  ? form(
                      x.status === 'resolved' ? 'reopenIssue' : 'resolveIssue',
                      area('Staff review note', 'note'),
                      x.status === 'resolved' ? 'Reopen issue' : 'Resolve issue',
                      x.id,
                      x.revision,
                    )
                  : ''),
            )
            .join('') +
          data.actions
            .map(
              (x) =>
                article(
                  `${x.title} · ${x.status}`,
                  `${cases.find((l) => l.id === x.leadId)?.name || 'Case'} · ${x.dueAt}`,
                ) +
                (k.canReview && x.status !== 'complete'
                  ? form(
                      'completeAction',
                      area('Completion note / dependency override reason', 'note', false),
                      'Complete action',
                      x.id,
                      x.revision,
                    )
                  : x.status !== 'complete'
                    ? form(
                        'actionReply',
                        area('Your update / completion evidence', 'note'),
                        'Send action update for staff review',
                        x.id,
                        x.revision,
                      )
                    : ''),
            )
            .join(''),
      ) +
      channels() +
      section(
        'Case messages',
        k.inbox
          .map(
            (x) =>
              `<article><a href="#${apiRoot.includes('/crm') ? 'messages' : 'chat'}" data-open-thread="${E(x.id)}">${E(x.subject)}</a><p>${E(x.lastMessage?.body || 'No messages yet.')}</p><p>Unread: ${x.unread}</p></article>`,
          )
          .join('') || '',
      ) +
      section(
        'Referral agreements and training',
        (k.canManage
          ? form(
              'agreement',
              select(
                'Referral',
                'partnerId',
                k.partners.map((x) => [x.id, x.name]),
              ) +
                input('Agreement / training title', 'title') +
                area('Terms or training requirements', 'terms'),
              'Issue for acknowledgement',
            )
          : '') +
          k.agreements
            .map(
              (x) =>
                article(`${x.title} · ${x.status}`, x.terms) +
                history(x) +
                (!k.canManage && x.status === 'awaiting-acknowledgement'
                  ? form('acknowledgeAgreement', '', 'Acknowledge', x.id, x.revision)
                  : ''),
            )
            .join(''),
      ) +
      section(
        'Post-arrival and alumni support',
        form(
          'consent',
          appSelect() +
            select('Purpose', 'purpose', [
              ['aftercare', 'Aftercare'],
              ['anonymised-learning', 'Anonymised topic learning'],
              ['recording', 'Interview recording'],
              ['ai-preparation', 'AI preparation'],
              ['document-ocr', 'Document text extraction'],
            ]) +
            select('Consent', 'granted', [
              ['true', 'Grant informed consent'],
              ['false', 'Withdraw consent'],
            ]),
          'Record consent',
        ) +
          form(
            'aftercare',
            appSelect() +
              select(
                'Support type',
                'kind',
                ['arrival', 'accommodation', 'welfare', 'alumni'].map((x) => [x, x]),
              ) +
              area('Support note', 'note'),
            'Save consented note',
          ) +
          k.aftercare.map((x) => article(x.kind, x.note)).join(''),
      ) +
      (k.canReview
        ? section(
            'Document extraction and staff review',
            `<p>Document text extraction requires consent. Cloudflare reads text-based PDF and DOCX files; scans and photos require manual transcription or private OCR. Compare every original page before approving the full text. This does not verify authenticity.</p>${form(
              'reviewDocument',
              select(
                'Application document',
                'documentSelection',
                k.documentInventory.map((x) => [
                  JSON.stringify({ appId: x.appId, fileId: x.id }),
                  `${x.name || x.category} · ${appOptions().find((a) => a[0] === x.appId)?.[1] || 'Case'}`,
                ]),
              ) + area('Optional manual transcription for a scanned or unreadable file', 'manualText', false),
              'Extract or transcribe text',
            )}${k.documentReviews
              .map(
                (x) =>
                  article(
                    `${x.status} · ${x.at}`,
                    `${x.partial ? 'Partial extraction; compare every page of the original. ' : ''}${x.text}`,
                  ) +
                  history(x) +
                  form(
                    'documentReviewDecision',
                    select('Review outcome', 'status', [
                      ['reviewed', 'Reviewed against original'],
                      ['correction-required', 'Correction required'],
                    ]) +
                      (x.requiresTextConfirmation || x.engine === 'Cloudflare document text conversion'
                        ? `<label>Full document text — compare and correct against every original page<textarea name="completeText" rows="10" maxlength="50000">${E(x.text)}</textarea></label><label><input type="checkbox" name="textComplete" value="true"> I compared every original page and confirmed the text is complete.</label>`
                        : '') +
                      area('Staff review note', 'note'),
                    'Record document review',
                    x.id,
                    x.revision,
                  ),
              )
              .join('')}`,
          )
        : '') +
      section(
        'Preparation feedback history',
        k.assessments
          .map(
            (x) =>
              article(`${x.kind} · ${x.at}`, x.notice) +
              showResult(x) +
              article('Official sources', x.sources.map((y) => `${y.url} · ${y.checkedAt}`).join('\n')) +
              history(x) +
              (k.canReview
                ? form(
                    'reviewAssessment',
                    area('Human review and next action', 'note'),
                    'Save staff review',
                    x.id,
                    x.revision,
                  )
                : ''),
          )
          .join('') || '<p>No saved preparation feedback.</p>',
      ) +
      (k.canManage
        ? directory()
        : section(
            'University updates',
            k.sourceChanges.map((x) => article(x.title, `${x.status} · ${x.url} · ${x.at}`)).join('') ||
              '<p>No accessible changes recorded.</p>',
          ))
    );
  }
  function channels() {
    const c = data.channels;
    if (!c?.accounts?.length && !c?.canManage) return '';
    const accounts = () =>
      select(
        'Organisation account',
        'accountId',
        c.accounts.map((x) => [x.id, `${x.label} · ${x.kind} · ${x.status}`]),
      );
    const staffFields = () =>
      `<fieldset><legend>Assign staff access</legend>${(c.staff || []).map((x) => `<label><span><input type="checkbox" name="staffIds" value="${E(x.id)}" style="width:auto"> ${E(x.name)} · ${E(x.role)}</span></label>`).join('')}</fieldset>`;
    return section(
      'Organisation email and social inbox',
      `<p>Only organisation accounts authorised by Operations are available. Provider login, OAuth and the inbox bridge must be connected before delivery works. Agent and student portals do not receive these controls.</p>` +
        (c.canManage
          ? form(
              'channelAccount',
              select(
                'Platform',
                'kind',
                ['email', 'facebook', 'instagram', 'tiktok', 'linkedin', 'x', 'whatsapp'].map((x) => [x, x]),
              ) +
                input('Organisation account display name', 'label') +
                input('Provider-authorised account reference', 'providerAccountId') +
                staffFields(),
              'Register organisation account',
            ) +
            form(
              'channelLink',
              accounts() +
                caseSelect() +
                input('Verified provider contact ID', 'contactId') +
                area('Verification note (for referrals, verify the agent contact)', 'note'),
              'Map verified contact to case',
            )
          : '') +
        form(
          'channelSend',
          accounts() + caseSelect() + area('Message to verified case contact', 'body'),
          'Queue organisation message',
        ) +
        c.accounts
          .map(
            (x) =>
              article(x.label, `${x.kind} · ${x.status}`) +
              (c.canManage ? form('channelAccess', staffFields(), 'Update assigned staff', x.id, x.revision) : ''),
          )
          .join('') +
        c.outbox.map((x) => article(`Message ${x.status}`, `${x.body} ${x.error || ''}`)).join(''),
    );
  }
  function directory() {
    const k = data.suite,
      schoolSelect = () =>
        select(
          'University',
          'schoolId',
          data.schools.map((x) => [x.id, `${x.name} · ${x.status}`]),
        );
    return section(
      'Official university refresh and review',
      `<p>Daily page limit: ${data.providerStatus.universityRefresh.dailyLimit}. Scheduled refresh: ${data.providerStatus.universityRefresh.enabled ? 'enabled' : 'disabled'}. Provider: ${data.providerStatus.universityRefresh.providerConfigured ? 'connected' : 'awaiting runtime key'}.</p>${form(
        'policySource',
        input('Policy source title', 'label') +
          select(
            'Destination',
            'country',
            [...new Set(data.schools.flatMap((x) => x.countries))].map((x) => [x, x]),
          ) +
          input('Official government or destination policy page', 'url', 'url') +
          area('Official-source verification note', 'note'),
        'Register destination policy source',
      )}${form('source', schoolSelect() + input('Official HTTPS university page', 'url', 'url'), 'Configure official source')}${form(
        'refreshUniversity',
        select(
          'University or destination policy source',
          'schoolId',
          [...data.schools, ...k.policies].map((x) => [x.id, x.name]),
        ) + input('Specific page on configured official website (optional)', 'url', 'url', false),
        'Queue refresh',
      )}${data.schools
        .filter((x) => x.suggestedSources?.length)
        .map((x) =>
          section(
            'Unverified source candidates: ' + x.name,
            x.suggestedSources
              .map(
                (y) =>
                  `<p><a target="_blank" rel="noopener noreferrer" href="${E(y.url)}">${E(y.title)}</a> · ${E(y.url)}</p>`,
              )
              .join('') + '',
          ),
        )
        .join('')}${data.schools
        .filter((x) => x.officialOrigin)
        .map((x) => article(x.name, `${x.refreshState} · ${x.lastCheckedAt || 'not checked'} · ${x.refreshError}`))
        .join('')}${k.sourceChanges
        .map(
          (x) =>
            article(`${x.title} · ${x.status}`, `${x.url} · ${x.at}`) +
            section('Previous captured excerpt', article('Before', x.previousExcerpt || 'No earlier capture.')) +
            section('New captured excerpt', article('After', x.currentExcerpt || '')) +
            (x.status === 'pending'
              ? form(
                  'reviewUniversityChange',
                  `<input type="hidden" name="schoolId" value="${E(x.schoolId)}"><input type="hidden" name="changeId" value="${E(x.id)}">` +
                    select('Review', 'approved', [
                      ['true', 'Reviewed'],
                      ['false', 'Needs follow-up'],
                    ]) +
                    area('Review note', 'note'),
                  'Record source review',
                )
              : ''),
        )
        .join(
          '',
        )}${k.sources.map((x) => section(x.title, article(x.url, x.excerpt))).join('')}${form('program', schoolSelect() + input('Exact programme title', 'name') + input('Programme level', 'level') + input('Annual tuition', 'tuition', 'number') + input('Currency', 'currency') + input('Minimum grade', 'minimumGrade', 'number') + input('Grade scale', 'gradeScale') + input('Official programme URL', 'sourceUrl', 'url') + area('Actual published module titles (one per line; optional)', 'modulesText', false) + area('Published evidence you reviewed', 'evidence'), 'Publish reviewed programme requirements')}`,
    );
  }
  function render() {
    dialog.querySelector('[data-body]')?.remove();
    dialog.querySelector('[role=status]')?.remove();
    const body = document.createElement('div');
    body.dataset.body = '';
    body.innerHTML =
      (paneArea === 'finance' ? finance() : paneArea === 'reports' ? reports() : support()) +
      '<h3>Result</h3><div data-results aria-live="polite"></div><p role="status" data-status></p>';
    dialog.append(body);
    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-add-cost]')) {
        const rows = e.target.closest('form').querySelector('[data-cost-lines]');
        if (rows.children.length < 30) rows.insertAdjacentHTML('beforeend', costLine());
      }
      const link = e.target.closest('[data-open-thread]');
      if (link) {
        dialog.close();
        location.hash = apiRoot.includes('/crm') ? 'messages' : 'chat';
        document.dispatchEvent(new CustomEvent('gii-open-thread', { detail: { id: link.dataset.openThread } }));
      }
      const speak = e.target.closest('[data-speak]');
      if (speak) {
        if (!globalThis.speechSynthesis) return;
        const voices = speechSynthesis.getVoices().filter((x) => /^en[-_]GB$/i.test(x.lang)),
          chosen = body.querySelector('[data-voice]')?.value,
          voice = voices.find((x) => x.name === chosen);
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speak.dataset.speak);
        utterance.lang = 'en-GB';
        utterance.rate = 0.88;
        utterance.pitch = 1;
        if (voice) utterance.voice = voice;
        speechSynthesis.speak(utterance);
      }
    });
    body.addEventListener(
      'submit',
      async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const f = e.target;
        if (!f.dataset.tool) return;
        const b = Object.fromEntries(new FormData(f));
        b.action = f.dataset.tool;
        if (f.dataset.id) {
          b.id = f.dataset.id;
          b.revision = Number(f.dataset.revision);
        }
        if (b.schoolId)
          b.revision = [...data.schools, ...(data.suite.policies || [])].find(
            (x) => x.id === b.schoolId,
          )?.revision;
        const buttons = [...f.querySelectorAll('button')];
        buttons.forEach((x) => (x.disabled = true));
        body.querySelector('[data-status]').textContent = 'Working…';
        try {
          if (b.action === 'reportPeriod') {
            period = b.period;
            await load();
            return;
          }
          if (b.action === 'budget') {
            b.items = [...f.querySelectorAll('[data-cost-line]')]
              .filter((row) => row.querySelector('[name=cost-label]').value.trim())
              .map((row) => ({
                label: row.querySelector('[name=cost-label]').value,
                amount: row.querySelector('[name=cost-amount]').value,
                currency: row.querySelector('[name=cost-currency]').value,
              }));
            for (const key of ['cost-label', 'cost-amount', 'cost-currency']) delete b[key];
          }
          if (b.action === 'botStatement') b.comparisonProgramIds = new FormData(f).getAll('comparisonProgramIds');
          if (['channelAccount', 'channelAccess'].includes(b.action))
            b.staffIds = new FormData(f).getAll('staffIds');
          if (b.modulesText !== undefined) {
            b.modules = b.modulesText
              .split(/\r?\n/)
              .map((x) => x.trim())
              .filter(Boolean);
            delete b.modulesText;
          }
          if (b.documentSelection) {
            Object.assign(b, JSON.parse(b.documentSelection));
            delete b.documentSelection;
          }
          if (b.action === 'studyPreparationPlan') {
            const old = data.studyUpdates.plans.find((x) => x.appId === b.appId);
            if (old) b.revision = old.revision;
            b.otherFees = [...f.querySelectorAll('[data-preparation-fee]')]
              .filter((row) => row.querySelector('[name=fee-name]').value.trim())
              .map((row) => ({
                name: row.querySelector('[name=fee-name]').value,
                amount: row.querySelector('[name=fee-amount]').value,
                currency: row.querySelector('[name=fee-currency]').value,
                sourceUrl: row.querySelector('[name=fee-source]').value,
              }));
            for (const key of ['fee-name', 'fee-amount', 'fee-currency', 'fee-source']) delete b[key];
          }
          if (b.action === 'studyUpdatePreference') b.enabled = b.enabled === 'true';
          if (['granted', 'approved', 'textComplete'].some((key) => key in b))
            for (const key of ['granted', 'approved', 'textComplete']) if (key in b) b[key] = b[key] === 'true';
          if (b.aiConsent) {
            await request({ action: 'consent', appId: b.appId, purpose: 'ai-preparation', granted: true });
            delete b.aiConsent;
          }
          if (b.action === 'botInterview') {
            b.answers = [...f.querySelectorAll('[data-question]')]
              .filter((x) => x.value.trim())
              .map((x) => ({ questionId: x.dataset.question, answer: x.value }));
          }
          const result = await request(b);
          if (b.action === 'interviewQuestions') {
            const voices = globalThis.speechSynthesis?.getVoices().filter((x) => /^en[-_]GB$/i.test(x.lang)) || [];
            const interview = body.querySelector('[data-interview]');
            interview.innerHTML = `<p>${E(result.notice)}</p><p>Gryn standard ${E(result.standardVersion)} · six-part preparation rubric. This is a Gryn mock interview, not a UKVI interview or visa decision.</p>${section('Full standard question bank', (result.questionBank || []).map((q) => article(q.topic, q.question)).join(''))}${
              voices.length
                ? select(
                    'Available UK voice',
                    'voice',
                    voices.map((x) => [x.name, x.name]),
                  ).replace('name="voice"', 'data-voice name="voice"')
                : ''
            }${form('botInterview', `<input type="hidden" name="appId" value="${E(b.appId)}">` + result.questions.map((q) => `<label>${E(q.question)}<button type="button" data-speak="${E(q.question)}">Read question calmly</button><textarea data-question="${E(q.id)}" rows="3" maxlength="4000"></textarea></label>`).join('') + area('Personal statement for consistency comparison (optional)', 'statement', false) + consent(), 'Review interview answers')}`;
            body.querySelector('[data-status]').textContent =
              'Interview ready. Answer at least three questions for preparation feedback.';
            return;
          }
          if (['match', 'botGuide', 'botChecklist'].includes(b.action)) {
            body.querySelector('[data-results]').innerHTML = showResult(result);
            body.querySelector('[data-status]').textContent = 'Complete.';
          } else {
            await load();
            dialog.querySelector('[data-results]').innerHTML = showResult(result);
          }
        } catch (err) {
          body.querySelector('[data-status]').textContent = err.message;
        } finally {
          buttons.forEach((x) => (x.disabled = false));
        }
      },
      true,
    );
  }
  try {
    await load();
  } catch (e) {
    dialog.querySelector('[role=status]').textContent = e.message;
  }
}

