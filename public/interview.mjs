const [id,token]=location.hash.slice(1).split('.');
const join=document.querySelector('#join'), status=document.querySelector('#status');
async function request(event) {
  const response=await fetch('/api/gryn/guest-interview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,token,event})});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'The interview could not be opened.');
  return result;
}
join.onclick=async()=>{
  join.disabled=true;
  try{
    const access=await request('access');
    if(!window.JitsiMeetExternalAPI)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://8x8.vc/'+access.appId+'/external_api.js';script.onload=resolve;script.onerror=()=>reject(Error('The video provider could not load.'));document.head.append(script);
    });
    const api=new window.JitsiMeetExternalAPI(access.domain,{roomName:access.roomName,jwt:access.jwt,parentNode:document.querySelector('#room'),height:600,width:'100%'});
    api.addListener('videoConferenceJoined',()=>request('joined').catch(e=>status.textContent=e.message));
    api.addListener('videoConferenceLeft',()=>{request('left').catch(e=>status.textContent=e.message);api.dispose();join.disabled=false;status.textContent='You left the interview.';});
  }catch(e){status.textContent=e.message;join.disabled=false;}
};
