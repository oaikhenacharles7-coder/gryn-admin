// Synthetic inbox used only by the isolated preview gateway.
const checklist = 'Example College\nOffer checklist\n\n1. Confirm the programme and intake.\n2. Check the academic documents.\n3. Record the follow-up due date.';
const attachment = {
  name:'Offer checklist.txt', size:Buffer.byteLength(checklist), preview:'text/plain',
  data:Buffer.from(checklist).toString('base64'),
};
const mail = [
  {
    uid:'1', name:'Example College Admissions', from:'admissions@example.test',
    subject:'Conditional offer for sample application',
    text:'The sample offer is ready to review. Please check the outstanding documents in the application record.'
  },
  {
    uid:'2', name:'Example University Finance', from:'finance@example.test',
    subject:'Deposit deadline for January intake',
    text:'Please confirm the sample deposit deadline in the admissions register before the next intake review.'
  },
  {
    uid:'3', name:'Example CAS Team', from:'cas@example.test',
    subject:'CAS document checklist',
    text:'The sample CAS checklist is ready. Open the application to review the current documents.'
  },
].map((message, index) => ({
  ...message, uidValidity:'1', seen:index===2, starred:false, attachments:index===0?[attachment]:[],
  replyTo:message.from, recipients:['preview@example.test','case-team@example.test'],
  cc:'case-team@example.test', to:'preview@example.test', date:`2026-12-11T0${9-index}:00:00Z`,
}));

module.exports = function sampleMail(req,res,route,params) {
  if (req.method === 'GET' && route.endsWith('/status')) {
    return res.json({connected:true,networkEnabled:true,email:'preview@example.test',canManage:false,attachmentsEnabled:true,sampleMessages:mail});
  }
  if (req.method === 'GET' && route.endsWith('/inbox')) {
    const folder = params.get('folder') || 'inbox';
    const query = (params.get('q') || '').trim().toLowerCase();
    const messages = folder !== 'inbox' ? [] : mail.filter(m =>
      !query || [m.name,m.from,m.subject].join(' ').toLowerCase().includes(query) ||
      (query === 'is:unread' && !m.seen) || (query === 'is:read' && m.seen));
    return res.json({folder,messages,before:null});
  }
  if (req.method === 'GET' && route.endsWith('/message')) {
    const item = mail.find(m => params.get('folder') === 'inbox' && m.uid === params.get('uid'));
    return item ? res.json(item) : res.status(404).json({error:'Sample message not found.'});
  }
  if (req.method === 'POST' && route.endsWith('/action') && req.body?.action === 'read') {
    return res.json({ok:true});
  }
  return res.status(403).json({error:'This is a read-only sample mailbox.'});
};
