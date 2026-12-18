// The underlying application key is already unique and immutable, including historical imports.
// Deriving the reference means old records do not need a migration or sequence allocation.
export function applicationReference(app){
 return typeof app?.id==='string'&&app.id?'GI-APP-'+app.id:'';
}
export function applicationSearchTerms(app){
 return [app?.id,applicationReference(app),app?.universityStudentId].filter(x=>typeof x==='string'&&x.length);
}
export function studentIdLabel(app){
 if(app?.studentIdCapture?.status==='review')return app.universityStudentId?app.universityStudentId+' (needs review)':'Needs review';
 if(app?.universityStudentId)return app.universityStudentId;
 return 'Awaiting offer';
}
