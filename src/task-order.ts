import type {Task} from './types';
const rank={high:0,medium:1,low:2};
/** Stable sorting preserves manual order for tasks with identical urgency. */
export function compareTaskUrgency(a:Pick<Task,'priority'|'dueDate'|'dueTime'>,b:Pick<Task,'priority'|'dueDate'|'dueTime'>){
 const priority=rank[a.priority]-rank[b.priority];
 if(priority)return priority;
 if(!a.dueDate||!b.dueDate)return a.dueDate?-1:b.dueDate?1:0;
 return a.dueDate.localeCompare(b.dueDate)||(a.dueTime||'23:59').localeCompare(b.dueTime||'23:59');
}
