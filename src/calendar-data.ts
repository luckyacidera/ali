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
