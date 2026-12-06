import { useEffect, useRef, useState, type MouseEvent, type DragEvent, type KeyboardEvent } from 'react';
import { itemKey, parseItemKey, type FolderItem } from './folder-operations';

export function useFolderSelection({keys,path,onTransfer,onRemove,onOpen}:{keys:string[];path:string;onTransfer:(items:FolderItem[],destination:string,mode:'copy'|'move')=>Promise<boolean>;onRemove:(items:FolderItem[])=>Promise<boolean>;onOpen:(item:FolderItem)=>void}){
 const [selected,setSelected]=useState<string[]>([]),[clipboard,setClipboard]=useState<{keys:string[];mode:'copy'|'move'}|null>(null),[dropTarget,setDropTarget]=useState<string|null>(null);
 const anchor=useRef<string|null>(null),dragged=useRef<string[]>([]);
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  function clearOnBackground(event:PointerEvent){
   if((event.target as HTMLElement).closest('[data-item-key],.folder-selection-bar,[role="dialog"],dialog,[role="listbox"]'))return;
   setSelected([]);anchor.current=null;
  }
  document.addEventListener('pointerdown',clearOnBackground);
  return()=>document.removeEventListener('pointerdown',clearOnBackground);
 },[]);
 useEffect(()=>{setSelected([]);anchor.current=null;},[path]);
 useEffect(()=>{setSelected(old=>old.filter(key=>keys.includes(key)));if(anchor.current&&!keys.includes(anchor.current))anchor.current=null;},[keys.join('|')]);
 const actionTarget=(target:EventTarget)=>!!(target as HTMLElement).closest('.folder-menu,.folder-list-actions,.folder-file-delete,.folder-tile-actions');
 function click(event:MouseEvent){
  const element=(event.target as HTMLElement).closest<HTMLElement>('[data-item-key]');
  if(!element||actionTarget(event.target))return;
  if(event.detail===0)return;
  event.preventDefault();event.stopPropagation();root.current?.focus({preventScroll:true});
  const key=element.dataset.itemKey!;
  if(event.shiftKey&&anchor.current){const a=keys.indexOf(anchor.current),b=keys.indexOf(key);const range=keys.slice(Math.min(a,b),Math.max(a,b)+1);setSelected(event.ctrlKey||event.metaKey?Array.from(new Set([...selected,...range])):range);}
  else if(event.ctrlKey||event.metaKey){setSelected(old=>old.includes(key)?old.filter(value=>value!==key):[...old,key]);anchor.current=key;}
  else {setSelected([key]);anchor.current=key;}
 }
 function doubleClick(event:MouseEvent){const element=(event.target as HTMLElement).closest<HTMLElement>('[data-item-key]');if(!element||actionTarget(event.target))return;event.preventDefault();event.stopPropagation();onOpen(parseItemKey(element.dataset.itemKey!));}
 function copy(mode:'copy'|'move'){if(selected.length)setClipboard({keys:selected,mode});}
 async function paste(){if(clipboard&&await onTransfer(clipboard.keys.map(parseItemKey),path,clipboard.mode)&&clipboard.mode==='move')setClipboard(null);}
 async function remove(){if(selected.length&&await onRemove(selected.map(parseItemKey)))setSelected([]);}
 function keyboard(event:KeyboardEvent){
  if((event.target as HTMLElement).closest('input,textarea,[contenteditable="true"],[role="combobox"],dialog'))return;
  const key=event.key.toLowerCase();
  if(event.ctrlKey||event.metaKey){if(['a','c','x','v'].includes(key)){event.preventDefault();if(key==='a')setSelected(keys);if(key==='c')copy('copy');if(key==='x')copy('move');if(key==='v')void paste();}}
  else if(key==='delete'){event.preventDefault();void remove();}
  else if(key==='escape'){setSelected([]);setClipboard(null);}
  else if(key==='enter'&&selected.length===1){event.preventDefault();onOpen(parseItemKey(selected[0]));}
 }
 function dragStart(event:DragEvent){const element=(event.target as HTMLElement).closest<HTMLElement>('[data-item-key]');if(!element||actionTarget(event.target))return;const key=element.dataset.itemKey!;const group=selected.includes(key)?selected:[key];dragged.current=group;setSelected(group);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-ali-items',JSON.stringify(group));}
 function dragOver(event:DragEvent){if(!dragged.current.length)return;event.preventDefault();event.dataTransfer.dropEffect='move';const folder=(event.target as HTMLElement).closest<HTMLElement>('[data-folder-target]');setDropTarget(folder?.dataset.folderTarget??path);}
 function drop(event:DragEvent){if(!dragged.current.length)return;event.preventDefault();event.stopPropagation();const folder=(event.target as HTMLElement).closest<HTMLElement>('[data-folder-target]');const destination=folder?.dataset.folderTarget??path;const items=dragged.current.map(parseItemKey);dragged.current=[];setDropTarget(null);if(destination!==path)void onTransfer(items,destination,'move').then(success=>{if(success)setSelected([]);});}
 function props(kind:FolderItem['kind'],id:string){const key=itemKey({kind,id});return {'data-item-key':key,'data-selected':selected.includes(key),'data-cut':clipboard?.mode==='move'&&clipboard.keys.includes(key),draggable:true,...(kind==='folder'?{'data-folder-target':id,'data-drop-target':dropTarget===id}:{})};}
 return {selected,clipboard,dropTarget,props,copy,paste,remove,root,openSelected:()=>{if(selected.length===1)onOpen(parseItemKey(selected[0]));},rootProps:{tabIndex:0,onClickCapture:click,onDoubleClickCapture:doubleClick,onKeyDown:keyboard,onDragStartCapture:dragStart,onDragOverCapture:dragOver,onDropCapture:drop,onDragEndCapture:()=>{dragged.current=[];setDropTarget(null);}}};
}
