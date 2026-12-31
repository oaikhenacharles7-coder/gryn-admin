import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = name => readFileSync(new URL('../public/'+name, import.meta.url),'utf8');

test('dashboard reports, team, admissions and executive panels have stable identities and the work queue participates', () => {
 assert.match(source('dashboard-page.mjs'), /data-dashboard-section="reports"/);
 assert.match(source('dashboard-page.mjs'), /data-dashboard-section="team:/);
 assert.match(source('admissions-overview.mjs'), /data-dashboard-section="stage:/);
 assert.match(source('admissions-overview.mjs'), /data-dashboard-section="period-submissions"/);
 assert.match(source('admissions-overview.mjs'), /data-dashboard-section="attention:/);
 assert.match(source('executive-dashboard.mjs'), /data-dashboard-section="executive:/);
 assert.match(source('portal.mjs'), /queue\.dataset\.dashboardSection = 'work-queue'/);
});
test('all dashboard render cycles snapshot and restore the preference and scroll position', () => {
 const portal = source('portal.mjs');
 assert.match(portal,/dashboardView\.beforeRender\(/);
 assert.match(portal,/dashboardView\.afterRender\(/);
});

import {createDashboardViewState} from '../public/dashboard-view-state.mjs';
import {dashboardPage} from '../public/dashboard-page.mjs';
import {migrate,who} from '../public/enterprise.mjs';
import {freshState} from '../public/workflow.mjs';
import {lagosDay} from '../public/dashboard-summary.mjs';

test('every rendered dashboard details section has a unique stable key for all six roles',()=>{
 const state=migrate(freshState());
 Object.assign(state,{referrals:[],audit:[],notices:[],settings:{},visas:[],payments:[],tasks:[],issues:[]});
 for(const actor of ['demo-owner','demo-ops','demo-rm','staff-1','demo-marketing','demo-hr']){
  for(const focus of [true,false]){
   const html=dashboardPage({state,actor,dashboardPeriod:'month',dashboardDate:lagosDay(),addon:{tasksPanel:()=>''},ops:{newsPanel:()=>''},me:()=>who(state,actor),isLeadership:()=>['demo-owner','demo-ops'].includes(actor),isHR:()=>actor==='demo-hr',leadTable:()=>'',myNotices:()=>[],staffName:()=>'',focus,queue:true});
   const tags=[...html.matchAll(/<details\b[^>]*>/g)].map(m=>m[0]);
   const keys=tags.map(tag=>tag.match(/data-dashboard-section="([^"]+)"/)?.[1]);
   assert(keys.every(Boolean),actor+' focus='+focus);
   assert.equal(new Set(keys).size,keys.length);
  }
 }
});
function fixture({blockStorage=false}={}){
 const values=new Map(), document={activeElement:null}; let nodes=[], onToggle;
 const root={ownerDocument:document,querySelectorAll:()=>nodes,contains:n=>nodes.includes(n),addEventListener:(name,fn,capture)=>{assert.equal(name,'toggle');assert.equal(capture,true);onToggle=fn;}};
 const viewport={scrollX:0,scrollY:0,scrollTo({left,top}){this.scrollX=left;this.scrollY=top;},get localStorage(){if(blockStorage)throw Error('blocked');return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};}};
 function replace(keys){
  document.activeElement=null; viewport.scrollX=viewport.scrollY=0;
  nodes=keys.map(key=>{
   const summary={focus(options){assert.equal(options.preventScroll,true);document.activeElement=summary;}};
   return {dataset:{dashboardSection:key},open:false,matches:()=>true,summary,querySelector:()=>summary};
  });
 }
 const node=key=>nodes.find(n=>n.dataset.dashboardSection===key);
 function toggle(key,open){node(key).open=open;onToggle({target:node(key)});}
 return {root,viewport,values,replace,node,toggle};
}
test('nested sections and manual collapse survive repeated rebuilds, reorder, scroll and focus',()=>{
 const f=fixture(), view=createDashboardViewState(f.root,f.viewport), keys=['reports','stage:Submitted','stage:Offers','attention:Ready to submit','work-queue'];
 const rebuild=(next=keys)=>{const snap=view.beforeRender('staff-a','dashboard');f.replace(next);view.afterRender('staff-a','dashboard',snap);};
 rebuild(); f.toggle('reports',true); f.toggle('stage:Submitted',true);f.toggle('work-queue',true);
 f.node('stage:Submitted').summary.focus({preventScroll:true}); f.viewport.scrollX=25;f.viewport.scrollY=725;
 for(let i=0;i<4;i++){
  rebuild(['attention:New',...keys.slice().reverse()]);
  assert(f.node('reports').open);assert(f.node('stage:Submitted').open);assert(f.node('work-queue').open);
  assert(!f.node('stage:Offers').open);assert(!f.node('attention:New').open);
  assert.equal(f.viewport.scrollX,25);assert.equal(f.viewport.scrollY,725);
  assert.equal(f.root.ownerDocument.activeElement,f.node('stage:Submitted').summary);
 }
 f.toggle('reports',false);rebuild();assert(!f.node('reports').open);
});
test('preferences survive navigation and fresh instances without crossing accounts',()=>{
 const f=fixture(), view=createDashboardViewState(f.root,f.viewport);
 const render=(account,route='dashboard',instance=view)=>{
  const snap=instance.beforeRender(account,route);f.replace(route==='dashboard'?['reports','stage:Submitted']:[]);instance.afterRender(account,route,snap);
 };
 render('staff-a');f.toggle('reports',true);render('staff-a','leads');render('staff-a');assert(f.node('reports').open);
 render('staff-b');assert(!f.node('reports').open);f.toggle('stage:Submitted',true);
 render('staff-a');assert(f.node('reports').open);assert(!f.node('stage:Submitted').open);
 render('staff-b','dashboard',createDashboardViewState(f.root,f.viewport));assert(!f.node('reports').open);assert(f.node('stage:Submitted').open);
});
test('disabled browser storage does not break rendering or in-tab expansion preferences',()=>{
 const f=fixture({blockStorage:true}),view=createDashboardViewState(f.root,f.viewport);
 f.replace(['reports']);view.afterRender('staff-a','dashboard',null);f.toggle('reports',true);
 const snap=view.beforeRender('staff-a','dashboard');f.replace(['reports']);view.afterRender('staff-a','dashboard',snap);
 assert(f.node('reports').open);
});
