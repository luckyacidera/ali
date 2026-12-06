import {calendarEntries,weekSegments,type CalendarEntry} from './calendar-data';
import type {CalendarEvent,Task} from './types';
const stamp=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export function CalendarMonth({cells,month,tasks,events,onDay,onAdd,onOpen}:{cells:Date[];month:number;tasks:Task[];events:CalendarEvent[];onDay:(date:Date)=>void;onAdd:(date:string)=>void;onOpen:(entry:CalendarEntry)=>void}){
 const entries=calendarEntries(tasks,events);
 return <div className="cal-month-cells">{Array.from({length:6},(_,index)=>{
  const days=cells.slice(index*7,index*7+7),segments=weekSegments(entries,days.map(stamp));
  const lanes=Math.max(2,...segments.map(segment=>segment.lane+1));
  return <div className="cal-month-week" key={stamp(days[0])} style={{gridTemplateRows:`38px repeat(${lanes},28px) minmax(12px,1fr)`}}>
   {days.map((day,column)=><div key={stamp(day)} className={`cal-cell${day.getMonth()!==month?' outside':''}`} style={{gridColumn:column+1,gridRow:`1 / ${lanes+3}`}}><button className={stamp(day)===stamp(new Date())?'today':''} onClick={()=>onDay(day)}>{day.getDate()}</button><button className="cal-cell-add" title="Add event" aria-label={`Add event on ${stamp(day)}`} onClick={()=>onAdd(stamp(day))}>+</button></div>)}
   {segments.map(({entry,first,last,lane,continuesBefore,continuesAfter})=><button key={entry.kind+entry.id} className={`event-chip calendar-span event-${entry.category.toLowerCase()}${continuesBefore?' continues-before':''}${continuesAfter?' continues-after':''}`} style={{gridColumn:`${first+1} / ${last+2}`,gridRow:lane+2}} onClick={()=>onOpen(entry)} title={`${entry.title} · ${entry.date}${entry.endDate!==entry.date?' – '+entry.endDate:''}`} data-entry-id={entry.id} data-kind={entry.kind} data-span={last-first+1}>{continuesBefore?'← ':''}{entry.start&&<time>{entry.start} </time>}{entry.title}{continuesAfter?' →':''}</button>)}
  </div>;
 })}</div>;
}
