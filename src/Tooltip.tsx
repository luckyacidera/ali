import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

function placeTooltip(pointer:{x:number;y:number}|null,anchor:DOMRect,rect:DOMRect){
 const x=pointer?pointer.x+12:anchor.left;
 const below=pointer?pointer.y+16:anchor.bottom+8;
 const above=pointer?pointer.y-rect.height-12:anchor.top-rect.height-8;
 return {left:Math.max(8,Math.min(x,window.innerWidth-rect.width-8)),top:Math.max(8,below+rect.height<=window.innerHeight?below:above)};
}
/** Delegated tooltips also cover dynamically rendered menus and card actions. */
export function AppTooltip(){
 const [current,setCurrent]=useState<{element:HTMLElement;text:string}|null>(null);
 const [position,setPosition]=useState({left:0,top:0});
 const pointer=useRef<{x:number;y:number}|null>(null);
 const bubble=useRef<HTMLDivElement>(null),id=useId();
 useEffect(()=>{
  let pending:ReturnType<typeof setTimeout>|undefined;
  let target:HTMLElement|null=null;let frame=0;
  const hide=()=>{clearTimeout(pending);cancelAnimationFrame(frame);target=null;setCurrent(null);};
  function show(element:HTMLElement,immediate=false){
   const text=element.dataset.tooltip?.trim();if(!text)return;
   clearTimeout(pending);target=element;
   pending=setTimeout(()=>{if(target===element&&element.isConnected)setCurrent({element,text});},immediate?0:350);
  }
  function hover(event:MouseEvent){pointer.current={x:event.clientX,y:event.clientY};const element=(event.target as Element)?.closest<HTMLElement>('[data-tooltip]');if(element&&element!==target)show(element);}
  function leave(event:MouseEvent){if(target&&(!event.relatedTarget||!target.contains(event.relatedTarget as Node)))hide();}
  function focus(event:FocusEvent){pointer.current=null;const element=(event.target as Element)?.closest<HTMLElement>('[data-tooltip]');if(element)show(element,true);}
  function move(event:MouseEvent){if(!target)return;pointer.current={x:event.clientX,y:event.clientY};if(!bubble.current)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(target&&bubble.current)setPosition(placeTooltip(pointer.current,target.getBoundingClientRect(),bubble.current.getBoundingClientRect()));});}
  function key(event:KeyboardEvent){if(event.key==='Escape')hide();}
  document.addEventListener('mousemove',move);document.addEventListener('mouseover',hover);document.addEventListener('mouseout',leave);
  document.addEventListener('focusin',focus);document.addEventListener('focusout',hide);
  document.addEventListener('pointerdown',hide,true);document.addEventListener('keydown',key);
  window.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);
  return()=>{clearTimeout(pending);cancelAnimationFrame(frame);document.removeEventListener('mousemove',move);document.removeEventListener('mouseover',hover);document.removeEventListener('mouseout',leave);document.removeEventListener('focusin',focus);document.removeEventListener('focusout',hide);document.removeEventListener('pointerdown',hide,true);document.removeEventListener('keydown',key);window.removeEventListener('scroll',hide,true);window.removeEventListener('resize',hide);};
 },[]);
 useLayoutEffect(()=>{
  if(!current||!bubble.current)return;
  const anchor=current.element.getBoundingClientRect(),rect=bubble.current.getBoundingClientRect();
  setPosition(placeTooltip(pointer.current,anchor,rect));
  const old=current.element.getAttribute('aria-describedby');
  current.element.setAttribute('aria-describedby',[old,id].filter(Boolean).join(' '));
  return()=>{if(old)current.element.setAttribute('aria-describedby',old);else current.element.removeAttribute('aria-describedby');};
 },[current,id]);
 if(!current)return null;
 const container=current.element.closest('dialog[open],.workspace,.desktop-widget,.auth-shell')||document.body;
 return createPortal(<div ref={bubble} role="tooltip" id={id} className="app-tooltip" style={position}>{current.text}</div>,container);
}
