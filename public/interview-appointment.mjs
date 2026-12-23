// Appointments use Lagos wall time, independent of device timezone.
export function appointmentUTC(value){
 if(!value)return undefined;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Choose a date and time in Lagos time.');
 const ms=Date.parse(value+':00+01:00');
 if(!Number.isFinite(ms)||new Date(ms+3600000).toISOString().slice(0,16)!==value)throw Error('Choose a valid appointment date.');
 return new Date(ms).toISOString();
}
export const lagosInput=value=>value&&Number.isFinite(Date.parse(value))?new Date(Date.parse(value)+3600000).toISOString().slice(0,16):'';
export const appointmentLabel=value=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' (Lagos time)':'';
export function installAppointmentControls({form,cancel,getMeeting,action,refresh,status,afterCancel}){
 let version,edited=false,busy=false;
 form.addEventListener('input',()=>{if(!edited)version=getMeeting()?.scheduleVersion;edited=true;});
 function render(m){
  form.hidden=!m?.canReschedule;cancel.hidden=!m?.canCancelAppointment;
  if(!edited&&!busy){version=m?.scheduleVersion;form.elements.scheduledAt.value=lagosInput(m?.scheduledAt);}
  form.querySelector('button').disabled=cancel.disabled=busy;
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!getMeeting()?.canReschedule)return;
  busy=true;render(getMeeting());
  try{const scheduledAt=appointmentUTC(form.elements.scheduledAt.value);if(!scheduledAt)throw Error('Choose the new appointment time.');
   await action('meetingInterviewReschedule',{scheduledAt,scheduleVersion:version});edited=false;await refresh();status('Appointment rescheduled.');
  }catch(err){status(err.message);edited=false;await refresh();}finally{busy=false;render(getMeeting());}
 });
 cancel.addEventListener('click',async()=>{
  if(busy||!getMeeting()?.canCancelAppointment||!confirm('Cancel this appointment? No completed interview report will be generated.'))return;
  busy=true;render(getMeeting());
  try{await action('meetingInterviewCancel',{scheduleVersion:getMeeting().scheduleVersion});edited=false;afterCancel();}catch(err){status(err.message);await refresh();}finally{busy=false;render(getMeeting());}
 });
 return render;
}
