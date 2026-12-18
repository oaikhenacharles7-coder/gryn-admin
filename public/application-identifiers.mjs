// Server-owned display references are separate from the immutable internal key.
const validReference=app=>typeof app?.applicationReference==='string'&&/^GII-\d{6,}$/.test(app.applicationReference)?app.applicationReference:'';
export function applicationReference(app){
 return validReference(app)||'Pending reference';
}
export function applicationSearchTerms(app){
 return [app?.id,validReference(app),app?.universityStudentId].filter(x=>typeof x==='string'&&x.length);
}
export function studentIdLabel(app){
 if(app?.studentIdCapture?.status==='review')return app.universityStudentId?app.universityStudentId+' (needs review)':'Needs review';
 if(app?.universityStudentId)return app.universityStudentId;
 return 'Awaiting offer';
}
