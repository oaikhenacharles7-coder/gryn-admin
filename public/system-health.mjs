const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={healthy:'Healthy',warning:'Needs attention',unavailable:'Unavailable',not_configured:'Not configured',configured:'Configured · not live-tested',disabled:'Disabled'};
const time=x=>Number.isFinite(x)&&x>0?new Date(x).toLocaleString('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})+' WAT':'Not recorded';
export function centralHealthMarkup(){
 return '<section class="panel" id="centralSystemHealth"><h2>Central System Health Centre</h2><p>Read-only checks of CRM services. No student or staff records are changed, and no provider calls are made.</p><button type="button" class="secondary" data-system-health-refresh>Check system status</button><div data-system-health-result role="status" aria-live="polite"><p>Check current system status to view service results.</p></div></section>';
}
export function healthResults(data){
 if(!Array.isArray(data?.services)||!data.services.length||!Number.isFinite(data.checkedAt))throw Error('Unexpected status response');
 return '<p><strong>Checked '+esc(time(data.checkedAt))+'</strong> · Workspace revision '+esc(data.workspaceRevision)+'</p><div style="overflow:auto"><table><thead><tr><th scope="col">Service</th><th scope="col">Status</th><th scope="col">Details</th><th scope="col">Latest evidence</th></tr></thead><tbody>'+data.services.map(s=>'<tr><th scope="row">'+esc(s.label)+'</th><td><strong>'+esc(labels[s.status]||'Unknown')+'</strong></td><td>'+esc(s.detail)+'</td><td>'+esc(time(s.checkedAt))+'</td></tr>').join('')+'</tbody></table></div>';
}
let running=false;
export async function refreshSystemHealth(button,send=fetch){
 const panel=button?.closest('#centralSystemHealth'),result=panel?.querySelector('[data-system-health-result]');
 if(!result||running)return;
 running=true;button.disabled=true;result.textContent='Checking system services…';
 try{
  const r=await send('/api/gryn/system-health',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Object.assign(Error('Unavailable'),{status:r.status});
  const data=await r.json();if(panel.isConnected)result.innerHTML=healthResults(data);
 }catch(e){if(panel.isConnected)result.textContent=e.status===401||e.status===403?'Your session does not have access to system health. Sign in with an Owner or Operations account.':'System status could not be checked. No change was made. Try again.';}
 finally{running=false;button.disabled=false;}
}
