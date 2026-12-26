import {hasBusinessEdits} from '../public/state-sync.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {changedDraftFields,restoreDraftFields,draftQueue} from '../public/form-draft-sync.mjs';
const note=(value)=>({name:'applicationNotes',type:'textarea',value});
const f=(value)=>[{name:'applicationNotes',base:'old',value}];
test('only actual changed fields are captured, not passwords, filters, or unchanged inputs',()=>{
 const controls=[note('draft'),{name:'password',type:'password',value:'secret'},{name:'course',type:'text',value:'same'},{name:'search',type:'text',value:'filter'}];
 assert.deepEqual(changedDraftFields('app',new Map([['applicationNotes','old'],['password',''],['course','same'],['search','']]),controls),f('draft'));
});
test('restore respects newer shared records and will not overwrite them',()=>{
 const original=note('old');assert.equal(restoreDraftFields([original],f('draft')).restored.length,1);assert.equal(original.value,'draft');
 const changed=note('new shared');assert.equal(restoreDraftFields([changed],f('draft')).conflicts.length,1);assert.equal(changed.value,'new shared');
 assert.equal(restoreDraftFields([note('draft')],f('draft')).restored.length,0);
});
test('save is acknowledged only after response, and edits during a save remain pending',async()=>{
 let release,n=0;const request=async(_,body)=>{if(!body)return {revision:null,fields:[]};n++;if(n===1)await new Promise(r=>release=r);return {revision:String(n)};};
 const q=draftQueue({kind:'app',id:'a'},request);
 await q.load();q.set(f('one'));const first=q.flush();q.set(f('two'));assert.equal(q.snapshot().pending,true);
 release();await first;assert.equal(q.snapshot().pending,true);assert.deepEqual(q.snapshot().confirmed,f('one'));
 await q.flush();assert.equal(q.snapshot().pending,false);assert.deepEqual(q.snapshot().confirmed,f('two'));q.stop();
});
test('a lost response is recognised without duplicating a save, but a competing draft is not overwritten',async()=>{
 let current={revision:null,fields:[]};
 const q=draftQueue({kind:'app',id:'a'},async(_,body)=>{if(!body)return current;current={revision:'one',fields:body.fields};throw Error('lost response');});
 await q.load();q.set(f('one'));await q.flush();assert.equal(q.snapshot().pending,false);q.stop();
 const r=draftQueue({kind:'app',id:'a'},async(_,body)=>{if(!body)return current;current={revision:'other',fields:f('different')};throw Object.assign(Error('Conflict'),{status:409});});
 await r.load();r.set(f('mine'));await r.flush();assert.equal(r.snapshot().pending,true);assert.equal(r.snapshot().error.status,409);r.stop();
});

test('activity-only updates never trigger the business-save navigation safeguard',()=>{
 const old={presence:{u:{menu:'leads'}},applications:[]};
 assert.equal(hasBusinessEdits(old,{presence:{u:{menu:'visa'}},applications:[]}),false);
 assert.equal(hasBusinessEdits(old,{presence:{u:{menu:'visa'}},applications:[{id:'a',status:'In review'}]}),true);
});
