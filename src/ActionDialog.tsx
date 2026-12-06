import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

type Options = { title:string; description:string; confirmLabel:string; danger?:boolean; password?:boolean };
type Request = { options:Options; resolve:(value:string|null)=>void };

/** Shared async confirmation/password dialog. Escape and Cancel always return null. */
export function useActionDialog() {
  const requests=useRef<Request[]>([]);
  const [current,setCurrent]=useState<Request|null>(null);
  const ask=useCallback((options:Options)=>new Promise<string|null>(resolve=>{
    const request={options,resolve}; requests.current.push(request);
    if(requests.current.length===1) setCurrent(request);
  }),[]);
  const finish=useCallback((value:string|null)=>{
    requests.current.shift()?.resolve(value);
    setCurrent(requests.current[0]??null);
  },[]);
  useEffect(()=>()=>{requests.current.splice(0).forEach(request=>request.resolve(null));},[]);
  return {ask, actionDialog:current&&<ActionDialog key={current.options.title} options={current.options} onFinish={finish}/>};
}

function ActionDialog({options,onFinish}:{options:Options;onFinish:(value:string|null)=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [value,setValue]=useState('');
  useEffect(()=>{ref.current?.showModal();},[]);
  function submit(event:FormEvent) { event.preventDefault(); onFinish(options.password?value:'confirmed'); }
  return <dialog ref={ref} className="action-dialog" aria-labelledby="action-dialog-title" aria-describedby="action-dialog-description" onCancel={event=>{event.preventDefault();onFinish(null);}} onClick={event=>{if(event.target===event.currentTarget){const bounds=event.currentTarget.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)onFinish(null);}}}>
    <form onSubmit={submit}>
      <h2 id="action-dialog-title">{options.title}</h2>
      <p id="action-dialog-description">{options.description}</p>
      {options.password&&<label>Backup master password<input autoFocus required type="password" autoComplete="current-password" value={value} onChange={event=>setValue(event.target.value)}/></label>}
      <div className="action-dialog-buttons"><button autoFocus={!options.password} type="button" className="button button-outline" onClick={()=>onFinish(null)}>Cancel</button><button type="submit" className={`button button-solid${options.danger?' action-danger':''}`}>{options.confirmLabel}</button></div>
    </form>
  </dialog>;
}
