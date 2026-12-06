import { Children, isValidElement, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

type Option={value:string;label:ReactNode};
export function InlineSelect({label,value,options,onChange,className,children,disabled,id:providedId}:{label?:string;value:string;options:(string|Option)[];onChange:(value:string)=>void;className?:string;children?:ReactNode;disabled?:boolean;id?:string}) {
 const items=options.map(option=>typeof option==='string'?{value:option,label:option}:option);
 const [open,setOpen]=useState(false);
 const [position,setPosition]=useState({left:0,top:0,width:200});
 const button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 const id=useId();
 useLayoutEffect(()=>{
  if(!open)return;
  const rect=button.current!.getBoundingClientRect();
  const width=Math.min(window.innerWidth-16,Math.max(200,rect.width));
  const height=Math.min(items.length*44+12,250);
  setPosition({left:Math.max(8,Math.min(rect.left,window.innerWidth-width-8)),top:Math.max(8,rect.bottom+8+height>window.innerHeight?rect.top-height-8:rect.bottom+8),width});
  function outside(event:PointerEvent){if(!button.current?.contains(event.target as Node)&&!panel.current?.contains(event.target as Node))setOpen(false);}
  function close(event:Event){if(event.type==='scroll'&&panel.current?.contains(event.target as Node))return;setOpen(false);}
  document.addEventListener('pointerdown',outside);window.addEventListener('resize',close);window.addEventListener('scroll',close,true);
  panel.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({preventScroll:true});
  return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',close);window.removeEventListener('scroll',close,true);};
 },[open,items.length]);
 const selected=items.find(option=>option.value===value);
 return <><button ref={button} id={providedId} type="button" role="combobox" className={`inline-select-trigger ${className||''}`} disabled={disabled} aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?id:undefined} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setOpen(true);}}} onClick={()=>setOpen(!open)}><span className="select-value">{children||selected?.label||value}</span><ChevronDown className="select-caret" size={14}/></button>{open&&createPortal(<div ref={panel} id={id} className="inline-select-panel" role="listbox" aria-label={label||'Choose option'} style={position} onKeyDown={event=>{
  if(event.key==='Escape'){event.preventDefault();setOpen(false);button.current?.focus();}
  if(event.key==='Tab'){setOpen(false);button.current?.focus();}
  const buttons=Array.from(panel.current!.querySelectorAll<HTMLButtonElement>('[role="option"]'));
  const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[next]?.focus();}
 }}>{items.map(option=><button key={option.value} type="button" role="option" aria-selected={option.value===value} onClick={()=>{onChange(option.value);setOpen(false);button.current?.focus();}}><span>{option.label}</span><span className="select-option-check">{option.value===value&&<Check size={14}/>}</span></button>)}</div>,button.current?.closest('.workspace,.desktop-widget')||document.body)}</>;
}

export function AppSelect({value,children,className,onChange,disabled,id,'aria-label':label}:{value:string|number;children:ReactNode;className?:string;onChange:(event:{target:{value:string}})=>void;disabled?:boolean;id?:string;'aria-label'?:string}) {
 const options=Children.toArray(children).filter(isValidElement).map(child=>{
  const props=child.props as {value?:string|number;children:ReactNode};
  return {value:String(props.value??props.children),label:props.children};
 });
 return <InlineSelect id={id} label={label} value={String(value)} options={options} onChange={value=>onChange({target:{value}})} disabled={disabled} className={`custom-select ${className||''}`}/>;
}
