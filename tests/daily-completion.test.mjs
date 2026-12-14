import test from 'node:test';
import assert from 'node:assert/strict';
import { peopleViews } from '../public/people-views.mjs';
import { taskDay } from '../public/enterprise.mjs';
import { changesBetween, applyChanges } from '../public/state-sync.mjs';

const staff = [{id:'a'}, {id:'b', managerId:'a'}, {id:'c'}];
function lists(state, leadership = false) {
  const view = peopleViews({state, actor:'a', isLeadership:()=>leadership, staffName:id=>id});
  const html = view.tasksView();
  const group = name => html.split('data-task-list="' + name + '">')[1].split('</section>')[0];
  return { pending:group('pending'), completed:group('completed') };
}

test('current and overdue tasks move between groups across save and reopen', () => {
  for (const day of [taskDay(), '2020-01-01']) {
    const state = {staff, tasks:[{id:'t', text:'Review offer', staffId:'a', day, done:false}]};
    const next = structuredClone(state);
    next.tasks[0].done = true;
    const saved = applyChanges(state, changesBetween(state, next));
    const {pending, completed} = lists(saved);
    assert.doesNotMatch(pending, /Review offer/);
    assert.match(completed, /Review offer/);
    assert.match(completed, /Reopen task/);
    const reopened = lists(applyChanges(saved, changesBetween(saved, state)));
    assert.match(reopened.pending, /Review offer/);
    assert.doesNotMatch(reopened.completed, /Review offer/);
  }
});

test('task history respects direct reports, leadership, and future dates', () => {
  const state = {staff, tasks:[
    {id:'team', text:'Team task', day:'2020-01-01', staffId:'b', done:true},
    {id:'other', text:'Other task', day:taskDay(), staffId:'c', done:true},
    {id:'later', text:'Future task', day:'2999-01-01', staffId:'a', done:false},
  ]};
  assert.match(lists(state).completed, /Team task/);
  assert.doesNotMatch(lists(state).completed, /Other task/);
  assert.match(lists(state, true).completed, /Other task/);
  assert.doesNotMatch(lists(state).pending, /Future task/);
});
