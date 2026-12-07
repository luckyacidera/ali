import type {CalendarEvent,Task} from './types';
export type CalendarEntry={id:string;kind:'event'|'task';title:string;category:string;date:string;endDate:string;start:string;end:string};
export function calendarEntries(tasks:Task[],events:CalendarEvent[]):CalendarEntry[]{
 return [...events.map(event=>({id:event.id,kind:'event' as const,title:event.title,category:event.category,date:event.date,endDate:event.endDate||event.date,start:event.start||'',end:event.end||''})),...tasks.filter(task=>task.startDate||task.dueDate).map(task=>({id:task.id,kind:'task' as const,title:task.title,category:'Task',date:task.startDate||task.dueDate,endDate:task.dueDate||task.startDate!,start:task.startTime||(task.startDate? '':task.dueTime)||'',end:task.dueTime||''}))].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
}
export function weekSegments(entries:CalendarEntry[],days:string[]){
 const lanes:boolean[][]=[];
 return entries.filter(entry=>entry.date<=days[6]&&entry.endDate>=days[0]).map(entry=>{
  const first=days.findIndex(day=>day>=entry.date),last=days.reduce((result,day,index)=>day<=entry.endDate?index:result,0);
  let lane=lanes.findIndex(row=>row.slice(first,last+1).every(used=>!used));
  if(lane===-1){lane=lanes.length;lanes.push(Array(7).fill(false));}
  for(let index=first;index<=last;index++)lanes[lane][index]=true;
  return {entry,first,last,lane,continuesBefore:entry.date<days[0],continuesAfter:entry.endDate>days[6]};
 });
}
export function compareCalendarDuration(a:CalendarEntry,b:CalendarEntry){const duration=(entry:CalendarEntry)=>Date.parse(entry.endDate+'T12:00:00Z')-Date.parse(entry.date+'T12:00:00Z');return duration(b)-duration(a)||a.date.localeCompare(b.date)||a.start.localeCompare(b.start);}
export function limitedWeekSegments(entries:CalendarEntry[],days:string[],limit=3){
 const ordered=[...entries].sort(compareCalendarDuration);
 const byDay=days.map(day=>ordered.filter(entry=>entry.date<=day&&entry.endDate>=day));
 // Reserve stable lanes for long spans, then fill daily gaps with shorter items.
 const cells:(CalendarEntry|null)[][]=days.map(()=>Array(limit).fill(null));
 for(const segment of weekSegments(ordered,days)){if(segment.lane>=limit)continue;for(let column=segment.first;column<=segment.last;column++)cells[column][segment.lane]=segment.entry;}
 for(let column=0;column<days.length;column++)for(const entry of byDay[column]){if(cells[column].some(item=>item?.id===entry.id&&item?.kind===entry.kind))continue;const lane=cells[column].findIndex(item=>!item);if(lane<0)break;cells[column][lane]=entry;}
 const segments:ReturnType<typeof weekSegments>=[];
 for(let lane=0;lane<limit;lane++)for(let column=0;column<days.length;){const entry=cells[column][lane];if(!entry){column++;continue;}const first=column;while(column+1<days.length&&cells[column+1][lane]?.id===entry.id&&cells[column+1][lane]?.kind===entry.kind)column++;const last=column;segments.push({entry,first,last,lane,continuesBefore:entry.date<days[first],continuesAfter:entry.endDate>days[last]});column++;}
 return {segments,byDay,overflow:byDay.map(items=>Math.max(0,items.length-limit))};
}
