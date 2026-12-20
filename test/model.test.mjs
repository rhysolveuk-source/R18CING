import test from 'node:test';
import assert from 'node:assert/strict';
import {num,secs,lap,benchmark,currentWeek,nextRace,cleanRace,irRace,dateValue,ordered} from '../public/model.js';
test('numeric blanks and lap conversion',()=>{
 assert.equal(num(''),null); assert.equal(num('0'),0); assert.equal(secs('1:28.100'),88.100);assert.equal(lap(88.100),'1:28.100');assert.equal(lap(59.9999),'1:00.000');assert.equal(lap(-1),'—');
});
test('readiness compares actual best and target; missing values stay unknown',()=>{
 const x=benchmark({'Practice best':'1:29.001','Race best (clean)':'1:28.100','Garage 61 lap (type it)':'1:28.150'});
 assert.equal(x.label,'Target met');assert.ok(Math.abs(x.delta+.050)<.000001);assert.equal(benchmark({'Garage 61 lap (type it)':'1:28.150'}).delta,null);
});
test('UK race week crosses New Year and recurrence respects odd/even hour',()=>{
 const data=[{Week:'1','Dates (UK)':'15 Dec to 21 Dec'},{Week:'3','Dates (UK)':'29 Dec to 4 Jan'}];assert.equal(currentWeek(data,new Date('2027-01-01T15:00:00Z')),'3');
 assert.deepEqual(nextRace('Races every 2 hours at :15 past (odd hours, e.g. 19:15)',new Date('2026-12-20T18:30:00Z')),{minutes:45,time:'19:15'});
 assert.deepEqual(nextRace('Races every hour at :45 past',new Date('2026-12-20T18:30:00Z')),{minutes:15,time:'18:45'});
 assert.equal(nextRace('Friday at 19 GMT',new Date()),null);
});
test('ratings exclude AI and LMU; parse British dates',()=>{
 const r={'Session type':'Race',Official:'TRUE','AI session':'FALSE',Sim:'iRacing',Category:'SportsCar'};
 assert.equal(cleanRace(r),true);assert.equal(irRace({...r,Sim:'LMU'}),false);assert.equal(irRace({...r,'AI session':'TRUE'}),false);
 assert.equal(dateValue('20/12/2026'),Date.UTC(2026,11,20));assert.equal(ordered([{Date:'20/12/2026'},{Date:'19/12/2026'}])[0].Date,'20/12/2026');
});
