// Keep actionable message and compliance alerts visible even after sign-in.
// Existing unrelated historic notifications stay in the notification centre.
export function priorityPopup(n){
 return n.route==='chat'||n.route==='compliance'||['message','chat','query','compliance'].includes(n.kind)||
  (['applications','visa'].includes(n.route)&&['assignment','followup','status'].includes(n.kind));
}
export function initialSeen(list){return new Set(list.filter(n=>n.read||!priorityPopup(n)).map(n=>n.id));}
export function nextPopups(list,seen,slots){
 return list.filter(n=>!n.read&&!seen.has(n.id)).sort((a,b)=>Number(priorityPopup(b))-Number(priorityPopup(a))||Date.parse(a.at)-Date.parse(b.at)).slice(0,Math.max(0,slots));
}
export const popupDuration=n=>priorityPopup(n)?15000:5000;
