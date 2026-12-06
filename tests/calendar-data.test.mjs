import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=ts.transpile(fs.readFileSync(new URL('../src/calendar-data.ts',import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext});
const {calendarEntries,weekSegments}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const entries=calendarEntries([{id:'range',title:'Task',startDate:'2026-12-07',dueDate:'2026-12-09',startTime:'09:00',dueTime:'17:00'},{id:'legacy',title:'Legacy',dueDate:'2026-12-08'},{id:'unscheduled',title:'No date',dueDate:''}],[{id:'event',title:'Across weeks',date:'2026-12-12',endDate:'2026-12-14',start:'10:00',end:'11:00',category:'Personal'},{id:'old-event',title:'Old event',date:'2026-12-08',start:'12:00',category:'Personal'}]);
assert.equal(entries.length,4);
assert.equal(entries.find(e=>e.id==='range').endDate,'2026-12-09');
assert.equal(entries.find(e=>e.id==='legacy').date,'2026-12-08');
assert.equal(entries.find(e=>e.id==='old-event').endDate,'2026-12-08');
const days=Array.from({length:7},(_,i)=>`2026-12-${String(6+i).padStart(2,'0')}`);
const segments=weekSegments(entries,days);
assert.equal(segments.find(s=>s.entry.id==='range').last-segments.find(s=>s.entry.id==='range').first,2);
assert.equal(segments.find(s=>s.entry.id==='event').continuesAfter,true);
const next=weekSegments(entries,Array.from({length:7},(_,i)=>`2026-12-${13+i}`));
assert.equal(next[0].continuesBefore,true);
assert.equal(next[0].last,1);
for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){const a=segments[i],b=segments[j];if(a.first<=b.last&&b.first<=a.last)assert.notEqual(a.lane,b.lane);}
console.log('PASS task/event ranges, legacy dates, week wrapping and collision-free lanes.');
