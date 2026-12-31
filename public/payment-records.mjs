// A receipt is money explicitly recorded as received, not an application status,
// a request, a draft amount or a deposit reported in an imported workbook.
// Do not mutate or migrate records: both views read the same authorised register.
const positiveAmount=value=>{
 if(typeof value!=='number'&&typeof value!=='string')return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>0?n:null;
};
export function isConfirmedReceipt(p){
 return p?.status==='Recorded'&&positiveAmount(p.amount)!==null&&
  typeof p.paidDate==='string'&&p.paidDate.trim()!==''&&Number.isFinite(Date.parse(p.paidDate));
}
export const paymentSection=p=>isConfirmedReceipt(p)?'register':'pending';
export function reportedPaymentAmount(p){
 const amount=positiveAmount(p?.amount);
 if(amount!==null)return {amount,currency:p.currency||'',source:'Request'};
 const reported=positiveAmount(p?.depositWorkbook?.reportedDepositGBP);
 return reported===null?null:{amount:reported,currency:'GBP',source:'Workbook'};
}
