import { $, panel, button, table, esc, badge, field, choose, selectOptions, area } from './view-controls.mjs';
import { paymentOverview } from './payment-overview.mjs?v=payments1231';
import {financeDashboard} from './finance-dashboard.mjs?v=finance1231';
import { mountOfficeFinance } from './office-finance.mjs';
import { entryDate } from './personal-workspace.mjs';
import { CURRENCIES, PURPOSES, visiblePayment, canEdit, profit, taskDay } from './enterprise.mjs';
import {filterPaymentRecords} from './payment-student-search.mjs?v=payments1231';
import {isConfirmedReceipt,reportedPaymentAmount} from './payment-records.mjs?v=payments1231';

export function financeViews({
  formNav,
  me,
  isHR,
  sub,
  state,
  financeCurrency,
  financeMonth,
  financeDashboardFilters={},
  paymentSearch='',paymentPurpose='',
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
}) {
  async function loadOfficeFinance() {
    const target = $('#officeFinanceContent');
    try {
      const response = await fetch('/office-finance.html');
      if (!response.ok) throw Error('Finance form could not load. Please reopen Payment.');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (!target.isConnected) return;
      const content = doc.querySelector('main');
      if (!content) throw Error('Finance form is unavailable.');
      content.querySelector('h1')?.remove();
      content.querySelector('.eyebrow')?.remove();
      target.replaceChildren(...content.childNodes);
      await mountOfficeFinance(target);
      if (target.isConnected) formNav.decorate();
    } catch (err) {
      if (target.isConnected) target.textContent = err.message;
    }
  }
  function paymentsView() {
    const corp = ['Owner', 'Operations', 'Management'].includes(me().accessRole),
      tabs = isHR()
        ? [
            ['overview', 'Financial overview'],
            ['office', 'Office finance & documents'],
            ['vouchers', 'Staff vouchers'],
            ['payroll', 'Payslips'],
            ['budgets', 'Staff budgets'],
            ['ledger', 'Staff ledger'],
            ['financial', 'Staff cost reports'],
          ]
        : [
            ['overview', 'Financial overview'],
            ['register', 'Confirmed receipts'],
            ['pending', 'Pending requests'],
            ['office', 'Office finance & documents'],
            ...[
              ['vouchers', 'Vouchers'],
              ['payroll', 'Payslips'],
              ['invoices', 'Invoices'],
              ['budgets', 'Budgets'],
              ['ledger', 'Ledgers'],
              ['financial', 'Financial reports'],
            ],
          ];
    if (!tabs.some((t) => t[0] === sub)) sub = tabs[0][0];
    const commission = isHR()
      ? ''
      : panel(
          'Quarterly commission reporting',
          `${button('Prepare quarterly commission report', 'quarterlyCommission', '', 'primary')}`,
        );
    return (
      (sub === 'overview' ? '' : commission) +
      `<div class="subnav">${tabs.map(([k, t]) => `<button data-sub="${k}" class="${sub === k ? 'active' : ''}">${t}</button>`).join('')}</div>` +
      {
        overview: () =>
          !isHR()?financeDashboard(state,{actor,filters:financeDashboardFilters,anchor:financeMonth,currencies:Object.keys(CURRENCIES)}):paymentOverview(state, {
            currency: financeCurrency,
            month: financeMonth,
            role: me().accessRole,
            currencies: Object.keys(CURRENCIES),
          }),
        register: paymentRegister,
        pending: paymentRegister,
        vouchers: vouchersView,
        payroll: payrollView,
        invoices: invoicesView,
        budgets: budgetsView,
        ledger: ledgerView,
        financial: financialView,
        office: () =>
          `<section class="panel office-finance-panel"><h2>Office finance & Management documents</h2><div id="officeFinanceContent" class="finance-inline"><p>Loading finance form…</p></div></section>`,
      }[sub]() +
      (sub === 'overview' ? commission : '')
    );
  }
  function paymentRegisterRows(){
    const section=sub==='pending'?'pending':'register',pending=section==='pending';
    const ls=state.leads.filter(l=>visiblePayment(state,actor,l)),studentMap=new Map(ls.map(l=>[l.id,l]));
    const ps=filterPaymentRecords(state.payments,state.applications,ls,paymentSearch,paymentPurpose,section)
      .filter(p=>{const a=appBy(p.appId);return a&&visiblePayment(state,actor,studentMap.get(a.leadId),a);});
    const label=pending?'pending request':'confirmed receipt';
    const headers=pending?['Student','Origin / purpose','Unconfirmed amount','Requested on','Revenue staff','State','Action']:['Student','Origin / purpose','Amount received','Date paid','Revenue staff','Record','Action'];
    return '<p class="hint" aria-live="polite">'+ps.length+' matching '+label+(ps.length===1?'':'s')+'</p>'+
      (ps.length?table(headers,ps.map(p=>{
        const a=appBy(p.appId),l=studentMap.get(a.leadId),reported=reportedPaymentAmount(p);
        const unconfirmed=reported&&CURRENCIES[reported.currency]?money(Math.round(reported.amount*100),reported.currency)+'<small>'+esc(reported.source)+' · not confirmed</small>':'Not yet confirmed';
        const status=pending?(p.status==='Recorded'?'Needs receipt review':p.status||'Awaiting confirmation'):'Recorded';
        const refund=pending&&(p.refundRequested||p.depositWorkbook?.refundRequested||p.status==='Refund requested')?'<small>Refund requested · not disbursed</small>':'';
        return ['<strong>'+esc(l.name)+'</strong><small>'+esc(a.school||l.school)+'</small><small>'+esc(a.applicationReference||'')+'</small>',
          esc(p.origin||'application')+'<small>'+esc(p.type)+'</small>',pending?unconfirmed:money(Math.round(Number(p.amount)*100),p.currency),pending?entryDate(p.createdAt):esc(p.paidDate),esc(staffName(p.staffId||l.staffId)),badge(status)+refund,canEdit(state,actor,'payments',l)?button(pending?'Complete request':'Edit receipt','payment',p.id):'View only'];
      })):'<p class="hint">'+(pending?'No pending payment requests match these filters.':'No confirmed receipts match these filters.')+'</p>');
  }
  function paymentRegister(){
    const pending=sub==='pending';
    return panel(pending?'Pending payment requests':'Confirmed receipts',
      '<p class="hint">'+(pending?'Requests awaiting receipt details or verification. Amounts shown here are not included in confirmed receipt totals.':'Only recorded payments with a positive amount and a valid payment date appear here.')+'</p><div class="formgrid"><div class="field"><label for="payment-register-search">Search student name or application reference</label><input type="search" id="payment-register-search" autocomplete="off" maxlength="180" placeholder="Enter student name" value="'+esc(paymentSearch)+'"></div><div class="field"><label for="payment-purpose-filter">Payment purpose</label><select id="payment-purpose-filter"><option value="">All payment purposes</option>'+selectOptions(PURPOSES,paymentPurpose)+'</select></div></div><div id="payment-register-results">'+paymentRegisterRows()+'</div>',
      canEdit(state,actor,'payments')?button('＋ New payment request','newPayment','','primary'):'');
  }
  function paymentDialog(id) {
    const p = state.payments.find((p) => p.id === id),
      l = state.leads.find((l) => l.id === appBy(p?.appId)?.leadId);
    if (!p || !canEdit(state, actor, 'payments', l)) throw Error('Payment edit not available for this role.');
    dialog(
      (isConfirmedReceipt(p)?'Receipt · ':'Complete payment request · ') + l.name,
      `<div class="info">Confirm a receipt only after payment has been received. A saved receipt moves to Confirmed receipts; no funds are moved. Correcting a posted receipt creates reversal and replacement entries so the ledger stays balanced.</div><div class="formgrid">${field('Amount paid', 'amount', p.amount || '', 'number', true)}${choose(
        'Currency',
        'currency',
        Object.entries(CURRENCIES)
          .map(([k, v]) => `<option value="${k}" ${p.currency === k ? 'selected' : ''}>${v} (${k})</option>`)
          .join(''),
      )}${field('Date paid', 'paidDate', p.paidDate, 'date', true)}${choose('Purpose of payment', 'type', selectOptions(PURPOSES, p.type))}${choose('Revenue-generating staff', 'staffId', staffOptions(p.staffId || l.staffId))}${field('Payment reference', 'reference', p.reference, 'text', true)}${area('Receipt notes', 'notes', p.notes)}</div><label>Upload payment receipt<input type="file" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,.docx"></label><p class="hint">Upload payment receipts here only. Application document checks do not apply.</p><div id="bulkCategories"></div>${documentCategories(p.documents || [], true)}`,
      'payment',
      id,
    );
  }
  function vouchersView() {
    const vs = state.vouchers.filter((v) => !isHR() || v.category === 'Staff');
    return panel(
      'Disbursement vouchers',
      `${voucherTable(vs)}`,
      button('＋ Request voucher', 'newVoucher', '', 'primary'),
    );
  }
  function voucherTable(vs) {
    return table(
      ['Voucher / payee', 'Category', 'Amount', 'Date', 'Approval stage', 'Action'],
      vs.map((v) => [
        esc(v.description) + '<small>' + esc(v.payee || staffName(v.staffId)) + '</small>',
        esc(v.category),
        money(v.amountMinor, v.currency),
        esc(v.date),
        badge(v.status),
        `<div class="tableactions">${(v.status === 'Awaiting HR approval' && ['Owner', 'Management'].includes(me().accessRole)) || (v.status === 'Awaiting Owner authorisation' && me().accessRole === 'Owner') ? button(v.status === 'Awaiting HR approval' ? 'Approve HR review' : 'Final authorisation', 'approveVoucher', v.id, 'primary') : ''}${v.status === 'Authorised' && me().accessRole === 'Owner' ? button('Post record', 'postVoucher', v.id, 'primary') : ''}${button('Download voucher', 'voucherExport', v.id)}${docsList(v.documents || [])}</div>`,
      ]),
    );
  }
  function voucherDialog() {
    dialog(
      'Request a payment voucher',
      `<div class="info">No payment occurs here. The voucher must pass HR review and Owner authorisation before its disbursement is recorded.</div><div class="formgrid">${field('Description', 'description', '', 'text', true)}${field('Payee', 'payee', '', 'text', true)}${choose('Category', 'category', selectOptions(isHR() ? ['Staff'] : ['Staff', 'Operating']))}${choose('Related staff', 'staffId', staffOptions(actor, isLeadership() || isHR() ? state.staff : [me()]))}${field('Amount', 'amount', '', 'number', true)}${choose('Currency', 'currency', currencyOptions('NGN'))}${field('Payment date', 'date', taskDay(), 'date', true)}${area('Purpose / supporting note', 'notes')}</div><label>Upload payment receipt<input type="file" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,.docx"></label><div id="bulkCategories"></div>`,
      'voucher',
    );
  }
  function currencyOptions(c) {
    return Object.entries(CURRENCIES)
      .map(([k, v]) => `<option value="${k}" ${k === c ? 'selected' : ''}>${v} (${k})</option>`)
      .join('');
  }
  function payrollView() {
    return panel(
      'Staff payslips',
      `${table(
        ['Staff', 'Month', 'Currency', 'Gross', 'Deductions', 'Net', 'Action'],
        state.payslips.map((p) => [
          esc(staffName(p.staffId)),
          esc(p.month),
          esc(p.currency),
          money(p.gross, p.currency),
          money(p.deductions, p.currency),
          money(p.net, p.currency),
          button('Download payslip', 'payslipExport', p.id),
        ]),
      )}`,
      isLeadership() || isHR() ? button('＋ Create payslip', 'newPayroll', '', 'primary') : '',
    );
  }
  function payrollDialog() {
    dialog(
      'Create staff payslip',
      `<div class="formgrid">${choose('Staff member', 'staffId', staffOptions(''))}${field('Pay month', 'month', taskDay().slice(0, 7), 'month', true)}${field('Gross pay', 'gross', '', 'number', true)}${field('Deductions', 'deductions', '0', 'number', true)}${choose('Currency', 'currency', currencyOptions('NGN'))}${field('Planned payment date', 'date', taskDay(), 'date', true)}${area('Payslip notes', 'notes')}</div>`,
      'payroll',
    );
  }
  function invoicesView() {
    return panel(
      'Service invoices',
      `${table(
        ['Customer', 'Description', 'Amount', 'Date', 'Revenue staff', 'Status', 'Action'],
        state.invoices.map((i) => [
          esc(i.customer),
          esc(i.description),
          money(i.amountMinor, i.currency),
          esc(i.date),
          esc(staffName(i.staffId)),
          badge(i.status),
          `<div class="tableactions">${i.status !== 'Paid' && isLeadership() ? button('Record receipt', 'settleInvoice', i.id) : ''}${button('Download invoice', 'invoiceExport', i.id)}</div>`,
        ]),
      )}`,
      isLeadership() ? button('＋ Issue invoice', 'newInvoice', '', 'primary') : '',
    );
  }
  function invoiceDialog() {
    dialog(
      'Issue a service invoice',
      `<div class="formgrid">${field('Customer', 'customer', '', 'text', true)}${field('Service description', 'description', '', 'text', true)}${field('Amount', 'amount', '', 'number', true)}${choose('Currency', 'currency', currencyOptions('NGN'))}${field('Invoice date', 'date', taskDay(), 'date', true)}${choose('Revenue-generating staff', 'staffId', staffOptions(''))}</div>`,
      'invoice',
    );
  }
  function budgetsView() {
    const bs = state.budgets.filter((b) => !isHR() || b.category === 'Staff');
    return panel(
      'Monthly expense budgets',
      table(
        ['Month', 'Category', 'Currency', 'Budget', 'Actual expense', 'Budget remaining', 'Notes'],
        bs.map((b) => {
          const p = profit(state, { currency: b.currency, from: b.month + '-01', to: b.month + '-31' }),
            account = b.category === 'Staff' ? 'Staff expense' : 'Operating expense',
            actual = (p.accounts[account]?.debit || 0) - (p.accounts[account]?.credit || 0);
          return [
            esc(b.month),
            esc(b.category),
            esc(b.currency),
            money(b.amountMinor, b.currency),
            money(actual, b.currency),
            money(b.amountMinor - actual, b.currency),
            esc(b.notes),
          ];
        }),
      ),
      isLeadership() || isHR() ? button('＋ Add budget', 'newBudget', '', 'primary') : '',
    );
  }
  function budgetDialog() {
    dialog(
      'Create monthly budget',
      `<div class="formgrid">${field('Budget month', 'month', taskDay().slice(0, 7), 'month', true)}${choose('Category', 'category', selectOptions(isHR() ? ['Staff'] : ['Staff', 'Operating']))}${field('Budget amount', 'amount', '', 'number', true)}${choose('Currency', 'currency', currencyOptions('NGN'))}${area('Budget notes', 'notes')}</div>`,
      'budget',
    );
  }
  function financeFilters() {
    return `<div class="tools"><label class="fine">Currency <select id="financeCurrency">${currencyOptions(financeCurrency)}</select></label><label class="fine">Month <input id="financeMonth" type="month" value="${financeMonth}"></label><span class="muted">Currencies are never added together.</span></div>`;
  }
  function ledgerView() {
    const journals = state.journals.filter(
      (j) => j.currency === financeCurrency && j.date.startsWith(financeMonth),
    );
    const allowed = isHR() ? journals.filter((j) => j.lines.some((l) => l.account === 'Staff expense')) : journals;
    const debit = allowed.reduce((n, j) => n + j.lines.reduce((a, l) => a + (l.debit || 0), 0), 0),
      credit = allowed.reduce((n, j) => n + j.lines.reduce((a, l) => a + (l.credit || 0), 0), 0);
    return panel(
      'Balanced journal ledger',
      `${financeFilters()}<div class="financial-total"><span>Debits ${money(debit, financeCurrency)}</span><span>Credits ${money(credit, financeCurrency)}</span><strong>${debit === credit ? 'Balanced ✓' : 'Needs review'}</strong></div>${table(
        ['Date', 'Memo', 'Account', 'Debit', 'Credit'],
        allowed.flatMap((j) =>
          j.lines.map((l, i) => [
            i ? '' : esc(j.date),
            i ? '' : esc(j.memo),
            esc(l.account),
            l.debit ? money(l.debit, j.currency) : '—',
            l.credit ? money(l.credit, j.currency) : '—',
          ]),
        ),
      )}<p class="ledger-note">A balanced ledger verifies arithmetic equality, not correctness of classification or available cash. Entries reflect records saved in the CRM.</p>`,
    );
  }
  function financialView() {
    const year = financeMonth.slice(0, 4),
      f = { currency: financeCurrency, from: financeMonth + '-01', to: financeMonth + '-31' },
      p = profit(state, f),
      annual = profit(state, { currency: financeCurrency, from: year + '-01-01', to: year + '-12-31' });
    const staffExpense = -(p.accounts['Staff expense']?.credit || 0) + (p.accounts['Staff expense']?.debit || 0);
    return panel(
      isHR() ? 'Staff financial report' : 'Expense & profit report',
      `${financeFilters()}${
        isHR()
          ? `<div class="financial-total"><span>Monthly staff expense</span><strong>${money(staffExpense, financeCurrency)}</strong></div>`
          : statCards([
              ['Monthly revenue', money(p.revenue, financeCurrency), 'Accrual service revenue', 'payments'],
              [
                'Monthly expenses',
                money(p.expenses, financeCurrency),
                'Posted operating & staff costs',
                'payments',
              ],
              ['Monthly profit', money(p.profit, financeCurrency), 'Revenue less expenses', 'payments'],
              ['Yearly profit', money(annual.profit, financeCurrency), year + ' calendar year', 'payments'],
            ])
      }<p class="sectionnote">${isHR() ? 'HR sees staff costs only.' : 'Tuition deposits remain a liability. Unpaid invoices are recognised revenue; cash receipts are shown in the ledger. No conversion rates are assumed.'}</p>${table(['Period', 'Metric', 'Currency', 'Amount'], financeRows())}<div class="exports">${['pdf', 'docx', 'xlsx', 'csv'].map((f) => button(f.toUpperCase(), 'financeExport', f)).join('')}</div>`,
    );
  }
  function financeRows() {
    const year = financeMonth.slice(0, 4),
      currency = financeCurrency,
      p = profit(state, { currency, from: financeMonth + '-01', to: financeMonth + '-31' }),
      y = profit(state, { currency, from: year + '-01-01', to: year + '-12-31' });
    if (isHR()) {
      const expense = (o) =>
        (o.accounts['Staff expense']?.debit || 0) - (o.accounts['Staff expense']?.credit || 0);
      return [
        [financeMonth, 'Staff expense', currency, (expense(p) / 100).toFixed(2)],
        [year, 'Staff expense', currency, (expense(y) / 100).toFixed(2)],
      ];
    }
    return [
      [financeMonth, 'Revenue', currency, (p.revenue / 100).toFixed(2)],
      [financeMonth, 'Expenses', currency, (p.expenses / 100).toFixed(2)],
      [financeMonth, 'Profit', currency, (p.profit / 100).toFixed(2)],
      [year, 'Revenue', currency, (y.revenue / 100).toFixed(2)],
      [year, 'Expenses', currency, (y.expenses / 100).toFixed(2)],
      [year, 'Profit', currency, (y.profit / 100).toFixed(2)],
    ];
  }
  return {
    loadOfficeFinance,
    paymentsView,
    paymentRegisterRows,
    paymentDialog,
    voucherDialog,
    payrollDialog,
    invoiceDialog,
    budgetDialog,
    financeRows,
  };
}
