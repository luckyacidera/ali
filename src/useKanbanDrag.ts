import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent } from 'react';
import type { TaskStatus } from './types';

type Target={status:TaskStatus;beforeId:string|null;cardId?:string;side?:'before'|'after'};
export function useKanbanDrag(onMove:(id:string,status:TaskStatus,beforeId?:string|null)=>void) {
  const [dragging,setDragging]=useState<string|null>(null);
  const [target,setTarget]=useState<Target|null>(null);
  const [point,setPoint]=useState({x:0,y:0});
  const cleanup=useRef<()=>void>(()=>{});
  const suppressUntil=useRef(0);
  useEffect(()=>()=>cleanup.current(),[]);
  function start(event:ReactPointerEvent<HTMLElement>,id:string) {
    if(event.button!==0||(event.target as HTMLElement).closest('.kanban-status-actions'))return;
    cleanup.current();
    const element=event.currentTarget, pointerId=event.pointerId;
    const origin={x:event.clientX,y:event.clientY};
    let active=false, destination:Target|null=null;
    const timer=window.setTimeout(()=>{
      active=true;setDragging(id);setPoint(origin);
      try {element.setPointerCapture(pointerId);} catch { /* Window listeners still track this pointer. */ }
    },450);
    function end() {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',up);
      window.removeEventListener('pointercancel',cancel);
      window.removeEventListener('keydown',key);
      window.removeEventListener('blur',cancel);
      window.removeEventListener('touchmove',touchMove);
      if(element.hasPointerCapture(pointerId))element.releasePointerCapture(pointerId);
      if(active)suppressUntil.current=Date.now()+350;
      setDragging(null);setTarget(null);
      cleanup.current=()=>{};
    }
    function cancel(){end();}
    function key(event:KeyboardEvent){if(event.key==='Escape')cancel();}
    function touchMove(event:TouchEvent){if(active)event.preventDefault();}
    function move(event:PointerEvent) {
      if(event.pointerId!==pointerId)return;
      if(!active){if(Math.hypot(event.clientX-origin.x,event.clientY-origin.y)>7){suppressUntil.current=Date.now()+350;end();}return;}
      event.preventDefault();setPoint({x:event.clientX,y:event.clientY});
      const hit=document.elementFromPoint(event.clientX,event.clientY);
      const column=hit?.closest<HTMLElement>('.kanban-column[data-status]');
      const card=hit?.closest<HTMLElement>('.kanban-item[data-task-id]');
      destination=null;
      if(column&&card?.dataset.taskId!==id) {
        const status=column.dataset.status as TaskStatus;
        if(card){
          const bounds=card.getBoundingClientRect();
          const side=event.clientY<bounds.top+bounds.height/2?'before':'after';
          const siblings=Array.from(column.querySelectorAll<HTMLElement>('.kanban-item[data-task-id]')).filter(card=>card.dataset.taskId!==id);
          const index=siblings.indexOf(card);
          destination={status,beforeId:side==='before'?card.dataset.taskId!:siblings[index+1]?.dataset.taskId??null,cardId:card.dataset.taskId,side};
        } else destination={status,beforeId:null};
      }
      setTarget(destination);
      const board=element.closest<HTMLElement>('.task-kanban');
      if(board){const bounds=board.getBoundingClientRect();if(event.clientX>bounds.right-36)board.scrollLeft+=18;else if(event.clientX<bounds.left+36)board.scrollLeft-=18;}
    }
    function up(event:PointerEvent) {
      if(event.pointerId!==pointerId)return;
      if(active&&destination)onMove(id,destination.status,destination.beforeId);
      end();
    }
    window.addEventListener('pointermove',move,{passive:false});
    window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',cancel);
    window.addEventListener('keydown',key);
    window.addEventListener('blur',cancel);
    window.addEventListener('touchmove',touchMove,{passive:false});
    cleanup.current=end;
  }
  function suppressClick(event:MouseEvent) { if(Date.now()<suppressUntil.current||dragging){event.preventDefault();event.stopPropagation();} }
  return {dragging,target,point,start,suppressClick};
}
