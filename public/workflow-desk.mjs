const labels={all:'All',overdue:'Overdue',today:'Today',soon:'Next 3 days',unscheduled:'Needs a date'};
function el(tag,text,css){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(css)node.className=css;
  return node;
}
function button(label,fn,disabled=false){
  const b=el('button',label,'secondary smallbtn');
  b.type='button';
  b.disabled=disabled;
  b.onclick=fn;
  return b;
}
export function mountQueue(host,{actor,openStudent,openFollowups,go}){
  let sequence=0;
  async function load(filter='all',offset=0){
    const ticket=++sequence;
    const current=()=>host.isConnected&&ticket===sequence;
    const status=el('p','Checking saved work…');
    status.setAttribute('role','status');
    host.replaceChildren(status);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    try{
      const res=await fetch('/api/gryn/workflow?filter='+filter+'&offset='+offset,{cache:'no-store',signal:controller.signal});
      if(!res.ok)throw Error();
      const data=await res.json();
      if(!current())return;
      if(data.actor!==actor)throw Error();
      const total=data.counts[filter];
      if(offset>=total&&offset>0)return load(filter);
      status.textContent='Saved work · '+data.today+' · Lagos time. Internal reviews are staff reminders only.';
      const controls=el('div','','inline-actions');
      controls.style.flexWrap='wrap';
      for(const [key,label] of Object.entries(labels)){
        const b=button(label+' ('+data.counts[key]+')',()=>load(key));
        b.setAttribute('aria-pressed',String(key===filter));
        if(key===filter)b.className='primary smallbtn';
        controls.append(b);
      }
      controls.append(button('Refresh',()=>load(filter,offset)));
      host.append(controls);
      if(!total)host.append(el('p','No work in this view.'));
      for(const item of data.items){
        const row=el('article');
        row.style.cssText='padding:12px 0;border-bottom:1px solid currentColor;overflow-wrap:anywhere';
        row.append(el('strong',item.title+' · '+item.name));
        row.append(el('div',[item.school,item.owner].filter(Boolean).join(' · ')));
        row.append(el('p',[labels[item.bucket],item.due,item.basis,item.escalation&&item.escalation+' review'].filter(Boolean).join(' · ')));
        const actions=el('div','','inline-actions');
        if(item.leadId&&item.route!=='payments')actions.append(button('Student 360°',()=>openStudent(item.leadId)));
        if(item.route==='applications')actions.append(button('Follow-ups',()=>openFollowups(item.leadId,item.id)));
        actions.style.flexWrap='wrap';
        const destination={payments:'Payments',visa:'Visa',applications:'Applications',leads:'Leads',tasks:'Tasks'};
        actions.append(button('Open '+destination[item.route],()=>go(item.route)));
        row.append(actions);
        host.append(row);
      }
      if(total>25){
        const nav=el('div','','inline-actions');
        nav.append(button('Previous',()=>load(filter,offset-25),offset===0),
          el('span',(offset+1)+'–'+(offset+data.items.length)+' of '+total),
          button('Next',()=>load(filter,offset+25),offset+data.items.length>=total));
        host.append(nav);
      }
    }catch{
      if(!current())return;
      status.textContent='Work queue unavailable. You can still use the registers.';
      host.replaceChildren(status,button('Retry',()=>load(filter,offset)));
    }finally{
      clearTimeout(timer);
    }
  }
  load();
}
