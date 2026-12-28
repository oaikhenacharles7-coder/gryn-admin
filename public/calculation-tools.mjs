// No eval: the calculator accepts only numbers, parentheses and arithmetic.
export function calculateExpression(input){
 const s=String(input??'').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replace(/\s/g,'');
 if(!s||s.length>160||!/^[0-9.+*/()%\-]+$/.test(s))throw Error('Enter a valid calculation.');
 let i=0;
 const peek=()=>s[i],take=c=>peek()===c?(i++,true):false;
 function primary(){let n;if(take('(')){n=expr();if(!take(')'))throw Error('Close the parentheses.');}else{const m=/^(?:\d+(?:\.\d*)?|\.\d+)/.exec(s.slice(i));if(!m)throw Error('Enter a number.');i+=m[0].length;n=Number(m[0]);}while(take('%'))n/=100;return n;}
 function unary(){if(take('+'))return unary();if(take('-'))return -unary();return primary();}
 function product(){let n=unary();while(peek()==='*'||peek()==='/'){const op=s[i++],r=unary();if(op==='/'&&r===0)throw Error('Cannot divide by zero.');n=op==='*'?n*r:n/r;}return n;}
 function expr(){let n=product();while(peek()==='+'||peek()==='-'){const op=s[i++],r=product();n=op==='+'?n+r:n-r;}return n;}
 const n=expr();if(i!==s.length||!Number.isFinite(n)||Math.abs(n)>1e15)throw Error('Calculation is invalid or too large.');
 return Number(n.toPrecision(14));
}
const positive=(n,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=max;
export function referenceQuote(snapshot,base,target,now=Date.now()){
 if(base===target)return {rate:1,source:'Same currency',asOf:null};
 if(!snapshot||!Number.isFinite(snapshot.asOf)||snapshot.asOf>now+300000||snapshot.stale||now>=snapshot.expires||now-snapshot.asOf>=(snapshot.source==='ExchangeRate-API daily'?26:1)*3600000)return null;
 const a=snapshot.rates?.[base],b=snapshot.rates?.[target];
 return positive(a,1e7)&&positive(b,1e7)?{rate:b/a,source:snapshot.source,asOf:snapshot.asOf}:null;
}
export function conversionResult({amount,quote,feePercent=0,fixedFee=0}){
 const n=Number(amount),p=Number(feePercent),f=Number(fixedFee);
 if(String(amount).trim()===''||!Number.isFinite(n)||n<0||n>1e9)throw Error('Enter a valid non-negative amount.');
 if(!quote||!positive(quote.rate,1e7))throw Error('No current reference rate for this pair.');
 if(!Number.isFinite(p)||p<0||p>100||!Number.isFinite(f)||f<0||f>1e12)throw Error('Enter valid fee estimates.');
 const round=v=>Math.round((v+Number.EPSILON)*100)/100, gross=n*quote.rate,fees=gross*p/100+f;
 if(gross>1e15)throw Error('Converted amount is too large.');
 if(fees>gross+.005)throw Error('Estimated fees exceed the converted balance.');
 return {gross:round(gross),fees:round(fees),net:round(Math.max(0,gross-fees)),rate:quote.rate};
}
