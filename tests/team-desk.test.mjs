import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCalendar} from '../public/team-desk.mjs';
import {presenceLabel} from '../public/staff-monitor.mjs';

test('calendar import accepts Excel CSV, commas in quoted titles and leap dates', () => {
  assert.deepEqual(parseCalendar('\uFEFFDate,Title\r\n2028-02-29,"Staff, agents and partners"\r\n'),
    [{date:'2028-02-29',title:'Staff, agents and partners'}]);
  assert.throws(()=>parseCalendar('Date,Title\n2027-02-29,Staff meeting'));
  assert.throws(()=>parseCalendar('Date,Title\n2027-01-01,"Open'));
  assert.throws(()=>parseCalendar('Date,Title\n2027-02-01,Meeting,extra field'));
});

test('an away session takes priority over recent activity and ends at expiry', () => {
  const s={staff:[{id:'u'}],loginStarts:{u:1},timerEnds:{u:50000},away:{u:{since:10}},
    presence:{u:{at:new Date(10).toISOString()}}};
  assert.equal(presenceLabel(s,'u',20),'Away');
  assert.equal(presenceLabel(s,'u',50000),'Offline');
  delete s.away.u;
  assert.equal(presenceLabel(s,'u',20),'Active');
});
