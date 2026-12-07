import { useRef, useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragOverEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, Plus, GripVertical } from 'lucide-react';
import type { Task, TaskStatus } from './types';

const statuses:TaskStatus[]=['todo','in-progress','review','done','canceled'];
const names:Record<TaskStatus,string>={todo:'To do','in-progress':'In progress',review:'On review',done:'Done',canceled:'Canceled'};
const short=(value?:string)=>value?new Date(`${value}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric'}):'';
const collision:CollisionDetection=args=>{
 const hits=pointerWithin(args);const cards=hits.filter(hit=>!String(hit.id).startsWith('column:'));
 return cards.length?cards:hits.length?hits:args.pointerCoordinates?rectIntersection(args):closestCorners(args);
};
function Column({status,children,count,onCreate}:{status:TaskStatus;children:ReactNode;count:number;onCreate:()=>void}){
 const {setNodeRef,isOver}=useDroppable({id:`column:${status}`,data:{status}});
 return <section ref={setNodeRef} data-status={status} className={`kanban-column${isOver?' kanban-drop-target':''}`}><h2><span className={`status-dot task-${status}`}/>{names[status]}<small>{count}</small></h2>{children}<button className="kanban-add" onClick={onCreate}><Plus size={16}/>Add task</button></section>;
}
function TaskCard({task,onEdit,onStatus,suppressClick,insertion}:{task:Task;onEdit:()=>void;onStatus:(status:TaskStatus)=>void;suppressClick:()=>boolean;insertion?:'before'|'after'}){
 const {setNodeRef,attributes,listeners,transform,transition,isDragging}=useSortable({id:task.id,data:{status:task.status}});
 const previous=task.status==='done'?'review':task.status==='review'?'in-progress':'todo';
 const next=task.status==='todo'?'in-progress':task.status==='in-progress'?'review':task.status==='review'?'done':'todo';
 return <article ref={setNodeRef} {...attributes} role="group" data-task-id={task.id} data-completed={task.status==='done'} className={`kanban-item${isDragging?' kanban-dragging':''}${insertion?' kanban-drop-'+insertion:''}`} style={{transform:CSS.Transform.toString(transform),transition}} onPointerDown={event=>{if(!(event.target as HTMLElement).closest('.kanban-status-actions'))listeners?.onPointerDown?.(event);}} onDragStart={event=>event.preventDefault()} onKeyDown={event=>listeners?.onKeyDown?.(event)} onClickCapture={event=>{if(suppressClick()){event.preventDefault();event.stopPropagation();}}} onClick={event=>{if(!(event.target as HTMLElement).closest('button'))onEdit();}}>
  <button className="kanban-drag-handle" aria-label={`Drag task: ${task.title}`} data-tooltip="Drag this grip to move the task to another column or reorder it" aria-describedby="kanban-drag-hint" onClick={event=>event.stopPropagation()}><GripVertical size={16}/></button><button className="kanban-title" data-tooltip={task.title} onClick={onEdit}>{task.title}</button><p data-tooltip={task.description||undefined}>{task.description||'No description'}</p><div className="kanban-priority"><span className={`priority-pill pri-${task.priority}`}>{task.priority}</span></div><div className="kanban-footer"><span className="task-date-range" data-tooltip={`${task.startDate?`Start: ${task.startDate}${task.startTime?` ${task.startTime}`:''} · `:''}Due: ${task.dueDate?`${task.dueDate}${task.dueTime?` ${task.dueTime}`:''}`:'No due date'}`}>{task.startDate?`${short(task.startDate)} → `:''}{short(task.dueDate)||'No due date'}</span><div className="kanban-status-actions"><button data-tooltip="Go back" aria-label={`Go back: ${task.title}`} disabled={task.status==='todo'} onClick={()=>onStatus(previous)}><ChevronLeft size={17}/></button><button data-tooltip="Advance status" aria-label={`Advance status: ${task.title}`} onClick={()=>onStatus(next)}><ChevronRight size={17}/></button></div></div>
 </article>;
}
export function KanbanBoard({tasks,onCreate,onEdit,onStatus,onMove}:{tasks:Task[];onCreate:()=>void;onEdit:(id:string)=>void;onStatus:(id:string,status:TaskStatus)=>void;onMove:(id:string,status:TaskStatus,beforeId?:string|null)=>void}){
 const [active,setActive]=useState<string|null>(null),[insertion,setInsertion]=useState<{id:string;side:'before'|'after'}|null>(null);
 const suppressUntil=useRef(0),activeRef=useRef(false);
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{delay:300,tolerance:18},bypassActivationConstraint:({event})=>!!(event.target as HTMLElement).closest('.kanban-drag-handle')}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 function side(event:DragOverEvent|DragEndEvent){const rect=event.active.rect.current.translated;return rect&&event.over&&rect.top+rect.height/2>event.over.rect.top+event.over.rect.height/2?'after':'before';}
 function finish(){activeRef.current=false;suppressUntil.current=Date.now()+350;setActive(null);setInsertion(null);}
 return <DndContext sensors={sensors} collisionDetection={collision} onDragStart={event=>{activeRef.current=true;setActive(String(event.active.id));}} onDragOver={event=>setInsertion(event.over&&!String(event.over.id).startsWith('column:')?{id:String(event.over.id),side:side(event)}:null)} onDragCancel={finish} onDragEnd={event=>{
  const id=String(event.active.id),over=event.over;
  if(over&&String(over.id)!==id){const target=tasks.find(task=>task.id===String(over.id));const status=target?.status??String(over.id).replace('column:','') as TaskStatus;
   if(statuses.includes(status)){const siblings=tasks.filter(task=>task.id!==id&&task.status===status),index=target?siblings.findIndex(task=>task.id===target.id):-1;const beforeId=target?(side(event)==='before'?target.id:siblings[index+1]?.id):null;onMove(id,status,beforeId);}}
  finish();
 }}><p id="kanban-drag-hint" className="kanban-drag-hint"><GripVertical size={15} aria-hidden="true"/>Sorted by priority, then due date. Drag by the grip to change status; matching priority and due dates can be reordered.</p><div className={`task-kanban${active?' is-dragging':''}`}>{statuses.map(status=>{const items=tasks.filter(task=>task.status===status);return <Column key={status} status={status} count={items.length} onCreate={onCreate}><SortableContext items={items.map(task=>task.id)} strategy={verticalListSortingStrategy}>{items.map(task=><TaskCard key={task.id} task={task} onEdit={()=>onEdit(task.id)} onStatus={status=>onStatus(task.id,status)} suppressClick={()=>activeRef.current||Date.now()<suppressUntil.current} insertion={insertion?.id===task.id?insertion.side:undefined}/>)}</SortableContext></Column>;})}</div><DragOverlay dropAnimation={null}>{active?<div className="kanban-sort-overlay">{tasks.find(task=>task.id===active)?.title}</div>:null}</DragOverlay></DndContext>;
}
