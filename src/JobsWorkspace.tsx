import { useState, type FormEvent } from 'react';
import { Download, Edit3, Plus, Search, Trash2, Upload } from 'lucide-react';
import { AppSelect, InlineSelect } from './InlineSelect';
import type { JobApplication, JobStatus } from './types';

export const JOB_STATUSES:{value:JobStatus;label:string}[]=[{value:'applied',label:'Applied'},{value:'screening',label:'Screening'},{value:'interview',label:'Interview'},{value:'offer',label:'Offer'},{value:'rejected',label:'Rejected'},{value:'withdrawn',label:'Withdrawn'}];
export type JobFields=Omit<JobApplication,'id'|'createdAt'|'updatedAt'>;

function downloadResume(job:JobApplication){
 if(!job.resume)return;
 const bytes=Uint8Array.from(atob(job.resume.base64),char=>char.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:job.resume.mime}));
 const link=document.createElement('a');link.href=url;link.download=job.resume.name;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
}

export function JobsWorkspace({jobs,onCreate,onEdit,onDelete,onStatus}:{jobs:JobApplication[];onCreate:()=>void;onEdit:(id:string)=>void;onDelete:(id:string)=>void;onStatus:(id:string,status:JobStatus)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const visible=jobs.filter(job=>`${job.position} ${job.company}`.toLowerCase().includes(query.toLowerCase())&&(filter==='all'||job.status===filter)).sort((a,b)=>b.dateApplied.localeCompare(a.dateApplied)||b.createdAt.localeCompare(a.createdAt));
 const active=jobs.filter(job=>['applied','screening','interview'].includes(job.status)).length;
 return <div className="page jobs-page"><div className="page-heading"><div><h1>Job Tracker</h1><p>Every application, next step, and resume in one place.</p></div><button className="button button-solid" onClick={onCreate}><Plus size={17}/>Add application</button></div>
  <div className="job-kpis">{[['Total applications',jobs.length],['Active applications',active],['Interviews',jobs.filter(job=>job.status==='interview').length],['Offers',jobs.filter(job=>job.status==='offer').length]].map(([label,value])=><div className="job-kpi" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  <div className="job-tools"><label className="note-find"><Search size={17}/><input aria-label="Search applications" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search position or company"/></label><AppSelect aria-label="Filter application status" className="select-filter" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">All statuses</option>{JOB_STATUSES.map(status=><option key={status.value} value={status.value}>{status.label}</option>)}</AppSelect><span>{visible.length} {visible.length===1?'application':'applications'}</span></div>
  {visible.length?<div className="job-table-wrap"><table className="job-table"><thead><tr><th>Position</th><th>Company</th><th>Date applied</th><th>Resume</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{visible.map(job=><tr key={job.id}><td><button className="job-position" onClick={()=>onEdit(job.id)}>{job.position}</button></td><td>{job.company}</td><td><time dateTime={job.dateApplied}>{new Date(`${job.dateApplied}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</time></td><td>{job.resume?<button className="job-resume" data-tooltip={job.resume.name} aria-label={`Download resume: ${job.company}`} onClick={()=>downloadResume(job)}><Download size={15}/><span>{job.resume.name}</span></button>:<span className="job-muted">No resume</span>}</td><td><InlineSelect label={`Application status: ${job.company}`} value={job.status} options={JOB_STATUSES} className={`job-status job-status-${job.status}`} onChange={value=>onStatus(job.id,value as JobStatus)}/></td><td><div className="job-actions"><button data-tooltip="Edit application" aria-label={`Edit application: ${job.company}`} onClick={()=>onEdit(job.id)}><Edit3 size={16}/></button><button data-tooltip="Delete application" aria-label={`Delete application: ${job.company}`} onClick={()=>onDelete(job.id)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>:<div className="job-empty"><h2>{jobs.length?'No matching applications':'A place for your next opportunity.'}</h2><p>{jobs.length?'Try another search or status filter.':'Add your first application to track its progress and keep the resume you sent.'}</p>{!jobs.length&&<button className="button button-outline" onClick={onCreate}>Add your first application</button>}</div>}
 </div>;
}

export function JobForm({initial,onSave,onClose}:{initial?:JobApplication;onSave:(fields:JobFields)=>boolean;onClose:()=>void}){
 const [position,setPosition]=useState(initial?.position||''),[company,setCompany]=useState(initial?.company||'');
 const [date,setDate]=useState(initial?.dateApplied||(()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;})());
 const [status,setStatus]=useState<JobStatus>(initial?.status||'applied');
 const [resume,setResume]=useState(initial?.resume);
 const [file,setFile]=useState<File|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(event:FormEvent){
  event.preventDefault();setError('');if(!position.trim()||!company.trim())return;setBusy(true);
  try {
   let attachment=resume;
   if(file){if(file.size>4*1024*1024)throw new Error('The resume must be 4 MB or less.');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));attachment={name:file.name,mime:file.type||'application/octet-stream',size:file.size,base64:btoa(binary)};}
   onSave({position:position.trim(),company:company.trim(),dateApplied:date,status,resume:attachment});
  } catch(error){setError(error instanceof Error?error.message:'Could not read resume.');}
  finally {setBusy(false);}
 }
 return <form className="form job-form" onSubmit={submit}><label>POSITION<input autoFocus required maxLength={160} value={position} onChange={event=>setPosition(event.target.value)} placeholder="e.g. Product designer"/></label><label>COMPANY<input required maxLength={160} value={company} onChange={event=>setCompany(event.target.value)} placeholder="Company name"/></label><div className="form-columns"><label>DATE APPLIED<input type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label><label>STATUS<AppSelect value={status} onChange={event=>setStatus(event.target.value as JobStatus)}>{JOB_STATUSES.map(status=><option key={status.value} value={status.value}>{status.label}</option>)}</AppSelect></label></div><div className="job-resume-upload"><strong>Resume</strong><p>Attach the version you sent. PDF, DOC, or DOCX, up to 4 MB.</p><label className="button button-outline"><Upload size={16}/>{file||resume?'Replace resume':'Upload resume'}<input type="file" className="sr-only" aria-label="Upload resume" accept=".pdf,.doc,.docx" onChange={event=>{setFile(event.target.files?.[0]||null);setError('');}}/></label>{(file||resume)&&<div className="job-resume-filename"><span>{file?.name||resume?.name}</span><button type="button" onClick={()=>{setFile(null);setResume(undefined);}}>Remove</button></div>}</div>{error&&<p className="auth-error" role="alert">{error}</p>}<div className="modal-actions"><button className="button button-outline" type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="button button-solid" type="submit" disabled={busy}>{busy?'Saving…':initial?'Save changes':'Save application'}</button></div></form>;
}
