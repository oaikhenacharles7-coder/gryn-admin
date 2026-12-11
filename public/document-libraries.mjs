// Document processing is optional during startup. Share one download per library.
const files={PDFLib:'pdf-lib.min.js',JSZip:'jszip.min.js',docx:'docx.js'};
const pending=new Map();
export async function documentLibrary(name){
 if(!Object.prototype.hasOwnProperty.call(files,name))throw Error('Unknown document format.');
 if(globalThis[name])return globalThis[name];
 if(!pending.has(name)){
  const script=document.createElement('script');
  script.src='/vendor/'+files[name];
  const task=new Promise((resolve,reject)=>{
   const fail=()=>{script.remove();reject(Error('The document tool could not load. Check your connection and try again.'));};
   script.onload=()=>globalThis[name]?resolve(globalThis[name]):fail();
   script.onerror=fail;
   document.head.append(script);
  });
  pending.set(name,task);
  task.catch(()=>pending.delete(name));
 }
 return pending.get(name);
}
