import {useEffect,useRef,useState} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
import {Bell,Pause,Play,RotateCcw,SkipForward,Volume2,VolumeX,Settings2,X} from 'lucide-react';
import {enableTaskNotifications} from './notifications';

type TimerConfig={focusMinutes:number;shortMinutes:number;longMinutes:number;sessions:number};
const defaults:TimerConfig={focusMinutes:25,shortMinutes:5,longMinutes:15,sessions:4};
type TimerState={config:TimerConfig;phase:'focus'|'short-break'|'long-break';remainingMs:number;running:boolean;completed:number;sound:boolean};
const initial:TimerState={phase:'focus',remainingMs:25*60_000,running:false,completed:0,sound:true,config:defaults};
export const timerTime=(milliseconds:number)=>{const seconds=Math.ceil(milliseconds/1000);return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;};
export function usePomodoro(){
 const [timer,setTimer]=useState(initial),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const permissionRequested=useRef(false);
 useEffect(()=>{if(!isTauri())return;let disposed=false;let timeout:ReturnType<typeof setTimeout>;let stop:(()=>void)|undefined;
  async function refresh(){try{const value=await invoke<TimerState>('pomodoro_status');if(!disposed&&value)setTimer(value);}catch{if(!disposed)setMessage('Focus timer is unavailable. Reopen ALI to retry.');}if(!disposed)timeout=setTimeout(()=>void refresh(),1000);}
  void refresh();void listen<TimerState>('ali-pomodoro',event=>{if(!disposed)setTimer(event.payload);}).then(unlisten=>{if(disposed)unlisten();else stop=unlisten;});
  return()=>{disposed=true;clearTimeout(timeout);stop?.();};
 },[]);
 async function action(action:string){if(busy)return;if(!isTauri()){setMessage('The focus timer runs in the ALI desktop app.');return;}setBusy(true);try{
  if(action==='start'&&!permissionRequested.current){permissionRequested.current=true;if(!await enableTaskNotifications())setMessage('Timer and alarm are active. Allow Windows notifications for a reminder too.');}
  const value=await invoke<TimerState>('pomodoro_action',{action});if(value)setTimer(value);
 }catch{setMessage('Could not update the focus timer. Try again.');}finally{setBusy(false);}}
 async function configure(config:TimerConfig){if(busy)return false;setBusy(true);try{const value=await invoke<TimerState>('pomodoro_configure',config);if(value)setTimer(value);setMessage('Timer settings saved.');return true;}catch(error){setMessage(String(error));return false;}finally{setBusy(false);}}
 return {timer,busy,message,action,configure};
}
export function PomodoroWidget({player}:{player:ReturnType<typeof usePomodoro>}){
 const {timer,busy,message,action,configure}=player;
 const [settings,setSettings]=useState(false),[draft,setDraft]=useState(defaults);
 const config=timer.config||defaults;
 if(settings)return <section className="widget-pomodoro pomodoro-settings" aria-label="Timer settings"><header><strong>Timer settings</strong><button aria-label="Close timer settings" onClick={()=>setSettings(false)}><X size={15}/></button></header><form onSubmit={event=>{event.preventDefault();void configure(draft).then(saved=>{if(saved)setSettings(false);});}}><div className="pomodoro-setting-grid">{([{key:'focusMinutes',label:'Focus · min',max:180},{key:'shortMinutes',label:'Short break · min',max:60},{key:'longMinutes',label:'Long break · min',max:120},{key:'sessions',label:'Sessions per cycle',max:12}] as const).map(field=><label key={field.key}>{field.label}<input type="number" required min={1} max={field.max} value={draft[field.key]} onChange={event=>setDraft(old=>({...old,[field.key]:Number(event.target.value)}))}/></label>)}</div><div className="pomodoro-settings-bottom"><button type="button" disabled={busy} onClick={()=>setDraft(defaults)}>Defaults</button><span>Saving resets this cycle.</span><button type="submit" disabled={busy}>Save</button></div></form></section>;
 const label=timer.phase==='focus'?'Focus session':timer.phase==='short-break'?'Short break':'Long break';
 return <section className="widget-pomodoro" aria-label="Pomodoro timer"><div className="pomodoro-heading"><span>{label}</span><button aria-label="Customize timer" data-tooltip="Timer settings" onClick={()=>{setDraft(config);setSettings(true);}}><Settings2 size={15}/></button><button aria-label={timer.sound?'Mute timer alarm':'Enable timer alarm'} data-tooltip={timer.sound?'Mute alarm':'Enable alarm'} onClick={()=>void action('sound')} disabled={busy}>{timer.sound?<Volume2 size={16}/>:<VolumeX size={16}/>}</button></div><div className="pomodoro-countdown" role="timer" aria-label={`${label} remaining`}>{timerTime(timer.remainingMs)}</div><div className="pomodoro-session"><span className="pomodoro-dots" aria-hidden="true">{Array.from({length:config.sessions},(_,index)=>index).map(index=><i key={index} className={index<timer.completed%config.sessions||(timer.completed>0&&timer.completed%config.sessions===0)?'complete':''}/>)}</span><span>{timer.completed} completed · {config.focusMinutes} / {config.shortMinutes} / {config.longMinutes} min</span></div><div className="pomodoro-controls"><button aria-label="Reset timer" data-tooltip="Reset current session" disabled={busy} onClick={()=>void action('reset')}><RotateCcw size={17}/></button><button className="pomodoro-start" disabled={busy} onClick={()=>void action(timer.running?'pause':'start')}>{timer.running?<Pause size={16}/>:<Play size={16}/>} {timer.running?'Pause':'Start'}</button><button aria-label="Skip timer phase" data-tooltip="Skip to next phase" disabled={busy} onClick={()=>void action('skip')}><SkipForward size={17}/></button></div>{message?<p role="status" className="pomodoro-message">{message}</p>:<p className="pomodoro-hint"><Bell size={11}/> Alarm and notification when time is up</p>}</section>;
}
