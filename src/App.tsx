import {ColorPalette} from './ColorPalette';
import {FavoriteLinks} from './FavoriteLinks';
import {historicalRates} from './exchange-store';
import {CurrencySettings,currencyOptions} from './CurrencySettings';
import {useHistoricalFinance} from './useHistoricalFinance';
import {convertRecord,sumAmounts,subtractAmounts,type MonetaryRecord} from './exchange-rates';
import {WorldClocks} from './WorldClocks';
import {formatCurrency} from './currency';
import {TaskChecklist,TaskProgress} from './TaskDetails';
import {CredentialCard,CredentialFace,CredentialThemePicker,cardTheme as resolveCardTheme} from './CredentialCard';
import {DashboardSpotify} from './DashboardSpotify';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { widgetSnapshot } from './widget-data';
import { transferFolderItems, removeFolderItems, type FolderItem } from './folder-operations';
import { ExpensesWorkspace } from './ExpensesWorkspace';
import { JobsWorkspace, JobForm, type JobFields } from './JobsWorkspace';
import { AppSelect } from './InlineSelect';
import { EmptyCashflowChart } from './EmptyCashflowChart';
import { normalizedName, planFileImport } from './folder-import';
import { accentTokens } from './accent';
import { useActionDialog } from './ActionDialog';
import { isValidMasterPassword, MASTER_PASSWORD_HELP } from './password';
import { useCallback, useEffect, useRef, useState, useId, type FormEvent, type ReactNode } from 'react';
import {
  WandSparkles, Activity, ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, CircleAlert, Copy, Download, Edit3, Eye, EyeOff, FileText, Folder, Heart, KeyRound, LayoutDashboard, Lock, LockKeyhole, Menu, Moon, Plus, RefreshCw, Search, Settings, ShieldCheck, Shuffle, Minus, Square, Briefcase, Star, Sun, Trash2, TrendingDown, TrendingUp, X, Bell, Shield,
} from 'lucide-react';
import {
  blankVault, storedFileBytes, type ActivityEntry, type Category, type CalendarEvent, type Expense, type Folder as VaultFolder,
  type FontSize, type ImportedFile, type Income, type IncomeCategory, type Note, type Priority,
  type Secret, type Task, type TaskStatus, type VaultData,
} from './types';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CalendarEventForm, CalendarWorkspace, FoldersWorkspace, NotesWorkspace, TasksWorkspace, ToastViewport } from './Redesign';
import { addRecovery, recoverVault, deriveKey, makePassword, openVault, randomSalt, sealVault, type VaultEnvelope } from './crypto';
import { enableTaskNotifications, showTaskNotification } from './notifications';
import { autostartIsEnabled, copyText, isDesktop, readEnvelope, setAutostart, writeEnvelope } from './storage';

type View = 'jobs' | 'dashboard' | 'vault' | 'notes' | 'tasks' | 'calendar' | 'income' | 'expenses' | 'folders' | 'favorites' | 'generator' | 'activity' | 'settings';
type SettingsTab = 'account' | 'appearance' | 'security' | 'data';
type DialogKind = 'job' | 'task' | 'secret' | 'note' | 'income' | 'expense' | 'folder' | 'event';
type DialogState = { kind: DialogKind; id?: string; date?: string; suggestedPassword?: string; folderId?:string; editing?:boolean } | null;
type Stage = 'loading' | 'setup' | 'unlock' | 'open' | 'failed';
type KeyState = { key: CryptoKey; salt: Uint8Array; iterations: number };
type IconComponent = typeof KeyRound;

const MENU: { title: string; icon: IconComponent; view: View; group: 'modules' | 'tools' | 'footer' }[] = [
  { title: 'Dashboard', icon: LayoutDashboard, view: 'dashboard', group: 'modules' },
  { title: 'My Vault', icon: KeyRound, view: 'vault', group: 'modules' },
  { title: 'Notes', icon: FileText, view: 'notes', group: 'modules' },
  { title: 'Tasks', icon: CheckCheck, view: 'tasks', group: 'modules' },
  { title: 'Job Tracker', icon: Briefcase, view: 'jobs', group: 'modules' },
  { title: 'Calendar', icon: CalendarDays, view: 'calendar', group: 'modules' },
  { title: 'Income', icon: TrendingUp, view: 'income', group: 'modules' },
  { title: 'Expenses', icon: TrendingDown, view: 'expenses', group: 'modules' },
  { title: 'Folders', icon: Folder, view: 'folders', group: 'tools' },
  { title: 'Favorites', icon: Star, view: 'favorites', group: 'tools' },
  { title: 'Generate Password', icon: Shuffle, view: 'generator', group: 'tools' },
  { title: 'Activity Log', icon: Activity, view: 'activity', group: 'footer' },
  { title: 'Settings', icon: Settings, view: 'settings', group: 'footer' },
];
const EXPENSE_CATEGORIES: Category[] = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Other'];
const INCOME_CATEGORIES: IncomeCategory[] = ['Salary', 'Freelance', 'Consulting', 'Bonus', 'Royalties', 'Other'];
const uid = () => crypto.randomUUID();
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const moneyFormat = (value: number, currency: string) => formatCurrency(value,currency,{minimumFractionDigits:2,maximumFractionDigits:2});
const compactMoney = (value: number, currency: string) => formatCurrency(value,currency,{notation:'compact',maximumFractionDigits:1});
const shortDate = (s?: string) => s ? new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
const fullDate = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const prettyError = (err: unknown) => err instanceof Error ? err.message : String(err);
const initials = (value: string) => value.trim().split(/\s+/).map(s => s[0] ?? '').slice(0, 2).join('').toUpperCase() || 'A';
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;


function Brand() { return <span className="brand"><span className="brand-symbol"><img src="/ali-logo.png" alt="" /></span> ALI<span className="brand-sup">/ WORKSPACE</span></span>; }
function Button({ children, onClick, type = 'button', variant = 'solid', disabled, title }: { children: ReactNode; onClick?: () => void; type?: 'submit' | 'button'; variant?: 'solid' | 'outline' | 'quiet'; disabled?: boolean; title?: string }) {
  return <button data-tooltip={title} type={type} disabled={disabled} className={`button button-${variant}`} onClick={onClick} aria-label={title}>{children}</button>;
}
function IconButton({ children, label, onClick, danger = false, active = false, disabled = false }: { children: ReactNode; label: string; onClick: () => void; danger?: boolean; active?: boolean; disabled?: boolean }) {
  return <button type="button" disabled={disabled} data-tooltip={label} aria-label={label} className={`icon-button${danger ? ' danger' : ''}${active ? ' active' : ''}`} onClick={onClick}>{children}</button>;
}
function Empty({ icon: Icon, title, description, action }: { icon: IconComponent; title: string; description: string; action?: ReactNode }) {
  return <div className="empty"><Icon size={25} strokeWidth={1.4}/><strong>{title}</strong><span>{description}</span>{action}</div>;
}
function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={onClose}><section role="dialog" aria-modal="true" aria-label={title} className="modal" onMouseDown={e => e.stopPropagation()}><div className="modal-header"><h2>{title}</h2><IconButton label="Close dialog" onClick={onClose}><X size={17}/></IconButton></div>{children}</section></div>;
}
function ModalActions({ onClose, submit = 'Save',onDelete }: { onClose: () => void; submit?: string;onDelete?:()=>void }) {
  return <div className="modal-actions">{onDelete&&<button type="button" className="button button-outline task-delete-action" onClick={onDelete}><Trash2 size={15}/>Delete task</button>}<Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit"><Check size={15}/>{submit}</Button></div>;
}
function TaskForm({ initial, date, onClose, onSave,onDelete }: { initial?: Task; date?: string; onClose: () => void;onDelete?:()=>void; onSave: (t: Omit<Task, 'id' | 'createdAt'>) => void }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? date ?? '');
  const [startDate,setStartDate]=useState(initial?.startDate ?? (initial ? '' : date&&date<today()?date:today()));
  const [startTime,setStartTime]=useState(initial?.startTime||'');
  const [dueTime,setDueTime]=useState(initial?.dueTime||'');
  const [dateError,setDateError]=useState('');
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(initial?.status ?? 'todo');
  const [tags, setTags] = useState(initial?.tags?.join(', ') ?? '');
  const [assignee,setAssignee]=useState(initial?.assignee||'');
  const [checklist,setChecklist]=useState(initial?.checklist||[]);
  const trackedMinutes=initial?.trackedMinutes||0;
  const submit = (e: FormEvent) => { e.preventDefault(); if(dueDate&&startDate>dueDate){setDateError('Start date must be on or before the due date.');return;} if(dueDate===startDate&&startTime&&dueTime&&startTime>dueTime){setDateError('Due time must be after the start time.');return;} if (title.trim()) onSave({ title: title.trim(), description: description.trim(), startDate, dueDate, startTime, dueTime:dueDate?dueTime:'', priority, status, tags: tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 5), assignee:assignee.trim(),trackedMinutes,checklist }); };
  return <Modal title={initial ? 'Edit task' : 'New task'} onClose={onClose}><form className="form task-form" onSubmit={submit}>
    <label>TITLE<input autoFocus required maxLength={160} placeholder="What needs doing?" value={title} onChange={e => setTitle(e.target.value)} /></label>
    <label>DESCRIPTION<textarea rows={3} placeholder="Details..." value={description} onChange={e => setDescription(e.target.value)} /></label>
    <div className="form-columns"><label>START DATE<input type="date" required value={startDate} onChange={e=>{setStartDate(e.target.value);setDateError('');}}/></label><label>DUE DATE<input type="date" value={dueDate} onChange={e=>{setDueDate(e.target.value);setDateError('');}}/></label></div>
    <div className="form-columns"><label>START TIME (OPTIONAL)<input type="time" value={startTime} onChange={e=>{setStartTime(e.target.value);setDateError('');}}/></label><label>DUE TIME (OPTIONAL)<input type="time" disabled={!dueDate} value={dueTime} onChange={e=>{setDueTime(e.target.value);setDateError('');}}/></label></div>
    {dateError&&<p className="auth-error" role="alert">{dateError}</p>}
    <div className="form-columns"><label>PRIORITY<AppSelect value={priority} onChange={e=>setPriority(e.target.value as Priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></AppSelect></label><label>STATUS<AppSelect value={status} onChange={e=>setStatus(e.target.value as TaskStatus)}><option value="todo">To Do</option><option value="in-progress">In Progress</option><option value="review">On Review</option><option value="done">Done</option><option value="canceled">Canceled</option></AppSelect></label></div>
    <TaskChecklist items={checklist} onChange={setChecklist} editable/>
    <details className="task-extra-fields"><summary>More details <span>Type, tags and assignee</span></summary><div className="form-columns"><label>TYPE / TAGS (MAX 5)<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="school, personal"/></label><label>ASSIGNED TO<input placeholder="Me / team member" value={assignee} onChange={e=>setAssignee(e.target.value)}/></label></div></details>

    <ModalActions onClose={onClose} onDelete={initial?onDelete:undefined} submit={initial ? 'Save changes' : 'Create task'}/>
  </form></Modal>;
}
function SecretForm({ initial, suggestedPassword, defaultFolderId, folders, onGeneratePassword, onClose, onSave }: { initial?: Secret; suggestedPassword?: string; defaultFolderId?:string; folders: VaultFolder[]; onGeneratePassword:()=>string; onClose: () => void; onSave: (s: Omit<Secret, 'id' | 'createdAt'>) => void }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [username, setUsername] = useState(initial?.username ?? '');
  const [password, setPassword] = useState(initial?.password ?? suggestedPassword ?? '');
  const [website, setWebsite] = useState(initial?.website ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [folderId, setFolderId] = useState(initial?.folderId ?? defaultFolderId ?? '');
  const [favorite, setFavorite] = useState(initial?.favorite ?? false);
  const [cardTheme,setCardTheme]=useState(resolveCardTheme(initial?.cardTheme).id as string);
  const [visible, setVisible] = useState(false);
  const [generatorError,setGeneratorError]=useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (title.trim()) onSave({ title: title.trim(), username: username.trim(), password, website: website.trim(), notes: notes.trim(), folderId, favorite, cardTheme }); };
  return <Modal title={initial ? 'Edit credential' : 'New credential'} onClose={onClose}><form autoComplete="off" className="form credential-form" onSubmit={submit}><div className="credential-form-layout"><div className="credential-form-fields">
    <label>NAME<input autoFocus required maxLength={120} placeholder="GitHub, School account..." value={title} onChange={e => setTitle(e.target.value)} /></label>
    <label>USERNAME / EMAIL<input autoComplete="off" placeholder="account@example.com" value={username} onChange={e => setUsername(e.target.value)} /></label>
    <label>PASSWORD / SECRET<span className="input-trailing credential-password-field"><input autoComplete="new-password" type={visible ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter secret" /><IconButton label="Generate password using generator settings" onClick={()=>{try{setPassword(onGeneratePassword());setGeneratorError('');}catch(error){setGeneratorError(prettyError(error));}}}><WandSparkles size={16}/></IconButton><IconButton label={visible ? 'Hide password' : 'Reveal password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={16}/> : <Eye size={16}/>}</IconButton></span></label>
    {generatorError&&<p role="alert" className="auth-error">{generatorError}</p>}
    <label>WEBSITE<input type="text" placeholder="https://example.com" value={website} onChange={e => setWebsite(e.target.value)} /></label>
    <label>NOTES<textarea rows={2} placeholder="Private notes..." value={notes} onChange={e => setNotes(e.target.value)} /></label>
    <div className="form-columns"><label>FOLDER<AppSelect value={folderId} onChange={e => setFolderId(e.target.value)}><option value="">No folder</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</AppSelect></label><label className="check-label"><input type="checkbox" checked={favorite} onChange={e => setFavorite(e.target.checked)} /> Add to favorites</label></div>
    </div><aside className="credential-form-appearance"><div className="credential-preview"><CredentialFace secret={{title,username,password:'',website}} theme={cardTheme}/></div><CredentialThemePicker value={cardTheme} onChange={setCardTheme}/></aside></div>
    <ModalActions onClose={onClose} submit="Save credential"/>
  </form></Modal>;
}
function NoteForm({ initial, defaultFolderId, folders, onClose, onSave }: { initial?: Note; defaultFolderId?:string; folders: VaultFolder[]; onClose: () => void; onSave: (n: Pick<Note, 'title' | 'body' | 'folderId' | 'favorite'>) => void }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [folderId, setFolderId] = useState(initial?.folderId ?? defaultFolderId ?? '');
  const [favorite, setFavorite] = useState(initial?.favorite ?? false);
  return <Modal title={initial ? 'Edit note' : 'New note'} onClose={onClose}><form className="form" onSubmit={e => { e.preventDefault(); if (title.trim()) onSave({ title: title.trim(), body, folderId, favorite }); }}>
    <label>NOTE TITLE<input autoFocus required maxLength={160} placeholder="Untitled note" value={title} onChange={e => setTitle(e.target.value)}/></label>
    <label>CONTENT<textarea rows={8} placeholder="Write anything you need to remember..." value={body} onChange={e => setBody(e.target.value)}/></label>
    <div className="form-columns"><label>FOLDER<AppSelect value={folderId} onChange={e => setFolderId(e.target.value)}><option value="">No folder</option>{folders.map(f => <option value={f.id} key={f.id}>{f.name}</option>)}</AppSelect></label><label className="check-label"><input type="checkbox" checked={favorite} onChange={e => setFavorite(e.target.checked)}/> Add to favorites</label></div>
    <ModalActions onClose={onClose} submit="Save note"/>
  </form></Modal>;
}
function TransactionForm({ kind, initial, currencyCode, onClose, onSave }: { kind: 'income' | 'expense'; initial?: Income | Expense; currencyCode: string; onClose: () => void; onSave: (v: { title: string; amount: number; amountDecimal:string; originalCurrency:string; manualRate?:MonetaryRecord['manualRate']; category: string; date: string; notes: string }) => void }) {
  const editingIncome = kind === 'income';
  const [title, setTitle] = useState((initial && ('source' in initial ? initial.source : initial.title)) ?? '');
  const [amount, setAmount] = useState(initial ? initial.amountDecimal??String(initial.amount) : '');
  const [originalCurrency,setOriginalCurrency]=useState(initial?initial.originalCurrency||'':currencyCode);
  const [manualRate,setManualRate]=useState(initial?.manualRate);
  const [manualTarget,setManualTarget]=useState(initial?.manualRate?.targetCurrency||currencyCode);
  const [category, setCategory] = useState<string>(initial?.category ?? (editingIncome ? 'Salary' : 'Food'));
  const [date, setDate] = useState(initial?.date ?? today());
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const submit = (e: FormEvent) => { e.preventDefault(); const n = Number(amount); if (originalCurrency && title.trim() && Number.isFinite(n) && n > 0 && n <= 1_000_000_000) onSave({ title: title.trim(), amount:n, amountDecimal:amount, originalCurrency, manualRate, category, date, notes: notes.trim() }); };
  return <Modal title={`${initial ? 'Edit' : 'Log'} ${kind}`} onClose={onClose}><form className="form" onSubmit={submit}>
    <label>{editingIncome ? 'SOURCE' : 'DESCRIPTION'}<input autoFocus required maxLength={160} placeholder={editingIncome ? 'e.g. Salary, freelance project' : 'e.g. Coffee, phone bill'} value={title} onChange={e => setTitle(e.target.value)}/></label>
    <div className="form-columns"><label>ORIGINAL AMOUNT<input required type="number" min="0.00000001" max="1000000000" step="any" value={amount} onChange={e => setAmount(e.target.value)}/></label><label>ORIGINAL CURRENCY<AppSelect aria-label="Original currency" value={originalCurrency} onChange={e=>{setOriginalCurrency(e.target.value);setManualRate(undefined);}}><option value="">Confirm original currency</option>{currencyOptions(originalCurrency)}</AppSelect></label></div>{initial&&!initial.originalCurrency&&<p className="form-caption">Choose the currency originally used. ALI will not infer it from your current display preference.</p>}
    <div className="form-columns"><label>CATEGORY<AppSelect value={category} onChange={e => setCategory(e.target.value)}>{(editingIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(c => <option key={c}>{c}</option>)}</AppSelect></label><label>DATE<input required type="date" value={date} onChange={e => setDate(e.target.value)}/></label></div>
    <details className="fx-manual"><summary>Actual exchange-rate override</summary><p>Optional: enter target currency units per 1 {originalCurrency||'original currency unit'}. Applies only to this transaction date and target currency.</p><div className="form-columns"><label>TARGET CURRENCY<AppSelect aria-label="Override target currency" value={manualTarget} onChange={e=>{setManualTarget(e.target.value);if(manualRate)setManualRate({...manualRate,targetCurrency:e.target.value,transactionDate:date});}}>{currencyOptions(manualTarget)}</AppSelect></label><label>MANUAL RATE<input aria-label="Manual exchange rate" type="number" min="0.000000000001" step="any" value={manualRate?.rate||''} onChange={e=>setManualRate(e.target.value?{rate:e.target.value,targetCurrency:manualTarget,transactionDate:date}:undefined)} placeholder="Use historical API rate"/></label></div>{manualRate&&manualRate.transactionDate!==date&&<p role="status">This override belongs to {manualRate.transactionDate}. Re-enter it to confirm it for the changed transaction date. Historical API rates apply meanwhile.</p>}</details>
    <label>NOTES<textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional context"/></label>
    <TransactionRateInfo record={{amount:Number(amount),amountDecimal:amount||'0',originalCurrency,date,manualRate}} target={currencyCode}/>
    <ModalActions onClose={onClose} submit="Save"/>
  </form></Modal>;
}
function TransactionRateInfo({record,target}:{record:MonetaryRecord;target:string}){const result=convertRecord(record,target,historicalRates.cache);return <div className="fx-transaction-info"><strong>Display in {target}: {moneyFormat(result.amount,target)}</strong><small>{result.reason||`Source: ${result.source} · Rate Date: ${result.rateDate} · Rate: ${result.rate}`}</small>{result.lastSynced&&<small>Last Synced: {new Date(result.lastSynced).toLocaleString()}</small>}</div>;}
function FolderForm({ initial, initialKind, parentId, onClose, onSave }: { initial?: VaultFolder; initialKind?: 'notes' | 'secrets' | 'files'; parentId?:string; onClose: () => void; onSave: (v: { name: string; kind: 'notes' | 'secrets' | 'files'; parentId:string; color:string }) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const kind=initial?.kind ?? initialKind ?? 'files';
  const [color,setColor] = useState(initial?.color ?? '#8aa9e8');
  return <Modal title={initial ? 'Edit folder' : 'New folder'} onClose={onClose}><form className="form" onSubmit={e => { e.preventDefault(); if (name.trim()) onSave({ name: name.trim(), kind, color, parentId:initial?(initial.parentId||''):(parentId||'') }); }}>
    <label>FOLDER NAME<input autoFocus maxLength={80} required value={name} placeholder="e.g. Dev, Personal" onChange={e => setName(e.target.value)}/></label>
    <p className="form-caption">Folders can contain files, notes, and credentials together.</p>
    <fieldset className="folder-color-field"><legend>FOLDER COLOR</legend><ColorPalette kind="folder" value={color} onChange={setColor}/></fieldset>
    <ModalActions onClose={onClose} submit="Save folder"/>
  </form></Modal>;
}
function Toggle({ checked, onClick, disabled = false, label }: { checked: boolean; onClick: () => void; disabled?: boolean; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={`switch ${checked ? 'on' : ''}`} onClick={onClick}><span/></button>;
}

export default function App() {
  const {ask,actionDialog}=useActionDialog();
  const [stage, setStage] = useState<Stage>('loading');
  const [installTrackingEnabled,setInstallTrackingEnabled]=useState(false);
  const [authError, setAuthError] = useState('');
  const [lockRipple,setLockRipple]=useState(0);
  const [recovering,setRecovering]=useState(false);
  const [recoveryInput,setRecoveryInput]=useState('');
  const [pendingRecovery,setPendingRecovery]=useState('');
  const [master, setMaster] = useState('');
  const [confirmMaster, setConfirmMaster] = useState('');
  const [showMaster, setShowMaster] = useState(false);
  const [showConfirmMaster,setShowConfirmMaster]=useState(false);
  const [showNewMasterConfirm,setShowNewMasterConfirm]=useState(false);
  const [showCurrentPassword,setShowCurrentPassword]=useState(false);
  const [showNewPassword,setShowNewPassword]=useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>('dashboard');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('account');
  const [data, setData] = useState<VaultData>(blankVault());
  const dataRef = useRef<VaultData>(blankVault());
  const keyRef = useRef<KeyState | null>(null);
  const envelopeRef = useRef<VaultEnvelope | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toasts,setToasts]=useState<{id:number;message:string;kind:'success'|'error'|'info'}[]>([]);
  const toastCounter=useRef(0);
  const [search, setSearch] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsedNav,setCollapsedNav]=useState(false);
  const [searchOpen,setSearchOpen]=useState(false);
  const [selectedNoteId,setSelectedNoteId]=useState('');
  const [selectedFolderId,setSelectedFolderId]=useState('');
  const [folderParent,setFolderParent]=useState('');
  const [calendarEventDate,setCalendarEventDate]=useState('');
  const [calendarEventTime,setCalendarEventTime]=useState('09:00');
  const [incomeRows,setIncomeRows]=useState(10);
  const [incomePage,setIncomePage]=useState(1);
  const [currentPassword,setCurrentPassword]=useState('');
  const [vaultFolderFilter, setVaultFolderFilter] = useState('all');
  const [folderKind, setFolderKind] = useState<'secrets' | 'notes' | 'files'>('secrets');
  const [importFolderId, setImportFolderId] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const zipInput=useRef<HTMLInputElement>(null);
  const folderInput=useRef<HTMLInputElement>(null);
  const [uploading,setUploading]=useState(false);
  const lastReminderDay = useRef('');
  const [revealed, setRevealed] = useState<string[]>([]);
  const [autostart, setAutostartState] = useState(false);
  const [newMaster, setNewMaster] = useState('');
  const [newMasterConfirm, setNewMasterConfirm] = useState('');
  const [changingMaster, setChangingMaster] = useState(false);
  const [calendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [genLength, setGenLength] = useState(20);
  const [genOptions, setGenOptions] = useState({ lower: true, upper: true, numbers: true, symbols: true });
  const [generated, setGenerated] = useState('');
  const [now, setNow] = useState(new Date());
  const idleSince = useRef(Date.now());
  const desktop = isDesktop();
  const flash = useCallback((value:string) => {
    const kind=/failed|error|incorrect|unavailable|could not|must |too large|limit|not granted|match/i.test(value)?'error':/enabled|saved|created|updated|deleted|imported|uploaded|moved|copied|exported|restored|ready|changed|logged/i.test(value)?'success':'info';
    const id=++toastCounter.current;
    setToasts(prev=>[...prev.slice(-3),{id,message:value,kind}]);
    window.setTimeout(()=>setToasts(prev=>prev.filter(t=>t.id!==id)),3500);
  }, []);
  const current = today();
  const currentMonth = current.slice(0, 7);
  const { currency, displayName, theme, fontSize, taskReminders } = data.preferences;
  const finance=useHistoricalFinance(data,stage==='open');
  const financialData=finance.data;
  const money = (v: number) => moneyFormat(v, currency);
  const openTasks = data.tasks.filter(t => t.status !== 'done' && t.status !== 'canceled').length;
  const totalIncome = sumAmounts(financialData.incomes);
  const thisMonthIncome = sumAmounts(financialData.incomes.filter(x => x.date.startsWith(currentMonth)));
  const thisMonthExpenses = sumAmounts(financialData.expenses.filter(x => x.date.startsWith(currentMonth)));
  const upcoming = data.tasks.filter(t => t.status !== 'done' && t.status !== 'canceled').sort((a,b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')).slice(0,5);
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const q = search.trim().toLowerCase();
  const contains = (...parts: (string | undefined)[]) => !q || parts.join(' ').toLowerCase().includes(q);
  const visibleSecrets = data.secrets.filter(s => contains(s.title,s.username,s.website) && (vaultFolderFilter === 'all' || (vaultFolderFilter === 'favorites' ? s.favorite : s.folderId === vaultFolderFilter)));
  const visibleIncome = [...financialData.incomes].filter(i => contains(i.source,i.category,i.notes)).sort((a,b) => b.date.localeCompare(a.date));
  const visibleActivity = data.activity.filter(a => contains(a.action,a.type));
  const visibleFavorites = [...data.secrets.filter(s=>s.favorite).map(s=>({ ...s, kind: 'secret' as const })), ...data.notes.filter(n=>n.favorite).map(n=>({ ...n, kind: 'note' as const }))].filter(x => contains(x.title));

  useEffect(() => {
    let cancelled = false;
    readEnvelope().then(env => { if (cancelled) return; envelopeRef.current = env; setStage(env ? 'unlock' : 'setup'); })
      .catch(err => { if (!cancelled) { setAuthError(`Local storage could not be opened: ${prettyError(err)}`); setStage('failed'); } });
    autostartIsEnabled().then(setAutostartState).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(()=>{if(desktop)void invoke<boolean>('installation_tracking_enabled').then(setInstallTrackingEnabled).catch(()=>{});},[desktop]);
  useEffect(()=>{if(desktop&&['setup','unlock','open'].includes(stage))void invoke('installation_first_launch').catch(()=>{});},[desktop,stage]);
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    if (stage !== 'open') return;
    const touch = () => { idleSince.current = Date.now(); };
    const events: Array<keyof WindowEventMap> = ['pointerdown','keydown','mousemove','wheel','touchstart'];
    events.forEach(name => window.addEventListener(name,touch, { passive:true }));
    const id = window.setInterval(() => { const delay = dataRef.current.preferences.idleLockMinutes; if (delay > 0 && Date.now() - idleSince.current > delay * 60_000) void lockVault(); }, 15_000);
    return () => { window.clearInterval(id); events.forEach(name => window.removeEventListener(name,touch)); };
  }, [stage]); // Uses current dataRef so no render-dependent timer recreation.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (stage !== 'open') return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.getElementById('global-search')?.focus(); }
      if ((event.ctrlKey || event.metaKey) && /^[1-9]$/.test(event.key)) { event.preventDefault(); selectView(MENU[Number(event.key) - 1].view); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [stage]);

  useEffect(()=>{
    if(!desktop)return;
    void invoke('update_widget_data',{payload:widgetSnapshot(financialData,stage!=='open',finance.missing>0)}).catch(()=>{});
  },[desktop,financialData,stage,finance.missing]);
  useEffect(()=>{
    if(!desktop)return;
    let cancelled=false;const stops:(()=>void)[]=[];
    const registrations=[
      listen<{view:string;id?:string}>('ali-widget-open',event=>{
        const requested=event.payload.view;
        if(requested==='tasks'||requested==='notes'||requested==='dashboard'){setView(requested);setSearch('');setDialog(null);if(requested==='notes'&&event.payload.id)setSelectedNoteId(event.payload.id);}
      }),
      listen<{id:string}>('ali-widget-task',event=>{
        if(!keyRef.current)return;
        idleSince.current=Date.now();
        update(old=>({...old,tasks:old.tasks.map(task=>task.id===event.payload.id?{...task,status:task.status==='done'?'todo':'done'}:task)}),{type:'task',action:'Completed a task from the hover widget'});
      }),
      listen('ali-widget-lock',()=>{void lockVault();}),
      listen('ali-exit-request',()=>{void(async()=>{try{await saveQueue.current;await invoke('quit_app');}catch(error){flash(`Could not quit safely: ${prettyError(error)}`);void invoke('widget_action',{action:'open',view:'dashboard',id:null});}})();}),
      getCurrentWindow().onFocusChanged(event=>{if(event.payload)void invoke('sync_widget_visibility').catch(()=>{});else window.setTimeout(()=>{void invoke('sync_widget_visibility').catch(()=>{});},150);}),
    ];
    registrations.forEach(registration=>{void registration.then(stop=>{if(cancelled)stop();else stops.push(stop);}).catch(()=>{});});
    return()=>{cancelled=true;stops.forEach(stop=>stop());};
  },[desktop]);

  // Send a single generic reminder per calendar day while the unlocked app is running.
  // Titles are intentionally omitted to preserve privacy on the Windows lock screen.
  useEffect(() => {
    if (stage !== 'open' || !taskReminders) return;
    const check = () => {
      const day=today();
      if (lastReminderDay.current===day) return;
      const due=dataRef.current.tasks.filter(t=>t.status!=='done' && t.status!=='canceled' && t.dueDate && t.dueDate<=day).length;
      if (!due) return;
      lastReminderDay.current=day;
      void showTaskNotification('ALI · Task reminder', `${due} task${due===1?' is':'s are'} due or overdue. Open ALI to review.`);
    };
    const timer=window.setInterval(check, 15*60_000);
    check();
    return ()=>window.clearInterval(timer);
  }, [stage,taskReminders]);

  async function toggleTaskReminders() {
    if (taskReminders) { setPreference({taskReminders:false}); flash('Windows reminders disabled.'); return; }
    try {
      if (!await enableTaskNotifications()) { flash(desktop?'Notification permission was not granted.':'Windows notifications work in the installed desktop app.'); return; }
      lastReminderDay.current=today();
      setPreference({taskReminders:true});
      flash('Windows task reminders enabled.');
    } catch (err) { flash(`Notifications unavailable: ${prettyError(err)}`); }
  }
  async function notifyTest() {
    try { if (!await enableTaskNotifications()) { flash('Notification permission was not granted.'); return; } if (await showTaskNotification('ALI · Notifications ready', 'Windows notifications are enabled for ALI.')) flash('Test notification sent.'); else flash('Enable Windows notification permission first.'); }
    catch(err) { flash(`Notification failed: ${prettyError(err)}`); }
  }
  async function importFiles(files: FileList | null, folderId: string, preserveFolders=false) {
    if (!files?.length || uploading) return;
    const chosen=Array.from(files);
    if (chosen.some(f=>f.size>4*1024*1024)) { flash('Each file must be 4 MB or less.'); return; }
    const uploadSize=chosen.reduce((total,file)=>total+file.size,0);
    if (uploadSize+storedFileBytes(dataRef.current)>12*1024*1024) { flash('Encrypted file storage is limited to 12 MB total.'); return; }
    setUploading(true);
    try {
      planFileImport(chosen,dataRef.current.folders,dataRef.current.files,folderId,preserveFolders,uid);
      const imported:ImportedFile[]=[];
      for(const file of chosen) {
        const bytes=new Uint8Array(await file.arrayBuffer()); let binary='';
        for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        imported.push({id:uid(),folderId,name:file.name.slice(0,180),mime:file.type||'application/octet-stream',size:file.size,base64:btoa(binary),createdAt:new Date().toISOString()});
      }
      // Revalidate against current state after reading files; commit folders/files together.
      const plan=planFileImport(chosen,dataRef.current.folders,dataRef.current.files,folderId,preserveFolders,uid);
      if(uploadSize+storedFileBytes(dataRef.current)>12*1024*1024) throw new Error('Encrypted file storage is limited to 12 MB total.');
      update(old=>({...old,folders:[...old.folders,...plan.newFolders],files:[...old.files,...imported.map((file,index)=>({...file,...plan.placements[index]}))]}),{type:'file',action:`Imported ${imported.length} encrypted file${imported.length===1?'':'s'}`});
      flash(`${imported.length} file${imported.length===1?'':'s'} uploaded and encrypted.`);
    } catch(err) { flash(`File upload failed: ${prettyError(err)}`); }
    finally {setUploading(false);}
  }
  function downloadFile(id:string) {
    const file=dataRef.current.files.find(f=>f.id===id); if(!file)return;
    const binary=atob(file.base64); const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([bytes],{type:file.mime}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=file.name;anchor.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function selectView(next: View) { setView(next); setSearch(''); setSearchOpen(false); setMobileNav(false); }
  async function createVault(event: FormEvent) {
    event.preventDefault(); setAuthError('');
    if (!isValidMasterPassword(master)) return setAuthError(MASTER_PASSWORD_HELP);
    if (master !== confirmMaster) return setAuthError('Master passwords do not match.');
    setBusy(true);
    try {
      const salt = randomSalt(); const key = await deriveKey(master,salt);
      const initial = blankVault(); const recovery=await addRecovery(await sealVault(initial,key,salt),key); const env=recovery.envelope;
      await writeEnvelope(env); envelopeRef.current = env; keyRef.current = { key, salt, iterations: env.iterations };
      setPendingRecovery(recovery.recoveryKey); dataRef.current = initial; setData(initial); setMaster(''); setConfirmMaster(''); setStage('open'); idleSince.current = Date.now(); flash('Your private workspace is ready.');
    } catch(err) { setAuthError(`Could not create vault: ${prettyError(err)}`); }
    finally { setBusy(false); }
  }
  async function unlockVault(event: FormEvent) {
    event.preventDefault(); setBusy(true); setAuthError('');
    try {
      if (!envelopeRef.current) throw new Error('No vault found.');
      const unlocked = await openVault(envelopeRef.current,master);
      keyRef.current = { key: unlocked.key, salt: unlocked.salt, iterations: envelopeRef.current.iterations };
      dataRef.current = unlocked.data; setData(unlocked.data); setMaster(''); setStage('open'); idleSince.current = Date.now();
    } catch(err) { setAuthError(err instanceof DOMException && err.name==='OperationError' ? 'This password could not unlock the vault. Check uppercase letters and spaces, or use your recovery key.' : `The vault could not be opened: ${prettyError(err)}`); }
    finally { setBusy(false); }
  }
  function persist(next: VaultData) {
    const active = keyRef.current; if (!active) return;
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const env = {...await sealVault(next,active.key,active.salt,active.iterations), recovery:envelopeRef.current?.recovery};
      await writeEnvelope(env); envelopeRef.current = env;
    });
    void saveQueue.current.catch(err => flash(`Save failed: ${prettyError(err)}`));
  }
  function update(fn: (old: VaultData) => VaultData, event?: { type: ActivityEntry['type']; action: string }) {
    const modified = fn(dataRef.current);
    const next = event ? { ...modified, activity: [{ id: uid(), timestamp: new Date().toISOString(), ...event }, ...modified.activity].slice(0,200) } : modified;
    dataRef.current = next; setData(next); persist(next);
  }
  async function lockVault() {
    try { await saveQueue.current; } catch { flash('Save failed. Resolve the error before locking.'); return; }
    keyRef.current = null; dataRef.current = blankVault(); setData(blankVault());
    lastReminderDay.current=''; setShowMaster(false); setShowConfirmMaster(false); setShowNewMasterConfirm(false); setMaster(''); setGenerated(''); setRevealed([]); setSearch(''); setDialog(null); setView('dashboard'); setStage('unlock');
  }
  const openDialog = (kind: DialogKind, id?: string, date?: string, suggestedPassword?: string, folderId?:string) => setDialog({ kind,id,date,suggestedPassword,folderId });
  function saveTask(value: Omit<Task,'id'|'createdAt'>) {
    update(old => ({ ...old, tasks: dialog?.id ? old.tasks.map(t => t.id === dialog.id ? { ...t, ...value } : t) : [{ ...value, id: uid(), createdAt: new Date().toISOString() }, ...old.tasks] }), { type: 'task', action: dialog?.id ? 'Edited a task' : 'Created a task' });
    setDialog(null); flash('Task saved.');
  }
  function saveSecret(value: Omit<Secret,'id'|'createdAt'>) {
    update(old => ({ ...old, secrets: dialog?.id ? old.secrets.map(s => s.id === dialog.id ? { ...s, ...value } : s) : [{ ...value, id: uid(), createdAt: new Date().toISOString() }, ...old.secrets] }), { type: 'vault', action: dialog?.id ? 'Updated a credential' : 'Saved a new credential' });
    setDialog(null); flash('Credential encrypted and saved.');
  }
  function saveNote(value: Pick<Note, 'title' | 'body' | 'folderId' | 'favorite'>) {
    const stamp = new Date().toISOString();
    update(old => ({ ...old, notes: dialog?.id ? old.notes.map(n => n.id === dialog.id ? { ...n, ...value, updatedAt:stamp } : n) : [{ ...value, id:uid(), createdAt: stamp, updatedAt: stamp }, ...old.notes] }), { type:'note', action:dialog?.id ? 'Edited a note' : 'Created a note' });
    setDialog(null); flash('Note saved.');
  }
  function saveTransaction(value: { title:string; amount:number; amountDecimal:string; originalCurrency:string; manualRate?:MonetaryRecord['manualRate']; category:string; date:string; notes:string }) {
    if (dialog?.kind === 'income') {
      const incoming = { source:value.title, amount:value.amount, amountDecimal:value.amountDecimal, originalCurrency:value.originalCurrency, manualRate:value.manualRate, category:value.category as IncomeCategory, date:value.date, notes:value.notes };
      update(old => ({ ...old, incomes:dialog.id ? old.incomes.map(i => i.id===dialog.id ? {...i,...incoming} : i) : [{ id:uid(), ...incoming }, ...old.incomes] }), { type:'income',action:dialog.id ? 'Updated income' : 'Logged income' });
    } else {
      const outgoing = { title:value.title, amount:value.amount, amountDecimal:value.amountDecimal, originalCurrency:value.originalCurrency, manualRate:value.manualRate, category:value.category as Category, date:value.date, notes:value.notes };
      update(old => ({ ...old, expenses: dialog?.id ? old.expenses.map(x => x.id===dialog.id ? {...x,...outgoing} : x) : [{ id:uid(),...outgoing },...old.expenses] }), { type:'expense',action:dialog?.id ? 'Updated an expense' : 'Logged an expense' });
    }
    setDialog(null); flash('Transaction saved.');
  }
  function saveFolder(value: { name:string;kind:'notes'|'secrets'|'files';parentId:string;color:string }) {
    if(dataRef.current.folders.some(folder=>folder.id!==dialog?.id&&(folder.parentId||'')===value.parentId&&normalizedName(folder.name)===normalizedName(value.name))) return flash('A folder with this name already exists here. Choose a different name.');
    update(old => ({ ...old, folders: dialog?.id ? old.folders.map(f => f.id===dialog.id ? { ...f,...value } : f) : [{ ...value,id:uid(),createdAt:new Date().toISOString() },...old.folders] }), { type:'folder',action:dialog?.id ? 'Renamed a folder' : 'Created a folder' });
    setDialog(null); flash('Folder saved.');
  }
  async function deleteItem(kind: 'task'|'secret'|'note'|'income'|'expense'|'folder', id:string) {
    if (!await ask({title:`Delete ${kind==='secret'?'credential':kind}?`,description:kind==='folder'?'This permanently deletes the folder, nested folders and imported files.':'This permanently removes the item from your workspace.',confirmLabel:'Delete',danger:true})) return;
    update(old => {
      if (kind === 'task') return {...old,tasks:old.tasks.filter(t=>t.id!==id)};
      if (kind === 'secret') return {...old,secrets:old.secrets.filter(s=>s.id!==id)};
      if (kind === 'note') return {...old,notes:old.notes.filter(n=>n.id!==id)};
      if (kind === 'income') return {...old,incomes:old.incomes.filter(i=>i.id!==id)};
      if (kind === 'expense') return {...old,expenses:old.expenses.filter(x=>x.id!==id)};
      const nested=new Set([id]);let change=true;while(change){change=false;for(const f of old.folders){if(f.parentId&&nested.has(f.parentId)&&!nested.has(f.id)){nested.add(f.id);change=true;}}}
      return {...old,folders:old.folders.filter(f=>!nested.has(f.id)), files:old.files.filter(f=>!nested.has(f.folderId)), secrets:old.secrets.map(s=>s.folderId&&nested.has(s.folderId) ? {...s,folderId:''} : s), notes:old.notes.map(n=>n.folderId&&nested.has(n.folderId) ? {...n,folderId:''} : n)};
    }, { type: kind === 'secret' ? 'vault' : kind, action:`Deleted a ${kind}` });
    setDialog(current=>current?.id===id&&current.kind===kind?null:current);
    setRevealed(x=>x.filter(i=>i!==id)); flash('Item deleted.');
  }
  async function transferItems(items:FolderItem[],destination:string,mode:'copy'|'move'){
    try {
      if(!keyRef.current)throw new Error('Unlock your workspace before moving items.');
      transferFolderItems(dataRef.current,items,destination,mode,uid);
      const target=destination?dataRef.current.folders.find(folder=>folder.id===destination)?.name:'All folders';
      if(mode==='move'&&!await ask({title:`Move ${items.length} ${items.length===1?'item':'items'}?`,description:`Move the selected items into “${target}”? Folders include their contents.`,confirmLabel:'Move items'}))return false;
      update(old=>transferFolderItems(old,items,destination,mode,uid),{type:'folder',action:mode==='move'?'Moved selected items':'Copied selected items'});
      flash(mode==='move'?'Items moved.':'Items copied.');return true;
    }catch(error){flash(`Could not ${mode} items: ${prettyError(error)}`);return false;}
  }
  async function removeItems(items:FolderItem[]){
    if(!await ask({title:`Delete ${items.length} ${items.length===1?'item':'items'}?`,description:'This permanently removes the selected items. Selected folders include all files, notes, credentials and subfolders inside them.',confirmLabel:'Delete items',danger:true}))return false;
    update(old=>removeFolderItems(old,items),{type:'folder',action:'Deleted selected items'});flash('Items deleted.');return true;
  }
  function saveJob(value:JobFields){
    if(!keyRef.current){flash('Unlock the workspace before saving.');return false;}
    const previous=(dataRef.current.jobs||[]).find(job=>job.id===dialog?.id);
    if(storedFileBytes(dataRef.current)-(previous?.resume?.size||0)+(value.resume?.size||0)>12*1024*1024){flash('Encrypted file storage is limited to 12 MB total, including resumes.');return false;}
    const timestamp=new Date().toISOString();
    update(old=>({...old,jobs:dialog?.id?(old.jobs||[]).map(job=>job.id===dialog.id?{...job,...value,updatedAt:timestamp}:job):[{...value,id:uid(),createdAt:timestamp,updatedAt:timestamp},...(old.jobs||[])]}),{type:'job',action:dialog?.id?'Updated a job application':'Added a job application'});
    setDialog(null);flash('Application saved.');return true;
  }
  async function deleteJob(id:string){
    if(!await ask({title:'Delete application?',description:'This removes the application and its attached resume from your workspace.',confirmLabel:'Delete application',danger:true}))return;
    update(old=>({...old,jobs:(old.jobs||[]).filter(job=>job.id!==id)}),{type:'job',action:'Deleted a job application'});flash('Application deleted.');
  }
  function saveInlineNote(id:string, fields:{title:string;body:string}){update(old=>({...old,notes:old.notes.map(n=>n.id===id?{...n,...fields,updatedAt:new Date().toISOString()}:n)}),{type:'note',action:'Updated a note'});flash('Note saved.');}
  function saveEvent(value:Omit<CalendarEvent,'id'>){update(old=>({...old,events:dialog?.id?old.events.map(e=>e.id===dialog.id?{...e,...value}:e):[...old.events,{...value,id:uid()}]}),{type:'task',action:dialog?.id?'Updated calendar event':'Created calendar event'});setDialog(null);flash('Calendar event saved.');}
  function moveTask(id:string,status:TaskStatus,beforeId?:string|null) {
    update(old=>{
      const moving=old.tasks.find(task=>task.id===id);
      if(!moving||beforeId===id)return old;
      const remaining=old.tasks.filter(task=>task.id!==id);
      let index=beforeId?remaining.findIndex(task=>task.id===beforeId&&task.status===status):-1;
      if(index<0){const last=remaining.map((task,i)=>task.status===status?i:-1).filter(i=>i>=0).pop();index=last===undefined?remaining.length:last+1;}
      remaining.splice(index,0,{...moving,status});
      return {...old,tasks:remaining};
    },{type:'task',action:'Reordered task cards'});
  }
  function taskStatus(id:string, status:TaskStatus) { update(old=>({...old,tasks:old.tasks.map(t=>t.id===id?{...t,status}:t)}), {type:'task',action:'Changed task status'}); }
  function favoriteItem(kind:'secret'|'note',id:string) { update(old=>kind==='secret'?{...old,secrets:old.secrets.map(s=>s.id===id?{...s,favorite:!s.favorite}:s)}:{...old,notes:old.notes.map(n=>n.id===id?{...n,favorite:!n.favorite}:n)}); }
  async function copy(value:string) { try { await copyText(value); flash('Copied. Desktop clipboard clears after 30 seconds if unchanged.'); } catch(err) { flash(`Copy failed: ${prettyError(err)}`); } }
  async function minimizeApp(){try{await invoke('minimize_to_widget');}catch(error){flash(`Could not minimize ALI: ${prettyError(error)}`);}}
  async function closeApp() {
    try { await saveQueue.current; await getCurrentWindow().close(); }
    catch(err) { flash(`Could not close safely: ${prettyError(err)}`); }
  }
  async function toggleAutostart() { try { await setAutostart(!autostart); setAutostartState(!autostart); flash(!autostart ? 'Windows startup enabled.' : 'Windows startup disabled.'); } catch(err) { flash(`Could not update startup: ${prettyError(err)}`); } }
  async function changeMaster(event:FormEvent) {
    event.preventDefault();
    if(!currentPassword) return flash('Enter your current master password first.');
    if (!isValidMasterPassword(newMaster)) return flash(MASTER_PASSWORD_HELP);
    if (newMaster !== newMasterConfirm) return flash('Passwords do not match.');
    setChangingMaster(true);
    try {
      await saveQueue.current;
      if(!envelopeRef.current)throw new Error('No active vault.');
      await openVault(envelopeRef.current,currentPassword);
      const salt=randomSalt(); const key=await deriveKey(newMaster,salt); const recovery=await addRecovery(await sealVault(dataRef.current,key,salt),key); const env=recovery.envelope;
      await writeEnvelope(env); keyRef.current={key,salt,iterations:env.iterations}; envelopeRef.current=env;
      setPendingRecovery(recovery.recoveryKey); setCurrentPassword('');setNewMaster(''); setNewMasterConfirm(''); flash('Master password changed. Your old backup still uses the old password.');
    } catch(err) { flash(`Password update failed: ${prettyError(err)}`); }
    finally { setChangingMaster(false); }
  }
  function downloadRecovery() {
    const url=URL.createObjectURL(new Blob([`ALI RECOVERY KEY\n\n${pendingRecovery}\n\nKeep this file private. Anyone with this key and your vault can access your data.\nChoose Forgot password in ALI and enter this key to set a new password.\nKeep an encrypted vault backup too. This key applies to your current vault.\n`],{type:'text/plain'}));
    const link=document.createElement('a'); link.href=url; link.download='ALI-recovery-key.txt'; link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),10000); setPendingRecovery('');
  }
  async function generateRecovery() {
    setChangingMaster(true);
    try {
      await saveQueue.current;
      if(!keyRef.current||!envelopeRef.current) return;
      const result=await addRecovery(envelopeRef.current,keyRef.current.key);
      await writeEnvelope(result.envelope); envelopeRef.current=result.envelope; setPendingRecovery(result.recoveryKey);
    } catch { flash('Could not create recovery key. Please try again.'); }
    finally { setChangingMaster(false); }
  }
  async function resetWithRecovery(event:FormEvent) {
    event.preventDefault(); setAuthError('');
    if(!isValidMasterPassword(master)) return setAuthError(MASTER_PASSWORD_HELP);
    if(master!==confirmMaster) return setAuthError('Passwords do not match.');
    setBusy(true);
    try {
      if(!envelopeRef.current) throw new Error('No vault.');
      const unlocked=await recoverVault(envelopeRef.current,recoveryInput);
      const salt=randomSalt(); const key=await deriveKey(master,salt);
      const result=await addRecovery(await sealVault(unlocked.data,key,salt),key);
      await writeEnvelope(result.envelope); envelopeRef.current=result.envelope;
      keyRef.current={key,salt,iterations:result.envelope.iterations};
      dataRef.current=unlocked.data; setData(unlocked.data); setPendingRecovery(result.recoveryKey);
      setMaster(''); setConfirmMaster(''); setRecoveryInput(''); setRecovering(false); setStage('open'); idleSince.current=Date.now();
    } catch { setAuthError('Recovery failed. Check your key and try again. Your saved vault has not been changed.'); }
    finally { setBusy(false); }
  }
  async function exportBackup() {
    try {
      await saveQueue.current; if (!envelopeRef.current) return;
      const json=JSON.stringify({app:'ALI',backupVersion:1,envelope:envelopeRef.current},null,2);
      const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const anchor=document.createElement('a'); anchor.href=url; anchor.download=`ALI-encrypted-backup-${today()}.json`; anchor.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000); flash('Encrypted backup exported.');
    } catch(err) { flash(`Backup failed: ${prettyError(err)}`); }
  }
  async function importBackup(file:File) {
    if (!await ask({title:'Replace workspace with backup?',description:'All current ALI data will be replaced by the contents of this encrypted backup.',confirmLabel:'Continue',danger:true})) return;
    try {
      const parsed:unknown=JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || !('app' in parsed) || parsed.app!=='ALI' || !('envelope' in parsed)) throw new Error('Not an ALI encrypted backup.');
      const env=(parsed as {envelope:VaultEnvelope}).envelope;
      const pwd=await ask({title:'Unlock encrypted backup',description:'Enter the password used when this backup was created. Your current data stays unchanged if the password is incorrect.',confirmLabel:'Restore backup',password:true}); if(pwd===null)return;
      const unlocked=await openVault(env,pwd);
      await saveQueue.current; await writeEnvelope(env);
      keyRef.current={key:unlocked.key,salt:unlocked.salt,iterations:env.iterations}; envelopeRef.current=env;
      dataRef.current=unlocked.data; setData(unlocked.data); setRevealed([]); flash('Encrypted backup restored.');
    } catch(err) { flash(`Restore failed: ${prettyError(err)}`); }
  }
  function generate() { try { setGenerated(makePassword(genLength,genOptions)); } catch(err) { flash(prettyError(err)); } }
  const setPreference = (value:Partial<VaultData['preferences']>) => update(old=>({...old, preferences:{...old.preferences,...value}}));

  if (stage !== 'open') {
    return <div className="auth-shell"><div className="auth-top" data-tauri-drag-region><Brand/><span>PRIVATE BY DESIGN <ShieldCheck size={14}/></span>{desktop&&<div className="auth-window-actions"><button data-tooltip="Minimize" aria-label="Minimize window" onClick={()=>void minimizeApp()}><Minus size={16}/></button><button data-tooltip="Maximize / restore" aria-label="Maximize or restore window" onClick={()=>void getCurrentWindow().toggleMaximize()}><Square size={14}/></button><button data-tooltip="Close ALI" aria-label="Close ALI" onClick={()=>void closeApp()}><X size={17}/></button></div>}</div>
      <div className="auth-stage"><div className="auth-art"><div className="auth-art-orbit orbit-one"/><div className="auth-art-orbit orbit-two"/><div className="auth-art-monogram"><img src="/ali-logo.png" alt=""/><span className="auth-art-wordmark">ALI</span></div><div className="auth-constellation"><button type="button" className="auth-core" aria-label="Play lock ripple" onClick={()=>setLockRipple(value=>value+1)}>{lockRipple>0&&<span key={lockRipple} className="auth-lock-rings" aria-hidden="true"/>}<LockKeyhole size={28} strokeWidth={1.3}/></button><div className="auth-satellite-orbit orbit-notes"><span className="auth-satellite satellite-notes"><FileText size={17}/>Notes</span></div><div className="auth-satellite-orbit orbit-tasks"><span className="auth-satellite satellite-tasks"><CheckCheck size={17}/>Tasks</span></div><div className="auth-satellite-orbit orbit-vault"><span className="auth-satellite satellite-vault"><KeyRound size={17}/>Vault</span></div></div><div className="auth-art-caption"><span className="auth-art-kicker">ALI / PERSONAL SPACE</span><strong>Your world,<br/>beautifully arranged.</strong><p>Private by nature. Calm by design.</p></div></div>
      <div className="auth-panel"><div className="auth-content"><div className="auth-emblem"><Shield size={18}/></div><span className="auth-eyebrow">YOUR SPACE, SECURED</span>
        <h1>{stage==='setup' ? 'Make ALI yours.' : stage==='failed' ? 'Unable to open vault' : stage==='loading' ? 'Opening ALI' : 'Welcome back.'}</h1>
        <p>{stage==='setup' ? 'Create a master password to protect your personal workspace.' : stage==='failed' ? 'Your existing data has not been modified.' : stage==='loading' ? 'Loading your encrypted workspace...' : 'Enter your master password to unlock your private workspace.'}</p>
        {(stage==='setup'||stage==='unlock') && <form className="auth-form" onSubmit={recovering ? resetWithRecovery : stage==='setup' ? createVault : unlockVault}>
          {recovering&&<label>Recovery key<input required autoComplete="off" value={recoveryInput} onChange={e=>setRecoveryInput(e.target.value)} placeholder="Paste the key from your recovery TXT file"/></label>}<label>{recovering?'New master password':'Master password'} <span className="input-trailing"><input autoFocus required minLength={stage==='setup'||recovering?8:undefined} autoComplete={stage==='setup'||recovering?'new-password':'current-password'} type={showMaster?'text':'password'} value={master} onChange={e=>setMaster(e.target.value)} placeholder="Enter master password"/><IconButton label={showMaster?'Hide password':'Show password'} onClick={()=>setShowMaster(!showMaster)}>{showMaster?<EyeOff size={17}/>:<Eye size={17}/>}</IconButton></span></label>
          {(stage==='setup'||recovering) && <label>Confirm master password<span className="input-trailing"><input aria-label="Confirm master password" required type={showConfirmMaster?'text':'password'} autoComplete="new-password" value={confirmMaster} onChange={e=>setConfirmMaster(e.target.value)} placeholder="Enter password again"/><IconButton label={showConfirmMaster?'Hide confirmation password':'Show confirmation password'} onClick={()=>setShowConfirmMaster(!showConfirmMaster)}>{showConfirmMaster?<EyeOff size={17}/>:<Eye size={17}/>}</IconButton></span></label>}
          {(stage==='setup'||recovering)&&<small className="auth-password-help">{MASTER_PASSWORD_HELP}</small>}{authError && <p className="auth-error"><CircleAlert size={15}/>{authError}</p>}
          <Button type="submit" disabled={busy}>{busy?'Working...':recovering?'Reset password':stage==='setup'?'Create encrypted vault':'Unlock vault'} <ArrowRight size={16}/></Button>
        </form>}
        {stage==='unlock'&&<button className="auth-recovery-link" type="button" disabled={busy} onClick={()=>{setRecovering(!recovering);setMaster('');setConfirmMaster('');setRecoveryInput('');setAuthError('');}}>{recovering?'Back to unlock':'Forgot password? Use recovery key'}</button>}{recovering&&<small className="auth-notice">{envelopeRef.current?.recovery?'Enter your recovery key and choose a new master password.':'No recovery key is configured. Unlock with your password first, then generate one in Security settings.'}</small>}{stage==='failed'&&<p className="auth-error">{authError}</p>}
        {stage==='setup' && <small className="auth-notice">After setup, download your recovery key so you can reset a forgotten password.</small>}
        {!desktop && <small className="auth-notice">Browser demo stores data in memory only. Use the Tauri desktop app to persist data.</small>}
        {installTrackingEnabled&&<small className="auth-notice">ALI reports a random installation ID, app version, OS and first-launch time to count activated installations. No vault contents or hardware identifiers are sent.</small>}
        <div className="auth-specs">AES-256-GCM <span>·</span> LOCAL-FIRST <span>·</span> PRIVATE</div>
      </div></div></div><div className="auth-bottom"><span>[ SYSTEM_STATUS: {stage==='unlock'?'LOCKED':stage==='setup'?'UNINITIALIZED':stage.toUpperCase()} ]</span><span>LOCAL VAULT. NO ACCOUNT. YOUR DATA.</span></div>
    </div>;
  }

  return <div className={`workspace theme-${theme} font-${fontSize} ${collapsedNav?'sidebar-collapsed':''}`} style={accentTokens(data.preferences.accentColor,theme) as React.CSSProperties}>
    {actionDialog}
    {pendingRecovery&&<div className="recovery-download"><ShieldCheck size={20}/><div><strong>Save your recovery key</strong><p>Keep this file private. This new key replaces the previous key for this vault.</p></div><Button onClick={downloadRecovery}><Download size={16}/>Download recovery key</Button></div>}
    <div className="titlebar" data-tauri-drag-region>
      <div className="titlebar-brand" data-tauri-drag-region><IconButton label="Toggle navigation" onClick={()=>{if(window.innerWidth<=1180)setMobileNav(!mobileNav);else setCollapsedNav(!collapsedNav)}}><Menu size={18}/></IconButton><Brand/></div>
      <label className="titlebar-search"><Search size={13}/><input id="global-search" value={search} onFocus={()=>setSearchOpen(true)} onChange={e=>{setSearch(e.target.value);setSearchOpen(true);}} placeholder="Search workspace"/><kbd>Ctrl K</kbd></label>
      {searchOpen&&search.trim()&&<div className="global-suggestions" role="listbox" aria-label="Search suggestions"><div className="suggestions-title">SEARCH RESULTS <button onClick={()=>setSearchOpen(false)} aria-label="Close suggestions"><X size={15}/></button></div>{[
        ...MENU.filter(m=>m.title.toLowerCase().includes(search.toLowerCase())).map(m=>({label:m.title,kind:'Page',open:()=>selectView(m.view)})),
        ...data.tasks.filter(t=>t.title.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(t=>({label:t.title,kind:'Task',open:()=>{selectView('tasks');openDialog('task',t.id)}})),
        ...data.notes.filter(n=>n.title.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(n=>({label:n.title,kind:'Note',open:()=>{selectView('notes');setSelectedNoteId(n.id)}})),
        ...data.secrets.filter(s=>s.title.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(s=>({label:s.title,kind:'Credential',open:()=>{selectView('vault');setSearch(s.title)}})),
        ...(data.jobs||[]).filter(job=>`${job.position} ${job.company}`.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(job=>({label:`${job.position} · ${job.company}`,kind:'Application',open:()=>{selectView('jobs');openDialog('job',job.id)}})),
        ...data.files.filter(f=>f.name.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(f=>({label:f.name,kind:'File',open:()=>{selectView('folders');setSelectedFolderId(f.folderId)}}))
       ].slice(0,9).map((item,index)=><button role="option" aria-selected={false} key={`${item.kind}-${index}`} onClick={()=>{item.open();setSearchOpen(false)}}><Search size={15}/><span>{item.label}</span><small>{item.kind}</small></button>)}</div>}
      <div className="titlebar-controls">
        {desktop && <><button data-tooltip="Minimize" onClick={()=>void minimizeApp()} aria-label="Minimize">—</button><button data-tooltip="Maximize / restore" onClick={()=>void getCurrentWindow().toggleMaximize()} aria-label="Maximize / restore">□</button><button className="close-win" data-tooltip="Close ALI" onClick={()=>void closeApp()} aria-label="Close ALI">×</button></>}
      </div>
    </div>
    <div className="app-layout">
      {mobileNav&&<button className="mobile-backdrop" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
      <aside className={`sidebar ${mobileNav?'sidebar-show':''}`}>
        <div className="profile-line"><button className="avatar avatar-button" data-tooltip="Customize profile" onClick={()=>{selectView('settings');setSettingsTab('account')}} aria-label="Customize profile">{data.preferences.avatarImage?<img src={data.preferences.avatarImage} alt="Profile"/>:initials(displayName)}</button><span data-tooltip={displayName}>{displayName}</span><IconButton label="Toggle appearance" onClick={()=>setPreference({theme:theme==='light'?'dark':'light'})}>{theme==='light'?<Moon size={16}/>:<Sun size={16}/>}</IconButton></div>
        <div className="nav-scroll">
          {(['modules','tools'] as const).map(group=><div className="nav-group" key={group}><p className="nav-heading">{group.toUpperCase()}</p>{MENU.filter(item=>item.group===group).map(item=><button key={item.view} className={`nav-entry ${view===item.view?'nav-selected':''}`} data-tooltip={item.title} onClick={()=>selectView(item.view)} aria-label={item.title}><item.icon size={16} strokeWidth={1.75}/><span>{item.title}</span>{item.view==='tasks'&&openTasks>0&&<small className="nav-badge">{openTasks}</small>}</button>)}</div>)}
        </div>
        <div className="nav-bottom">{MENU.filter(item=>item.group==='footer').map(item=><button key={item.view} className={`nav-entry ${view===item.view?'nav-selected':''}`} data-tooltip={item.title} onClick={()=>selectView(item.view)} aria-label={item.title}><item.icon size={16} strokeWidth={1.75}/><span>{item.title}</span></button>)}<button className="nav-entry" onClick={()=>void lockVault()}><Lock size={16}/><span>Lock</span></button></div>
      </aside>
      <main className="main-area">
        {view==='dashboard'&&<div className="page dashboard-page ali-dashboard">
          <header className="dashboard-heading"><div><span className="eyebrow">YOUR PERSONAL WORKSPACE / OVERVIEW</span><h1>{greeting}, {displayName.trim() || 'ALI'}<span className="heading-period">.</span></h1><p>A clearer view of your day, in one space.</p></div><div className="dashboard-header-actions"><span className="date-label"><CalendarDays size={17}/>{now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</span><button className="dashboard-create" onClick={()=>openDialog('task')}><Plus size={18}/> New task</button></div></header>
          {finance.missing>0&&<div className="fx-notice" role="status">{finance.online?'Historical conversion incomplete.':'Offline: historical conversion incomplete.'} {finance.missing} transaction(s) need a cached rate or original currency confirmation. <button onClick={()=>{selectView('settings');setSettingsTab('data');}}>Review currency settings</button></div>}
          <div className="ali-dashboard-grid ali-dashboard-spacious">
            <div className="ali-dashboard-main" aria-label="Overview and financial charts">
              <div className="ali-kpis">
                <button className="metric" onClick={()=>selectView('vault')}><span className="kpi-name">Secure credentials</span><strong>{data.secrets.length.toLocaleString()}</strong><small>Local vault</small></button>
                <button className="metric metric-tasks" onClick={()=>selectView('tasks')}><span className="kpi-name">Open tasks</span><strong>{openTasks.toLocaleString()}</strong><small>Stay on track</small></button>
                <button className="metric" onClick={()=>selectView('income')}><span className="kpi-name">Monthly income</span><strong data-tooltip={money(thisMonthIncome)} className="money-metric">{compactMoney(thisMonthIncome,currency)}</strong><small>This month</small></button>
                <button className="metric" onClick={()=>selectView('expenses')}><span className="kpi-name">Monthly expenses</span><strong data-tooltip={money(thisMonthExpenses)} className="money-metric">{compactMoney(thisMonthExpenses,currency)}</strong><small>This month</small></button>
              </div>
              <div className="cashflow-clock-split"><section className={`panel ali-chart-panel${!data.incomes.length&&!data.expenses.length?' financial-empty-panel':''}`}><div className="panel-header"><div><span className="eyebrow">FINANCIAL PULSE</span><h2>Cash flow <span className="chart-period">/ Last 6 months</span></h2></div><button className="inline-link" onClick={()=>selectView('expenses')}>Details <ArrowUpRight size={17}/></button></div><div className="cashflow-clock-chart">{!data.incomes.length&&!data.expenses.length?<EmptyCashflowChart onIncome={()=>openDialog('income')} onExpense={()=>openDialog('expense')}/>:<><CashflowChart incomes={financialData.incomes} expenses={financialData.expenses} currencyCode={currency}/><div className="cash-flow-summary"><span>Income <strong>{money(thisMonthIncome)}</strong></span><span>Expenses <strong>{money(thisMonthExpenses)}</strong></span><span>Net cash flow <strong>{money(subtractAmounts(thisMonthIncome,thisMonthExpenses))}</strong></span></div></>}</div></section><WorldClocks value={data.preferences.worldClocks} format={data.preferences.clockFormat} mainClock={data.preferences.mainClock} onMainClock={mainClock=>setPreference({mainClock})} onFormat={clockFormat=>setPreference({clockFormat})} onChange={worldClocks=>setPreference({worldClocks})}/></div>
            </div>
            <aside className="ali-dashboard-rail" aria-label="Tasks, notes and recent activity">
              <DashboardSpotify/>
              <section className="panel ali-widget ali-tasks-widget"><div className="panel-header"><div><span className="eyebrow">FOCUS / 01</span><h2>Upcoming tasks</h2></div><button className="inline-link" onClick={()=>selectView('tasks')}>All tasks</button></div><div className="compact-tasks">{upcoming.length?upcoming.slice(0,3).map(t=><button key={t.id} className="compact-task" onClick={()=>openDialog('task',t.id)}><i className={`priority-indicator pri-${t.priority}`}/><span>{t.title}</span><small>{shortDate(t.dueDate)}</small></button>):<div className="ali-widget-empty"><CheckCheck size={20}/><span>No upcoming tasks</span><button onClick={()=>openDialog('task')}>Add one</button></div>}</div></section>
              <section className="panel ali-widget ali-notes-widget"><div className="panel-header"><div><span className="eyebrow">QUICK ACCESS / 02</span><h2>Notes</h2></div><button className="inline-link" onClick={()=>selectView('notes')}>See notes</button></div><div className="ali-notes-list">{data.notes.length?data.notes.slice(0,2).map(n=><button key={n.id} onClick={()=>{selectView('notes');setSearch(n.title);}}><FileText size={16}/><span>{n.title}</span><ArrowUpRight size={15}/></button>):<button onClick={()=>openDialog('note')}><Plus size={16}/> Write your first note <ArrowUpRight size={15}/></button>}</div></section>
              <section className="panel ali-widget ali-activity-widget"><div className="panel-header"><div><span className="eyebrow">RECENT / 03</span><h2><Activity size={18}/> Activity</h2></div><button className="inline-link" onClick={()=>selectView('activity')}>View log</button></div><div className="ali-activity-preview">{data.activity.length?<><span className="activity-pulse"/>{data.activity[0]?.action}<time>{new Date(data.activity[0]?.timestamp||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</time></>:<><span className="activity-pulse"/>You're all caught up <time>Today</time></>}</div></section>


            </aside>
          </div>
        </div>}

        {view==='tasks'&&<TasksWorkspace tasks={data.tasks} onCreate={()=>openDialog('task')} onEdit={id=>openDialog('task',id)} onDelete={id=>deleteItem('task',id)} onStatus={taskStatus} onMove={moveTask} onUpdate={(id,fields)=>update(old=>({...old,tasks:old.tasks.map(task=>task.id===id?{...task,...fields}:task)}),{type:'task',action:'Updated task details'})}/>}

        {view==='vault'&&<div className="page vault-page"><div className="page-heading"><div><h1>My Vault <small>· {data.secrets.length} credentials</small></h1><p>Your credentials, encrypted and private.</p></div><div className="heading-actions"><AppSelect className="select-filter" value={vaultFolderFilter} onChange={e=>setVaultFolderFilter(e.target.value)}><option value="all">All credentials</option><option value="favorites">Favorites</option>{data.folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</AppSelect><label className="local-search"><Search size={15}/><input value={search} placeholder="Search credentials..." onChange={e=>setSearch(e.target.value)}/></label><Button onClick={()=>openDialog('secret')}><Plus size={15}/>New</Button></div></div>
          <div className={visibleSecrets.length?'credential-grid':'table-list'}>{visibleSecrets.length ? visibleSecrets.map(secret=><CredentialCard key={secret.id} secret={secret} revealed={revealed.includes(secret.id)} onReveal={()=>setRevealed(ids=>ids.includes(secret.id)?ids.filter(id=>id!==secret.id):[...ids,secret.id])} onCopy={()=>void copy(secret.password)} onFavorite={()=>favoriteItem('secret',secret.id)} onEdit={()=>openDialog('secret',secret.id)} onDelete={()=>deleteItem('secret',secret.id)}/>) : <Empty icon={KeyRound} title="No credentials found" description={q?'Try a different search.':'Save your first encrypted credential.'} action={!q&&<Button onClick={()=>openDialog('secret')}><Plus size={14}/>Add credential</Button>}/>}</div>
        </div>}

        {view==='notes'&&<NotesWorkspace selectedId={selectedNoteId} notes={data.notes} folders={data.folders} onCreate={()=>openDialog('note')} onSave={saveInlineNote} onDelete={id=>deleteItem('note',id)} onFavorite={id=>favoriteItem('note',id)}/>}

        {view==='jobs'&&<JobsWorkspace jobs={data.jobs||[]} onCreate={()=>openDialog('job')} onEdit={id=>openDialog('job',id)} onDelete={id=>void deleteJob(id)} onStatus={(id,status)=>update(old=>({...old,jobs:(old.jobs||[]).map(job=>job.id===id?{...job,status,updatedAt:new Date().toISOString()}:job)}),{type:'job',action:'Updated application status'})}/>}
        {view==='calendar'&&<CalendarWorkspace tasks={data.tasks} events={data.events} initialMonth={calendarMonth} onAddEvent={(date,time)=>{setCalendarEventTime(time||'09:00');setCalendarEventDate(date);openDialog('event',undefined,date)}} onEditTask={id=>openDialog('task',id)} onEditEvent={id=>openDialog('event',id)}/>}

        {finance.missing>0&&['income','expenses'].includes(view)&&<div className="fx-notice" role="status">{finance.online?'Historical conversion incomplete.':'Offline: historical conversion incomplete.'} {finance.missing} transaction(s) need a cached rate or original currency confirmation. <button onClick={()=>{selectView('settings');setSettingsTab('data');}}>Review currency settings</button></div>}
        {view==='income'&&<div className="page"><div className="page-heading"><div><h1>Income <small>· {data.incomes.length} entries</small></h1><p>Understand where your money comes from.</p></div><div className="heading-actions"><label className="local-search"><Search size={15}/><input placeholder="Search income..." value={search} onChange={e=>setSearch(e.target.value)}/></label><Button onClick={()=>openDialog('income')}><Plus size={15}/>Log income</Button></div></div>
          <div className="financial-stats"><div className="financial-stat"><span>This month</span><strong>{money(thisMonthIncome)}</strong><small>Recorded this month</small></div><div className="financial-stat"><span>All-time</span><strong>{money(totalIncome)}</strong><small>All recorded income</small></div><div className="financial-stat"><span>Entries</span><strong>{data.incomes.length}</strong><small>Income transactions</small></div></div>
          <section className="panel finance-chart"><div className="panel-header"><h2>Income activity</h2><span className="tiny-chip">Last 6 months</span></div><CashflowChart incomes={financialData.incomes} expenses={[]} currencyCode={currency}/></section>
          <section className="panel transaction-panel"><div className="panel-header"><h2>Income history</h2><span className="muted-label">{visibleIncome.length} entries</span></div><div className="transaction-head"><span>DATE</span><span>SOURCE</span><span>CATEGORY</span><span>AMOUNT</span><span></span></div>{visibleIncome.length?visibleIncome.slice((Math.min(incomePage,Math.max(1,Math.ceil(visibleIncome.length/incomeRows)))-1)*incomeRows,Math.min(incomePage,Math.max(1,Math.ceil(visibleIncome.length/incomeRows)))*incomeRows).map(entry=><div className="transaction-row" key={entry.id}><span className="tran-date">{fullDate(entry.date)}</span><strong>{entry.source}</strong><span><span className="tag">{entry.category}</span></span><strong className="tran-amount" data-tooltip={finance.describe(data.incomes.find(item=>item.id===entry.id)!)}>+{money(entry.amount)}</strong><span className="row-actions"><IconButton label="Edit income" onClick={()=>openDialog('income',entry.id)}><Edit3 size={15}/></IconButton><IconButton label="Delete income" danger onClick={()=>deleteItem('income',entry.id)}><Trash2 size={15}/></IconButton></span></div>):<Empty icon={TrendingUp} title="No income recorded" description="Log a payment to see it here." action={<Button onClick={()=>openDialog('income')}><Plus size={14}/>Log income</Button>}/>}<div className="income-pagination"><label>Rows per page <AppSelect value={incomeRows} onChange={e=>{setIncomeRows(Number(e.target.value));setIncomePage(1)}}>{[10,25,50].map(n=><option key={n} value={n}>{n}</option>)}</AppSelect></label><span>{visibleIncome.length===0?'0':(Math.min(incomePage,Math.max(1,Math.ceil(visibleIncome.length/incomeRows)))-1)*incomeRows+1}–{Math.min(visibleIncome.length,Math.min(incomePage,Math.max(1,Math.ceil(visibleIncome.length/incomeRows)))*incomeRows)} of {visibleIncome.length}</span><button disabled={incomePage<=1} onClick={()=>setIncomePage(p=>p-1)}><ChevronLeft size={18}/></button><button disabled={incomePage>=Math.ceil(visibleIncome.length/incomeRows)} onClick={()=>setIncomePage(p=>p+1)}><ChevronRight size={18}/></button></div></section>
        </div>}

        {view==='expenses'&&<ExpensesWorkspace describe={id=>finance.describe(data.expenses.find(item=>item.id===id)!)} expenses={financialData.expenses} currency={currency} search={search} onSearch={setSearch} onCreate={()=>openDialog('expense')} onEdit={id=>openDialog('expense',id)} onDelete={id=>void deleteItem('expense',id)} chart={data.expenses.length?<CashflowChart incomes={[]} expenses={financialData.expenses} currencyCode={currency}/>:<EmptyCashflowChart onIncome={()=>openDialog('income')} onExpense={()=>openDialog('expense')}/>} breakdown={<ExpenseBreakdown expenses={financialData.expenses.filter(expense=>expense.date.startsWith(currentMonth))} currency={currency}/>}/>}

        {view==='folders'&&<><input ref={fileInput} type="file" multiple className="sr-only" aria-label="Import documents" onChange={e=>{void importFiles(e.target.files,importFolderId);e.currentTarget.value=''}}/><input ref={zipInput} type="file" multiple accept=".zip,application/zip,application/x-zip-compressed" className="sr-only" aria-label="Upload ZIP archives" onChange={e=>{void importFiles(e.target.files,importFolderId);e.currentTarget.value=''}}/><input ref={element=>{folderInput.current=element;if(element)element.setAttribute('webkitdirectory','');}} type="file" multiple className="sr-only" aria-label="Upload directory" onChange={e=>{void importFiles(e.target.files,importFolderId,true);e.currentTarget.value=''}}/><FoldersWorkspace onCopy={value=>void copy(value)} onTransfer={transferItems} onRemove={removeItems} uploading={uploading} onCreateItem={(kind,folderId)=>openDialog(kind,undefined,undefined,undefined,folderId)} onUpload={(id,mode)=>{setImportFolderId(id);(mode==='folder'?folderInput:mode==='zip'?zipInput:fileInput).current?.click()}} initialFolderId={selectedFolderId} folders={data.folders} files={data.files} notes={data.notes} secrets={data.secrets} secretCounts={id=>data.secrets.filter(s=>s.folderId===id).length} noteCounts={id=>data.notes.filter(n=>n.folderId===id).length} onCreate={(parentId,kind)=>{setFolderParent(parentId);setFolderKind(kind);openDialog('folder')}} onEdit={id=>openDialog('folder',id)} onDelete={id=>void removeItems([{kind:'folder',id}])} onDownload={downloadFile} onDeleteFile={id=>void removeItems([{kind:'file',id}])} onOpenItem={(kind,id)=>openDialog(kind,id)}/></>}

        {view==='favorites'&&<div className="page"><div className="page-heading"><div><h1>Favorites <small>· {visibleFavorites.length+(data.links?.length||0)} saved</small></h1><p>Quick access to starred credentials, notes and websites.</p></div></div><FavoriteLinks value={data.links||[]} onChange={links=>update(old=>({...old,links}))} onConfirmDelete={async name=>!!await ask({title:`Delete ${name}?`,description:'Remove this website from Favorites.',confirmLabel:'Delete',danger:true})}/>{visibleFavorites.length?<div className="table-list">{visibleFavorites.map(item=><div className="vault-row" key={item.id}><span className="site-icon">{item.kind==='secret'?<KeyRound size={17}/>:<FileText size={17}/>}</span><div className="vault-info"><strong>{item.title}</strong><small>{item.kind==='secret'?'Credential':'Note'}</small></div><div className="row-actions"><IconButton label="Open item" onClick={()=>openDialog(item.kind,item.id)}><ArrowUpRight size={16}/></IconButton><IconButton label="Remove from favorites" onClick={()=>favoriteItem(item.kind,item.id)}><Star size={16} fill="currentColor"/></IconButton></div></div>)}</div>:<Empty icon={Heart} title="No favorites yet" description="Star a note or credential to keep it handy."/>}</div>}

        {view==='generator'&&<div className="page"><div className="page-heading"><div><h1>Generate Password</h1><p>Create unique passwords with secure on-device randomness.</p></div></div><div className="generator-layout"><section className="panel generator-main"><div className="panel-header"><h2><Shuffle size={17}/>Password generator</h2><span className="tiny-chip">On-device</span></div><div className="generated-box"><span>{generated||'Click Generate to create a password'}</span><div><IconButton label="Regenerate" onClick={generate}><RefreshCw size={17}/></IconButton><IconButton label="Copy password" disabled={!generated} onClick={()=>void copy(generated)}><Copy size={17}/></IconButton></div></div><div className="generator-control"><label>Password length <strong>{genLength}</strong></label><input aria-label="Password length" type="range" min={8} max={64} value={genLength} onChange={e=>setGenLength(Number(e.target.value))}/><div className="length-ends"><small>8</small><small>64</small></div></div><p className="form-caption">CHARACTER TYPES</p><div className="generator-options">{([['lower','Lowercase letters'],['upper','Uppercase letters'],['numbers','Numbers'],['symbols','Symbols']] as const).map(([key,text])=><label key={key}><input type="checkbox" checked={genOptions[key]} onChange={e=>setGenOptions({...genOptions,[key]:e.target.checked})}/>{text}</label>)}</div><div className="generator-actions"><Button onClick={generate}><Shuffle size={16}/>Generate password</Button><Button variant="outline" disabled={!generated} onClick={()=>openDialog('secret',undefined,undefined,generated)}><LockKeyhole size={15}/>Save to vault</Button></div></section><aside className="panel generator-info"><ShieldCheck size={25}/><h2>Privacy by default.</h2><p>ALI uses the operating system's cryptographic random-number generator through Web Crypto. Generated passwords are not sent to any server.</p><div className="info-separator"/><p><Check size={15}/>A unique password for every account</p><p><Check size={15}/>Locally encrypted when saved</p><p><Check size={15}/>Clipboard auto-clear in desktop mode</p></aside></div></div>}

        {view==='activity'&&<div className="page"><div className="page-heading"><div><h1>Activity Log <small>· last {data.activity.length} changes</small></h1><p>Recent changes to your local workspace, without recording actual passwords.</p></div></div><section className="panel activity-panel">{visibleActivity.length?visibleActivity.map(a=><div className="activity-row" key={a.id}><span className="activity-symbol"><Activity size={15}/></span><div><strong>{a.action}</strong><small>{a.type.toUpperCase()}</small></div><time>{new Date(a.timestamp).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time></div>):<Empty icon={Activity} title="No activity yet" description="Changes appear as you start using ALI."/>}</section></div>}

        {view==='settings'&&<div className="page settings-page"><h1>Settings</h1><div className="settings-layout"><nav className="settings-nav">{([{tab:'account',icon:KeyRound,label:'Account'},{tab:'appearance',icon:Sun,label:'Appearance'},{tab:'security',icon:ShieldCheck,label:'Security'},{tab:'data',icon:FileText,label:'Data'}] as const).map(s=><button className={settingsTab===s.tab?'selected':''} key={s.tab} onClick={()=>setSettingsTab(s.tab)}><s.icon size={16}/><span>{s.label}</span></button>)}</nav><div className="settings-content">
          {settingsTab==='account'&&<><div className="settings-line"><div><strong>Profile picture</strong><small>Initials avatar stored locally in your encrypted profile.</small></div><label className="profile-image-picker"><span className="large-avatar">{data.preferences.avatarImage?<img src={data.preferences.avatarImage} alt="Profile"/>:initials(displayName)}</span><span className="tiny-chip">Change photo</span><input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>500*1024){flash('Profile images must be smaller than 500 KB.');return;}const reader=new FileReader();reader.onload=()=>setPreference({avatarImage:String(reader.result)});reader.readAsDataURL(f)}}/></label></div><div className="settings-line"><div><strong>Display name</strong><small>Used in the sidebar and dashboard greeting.</small></div><input aria-label="Display name" maxLength={50} className="setting-input" value={displayName} onChange={e=>setPreference({displayName:e.target.value})} onBlur={()=>{if(!displayName.trim())setPreference({displayName:'ALI'});}}/></div><div className="settings-line"><div><strong>Workspace</strong><small>ALI is a local-only account-free app.</small></div><span className="tiny-chip"><Lock size={13}/>Local</span></div></>}
          {settingsTab==='appearance'&&<><div className="settings-line"><div><strong>Theme</strong><small>Switch between light and dark modes.</small></div><div className="segmented"><button className={theme==='light'?'selected':''} onClick={()=>setPreference({theme:'light'})}><Sun size={14}/>Light</button><button className={theme==='dark'?'selected':''} onClick={()=>setPreference({theme:'dark'})}><Moon size={14}/>Dark</button></div></div><div className="settings-line"><div><strong>Accent theme</strong><small>Choose the color used for active elements and primary actions.</small></div><ColorPalette value={data.preferences.accentColor||(theme==='dark'?'#a3bffc':'#507ad2')} onChange={accentColor=>setPreference({accentColor})}/></div><div className="settings-line"><div><strong>Semantic labels</strong><small>Monochrome surfaces with restrained colors for status, priority and information.</small></div><div className="accent-preview"><span className="semantic-badge badge-blue">Info</span><span className="semantic-badge badge-green">Done</span><span className="semantic-badge badge-yellow">Pending</span><span className="semantic-badge badge-red">Urgent</span></div></div><div className="settings-line"><div><strong>Font size</strong><small>Adjust readable UI scaling.</small></div><div className="segmented">{(['small','medium','large'] as FontSize[]).map(s=><button key={s} className={fontSize===s?'selected':''} onClick={()=>setPreference({fontSize:s})}>{s[0].toUpperCase()+s.slice(1)}</button>)}</div></div><div className="settings-line"><div><strong>Typography system</strong><small>Two typefaces across the interface.</small></div><strong className="settings-value">Space Grotesk / Anthropic Mono</strong></div><div className="typography-showcase" aria-label="Typography preview">
              <div className="type-sample"><span className="type-kicker">01 / UI + HEADINGS</span><strong className="type-geist">Space Grotesk</strong><small>Navigation, headings, cards, controls, and content</small></div>
              <div className="type-sample"><span className="type-kicker">02 / DATA + META</span><strong className="type-pixel">09:41 · ₱1,234</strong><small>Anthropic Mono; JetBrains Mono fallback</small></div>
            </div></>}
          {settingsTab==='security'&&<><div className="settings-line"><div><strong>Recovery key</strong><small>Generate a new recovery key. This replaces your previous key.</small></div><Button variant="outline" disabled={changingMaster} onClick={()=>void generateRecovery()}>Generate recovery key</Button></div><div className="settings-line"><div><strong>Launch at Windows startup</strong><small>Open ALI when you sign into Windows. Vault remains locked.</small></div><Toggle label="Launch at Windows startup" checked={autostart} disabled={!desktop} onClick={()=>void toggleAutostart()}/></div><div className="settings-line"><div><strong>Auto-lock</strong><small>Lock the entire workspace after inactivity.</small></div><AppSelect className="select-filter" value={data.preferences.idleLockMinutes} onChange={e=>setPreference({idleLockMinutes:Number(e.target.value)})}><option value={1}>1 minute</option><option value={5}>5 minutes</option><option value={15}>15 minutes</option><option value={30}>30 minutes</option></AppSelect></div><div className="settings-line"><div><strong>Windows task notifications</strong><small>Opt-in reminders for due tasks while ALI is unlocked and running. Notification text never includes task titles.</small></div><div className="settings-notification-controls"><Toggle label="Enable Windows task notifications" checked={taskReminders} disabled={!desktop} onClick={()=>void toggleTaskReminders()}/><Button variant="outline" disabled={!desktop} onClick={()=>void notifyTest()}><Bell size={14}/>Test notification</Button></div></div><div className="settings-line"><div><strong>Lock workspace</strong><small>Require your master password again.</small></div><Button variant="outline" onClick={()=>void lockVault()}><Lock size={14}/>Lock now</Button></div><form className="settings-password-form password-settings" onSubmit={e=>void changeMaster(e)}>
 <div className="password-settings-heading"><h2>Change master password</h2><p>Enter your current password, then choose a new one. Your vault will be re-encrypted securely.</p></div>
 <div className="password-settings-fields">
  <label className="password-current">Current password<span className="input-trailing"><input type={showCurrentPassword?'text':'password'} autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} placeholder="Enter current password"/><IconButton label={showCurrentPassword?'Hide current password':'Show current password'} onClick={()=>setShowCurrentPassword(!showCurrentPassword)}>{showCurrentPassword?<EyeOff size={17}/>:<Eye size={17}/>}</IconButton></span></label>
  <label>New password<span className="input-trailing"><input type={showNewPassword?'text':'password'} minLength={8} autoComplete="new-password" required value={newMaster} onChange={e=>setNewMaster(e.target.value)} placeholder="Enter new password" aria-describedby="password-settings-help"/><IconButton label={showNewPassword?'Hide new password':'Show new password'} onClick={()=>setShowNewPassword(!showNewPassword)}>{showNewPassword?<EyeOff size={17}/>:<Eye size={17}/>}</IconButton></span></label>
  <label>Confirm new password<span className="input-trailing"><input aria-label="Confirm new password" type={showNewMasterConfirm?'text':'password'} minLength={8} autoComplete="new-password" required value={newMasterConfirm} onChange={e=>setNewMasterConfirm(e.target.value)} placeholder="Enter new password again"/><IconButton label={showNewMasterConfirm?'Hide confirmation password':'Show confirmation password'} onClick={()=>setShowNewMasterConfirm(!showNewMasterConfirm)}>{showNewMasterConfirm?<EyeOff size={17}/>:<Eye size={17}/>}</IconButton></span></label>
 </div>
 <p className="password-settings-help" id="password-settings-help">{MASTER_PASSWORD_HELP}</p>
 <div className="password-settings-actions"><Button type="submit" disabled={changingMaster}>{changingMaster?'Updating…':'Update password'}</Button><span>You’ll receive a replacement recovery key after changing your password.</span></div>
</form></>}
          {settingsTab==='data'&&<><CurrencySettings currency={currency} onChange={currency=>setPreference({currency})} finance={finance} records={[...data.incomes,...data.expenses]} onEdit={(id,kind)=>openDialog(kind,id)}/><div className="settings-line"><div><strong>Encrypted backup</strong><small>Export all modules together in an AES-256-GCM encrypted file.</small></div><Button variant="outline" onClick={()=>void exportBackup()}><Download size={14}/>Export backup</Button></div><div className="settings-line"><div><strong>Restore backup</strong><small>Import a previous ALI backup. This REPLACES current data.</small></div><label className="button button-outline file-picker"><FileText size={14}/>Import<input hidden type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void importBackup(f);e.currentTarget.value='';}}/></label></div><div className="settings-line"><div><strong>Storage</strong><small>Local encrypted file · no account or sync server.</small></div><span className="semantic-badge badge-green"><ShieldCheck size={14}/>Protected</span></div></>}
          </div></div></div>}
      </main>
    </div>
    {dialog?.kind==='job'&&<Modal title={dialog.id?'Edit application':'New application'} onClose={()=>setDialog(null)}><JobForm initial={(data.jobs||[]).find(job=>job.id===dialog.id)} onSave={saveJob} onClose={()=>setDialog(null)}/></Modal>}
    {dialog?.kind==='event'&&dialog.id&&!dialog.editing&&data.events.find(event=>event.id===dialog.id)&&<Modal title="Event preview" onClose={()=>setDialog(null)}><div className="task-preview">{(()=>{const event=data.events.find(event=>event.id===dialog.id)!;return <><span className="muted-label">{event.category}</span><h2>{event.title}</h2><dl className="task-preview-dates"><div><dt>Start date</dt><dd>{fullDate(event.date)}</dd></div><div><dt>Start time</dt><dd>{event.start||'All day'}</dd></div><div><dt>End date</dt><dd>{fullDate(event.endDate||event.date)}</dd></div><div><dt>End time</dt><dd>{event.end||'—'}</dd></div></dl><p className="task-preview-description">{event.notes||'No notes.'}</p><div className="modal-actions"><Button variant="outline" onClick={()=>setDialog(null)}>Close</Button><Button onClick={()=>setDialog({...dialog,editing:true})}><Edit3 size={15}/>Edit event</Button></div></>;})()}</div></Modal>}
    {dialog?.kind==='event'&&(!dialog.id||dialog.editing)&&<CalendarEventForm key={dialog.id||calendarEventDate} initial={data.events.find(e=>e.id===dialog.id)} date={dialog.date} time={calendarEventTime} onClose={()=>setDialog(null)} onSave={saveEvent}/>}
    {dialog?.kind==='task'&&dialog.id&&!dialog.editing&&data.tasks.find(t=>t.id===dialog.id)&&<Modal title="Task preview" onClose={()=>setDialog(null)}><div className="task-preview">{(()=>{const task=data.tasks.find(t=>t.id===dialog.id)!;return <><div className="task-preview-meta"><span>{task.status.replaceAll('-',' ')}</span><span className={`priority-pill pri-${task.priority}`}>{task.priority} priority</span></div><h2>{task.title}</h2><p className="task-preview-description">{task.description||'No description.'}</p><TaskProgress items={task.checklist||[]}/><dl className="task-preview-dates"><div><dt>Start date</dt><dd>{shortDate(task.startDate)} {task.startTime}</dd></div><div><dt>Due date</dt><dd>{shortDate(task.dueDate)} {task.dueTime}</dd></div><div><dt>Assignee</dt><dd>{task.assignee||'Me'}</dd></div><div><dt>Type / tags</dt><dd>{task.tags?.join(', ')||'General'}</dd></div></dl><TaskChecklist items={task.checklist||[]} onChange={checklist=>update(old=>({...old,tasks:old.tasks.map(t=>t.id===task.id?{...t,checklist}:t)}),{type:'task',action:'Updated task checklist'})}/><div className="modal-actions"><button type="button" className="button button-outline task-delete-action" onClick={()=>void deleteItem('task',task.id)}><Trash2 size={15}/>Delete task</button><Button variant="outline" onClick={()=>setDialog(null)}>Close</Button><Button onClick={()=>setDialog({...dialog,editing:true})}><Edit3 size={16}/>Edit task</Button></div></>;})()}</div></Modal>}
    {dialog?.kind==='task'&&(!dialog.id||dialog.editing)&&<TaskForm key={dialog.id??`new-${dialog.date??'default'}`} date={dialog.date} initial={data.tasks.find(t=>t.id===dialog.id)} onDelete={()=>{if(dialog.id)void deleteItem('task',dialog.id);}} onClose={()=>setDialog(null)} onSave={saveTask}/>}
    {dialog?.kind==='secret'&&<SecretForm key={dialog.id??'new'} initial={data.secrets.find(s=>s.id===dialog.id)} suggestedPassword={dialog.suggestedPassword} defaultFolderId={dialog.folderId} folders={data.folders} onGeneratePassword={()=>makePassword(genLength,genOptions)} onClose={()=>setDialog(null)} onSave={saveSecret}/>}
    {dialog?.kind==='note'&&<NoteForm defaultFolderId={dialog.folderId} key={dialog.id??'new'} initial={data.notes.find(n=>n.id===dialog.id)} folders={data.folders} onClose={()=>setDialog(null)} onSave={saveNote}/>}
    {dialog?.kind==='folder'&&<FolderForm key={dialog.id??'new'} initial={data.folders.find(f=>f.id===dialog.id)} initialKind={folderKind} parentId={folderParent} onClose={()=>setDialog(null)} onSave={saveFolder}/>}
    {(dialog?.kind==='income'||dialog?.kind==='expense')&&<TransactionForm key={dialog.id??dialog.kind} kind={dialog.kind} initial={dialog.kind==='income'?data.incomes.find(i=>i.id===dialog.id):data.expenses.find(x=>x.id===dialog.id)} currencyCode={currency} onClose={()=>setDialog(null)} onSave={saveTransaction}/>}
    {changingMaster&&<div className="busy-overlay" role="status">Re-encrypting vault…</div>}
    <ToastViewport toasts={toasts} onDismiss={id=>setToasts(old=>old.filter(t=>t.id!==id))}/>
  </div>;
}

/** Local, keyboard-accessible financial chart with hover and click-to-pin inspection. */
function CashflowChart({ incomes, expenses, currencyCode }: { incomes: Income[]; expenses: Expense[]; currencyCode: string }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);
  const id = useId().replace(/:/g, '');
  const plotRef=useRef<SVGSVGElement>(null);
  const [plotHeight,setPlotHeight]=useState(205);
  useEffect(()=>{const svg=plotRef.current;if(!svg)return;const observer=new ResizeObserver(()=>{const rect=svg.getBoundingClientRect();if(rect.width>0&&rect.height>0)setPlotHeight(Math.max(90,rect.height/rect.width*650));});observer.observe(svg);return()=>observer.disconnect();},[incomes.length,expenses.length]);
  const plotBottom=plotHeight-37;

  const months = Array.from({length:6}, (_,i) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth()-5+i);
    const key = monthKey(date);
    return {
      key,
      label: date.toLocaleDateString('en-US',{month:'short'}),
      income: sumAmounts(incomes.filter(x=>x.date.startsWith(key))),
      expense: sumAmounts(expenses.filter(x=>x.date.startsWith(key)))
    };
  });
  const incomplete=[...incomes,...expenses].some(item=>!Number.isFinite(item.amount));
  const max=Math.max(1,...months.map(m=>Math.max(m.income,m.expense)));
  const point=(which:'income'|'expense',i:number)=>({x:40+i*110,y:plotBottom-months[i][which]/max*(plotBottom-23)});
  const smooth=(which:'income'|'expense')=>{
    const pts=months.map((_,i)=>point(which,i));
    return pts.reduce((out,p,i)=>i===0?`M ${p.x} ${p.y}`:out+` Q ${(pts[i-1].x+p.x)/2} ${pts[i-1].y} ${p.x} ${p.y}`,'');
  };
  const area=(which:'income'|'expense')=>smooth(which)+` L 590 ${plotBottom} L 40 ${plotBottom} Z`;
  const amountLabel=moneyFormat(max,currencyCode).replace('.00','');
  const activeIndex = pinnedIndex ?? hoverIndex;
  if(incomplete)return <div className="simple-empty">Historical currency conversion unavailable. Review currency settings to sync rates or confirm original currencies.</div>;
  if (months.every(m=>m.income===0&&m.expense===0)) return <div className="empty-chart"><TrendingUp size={24}/><strong>Your chart starts here</strong><small>Log income or expenses to see monthly trends.</small><div className="chart-months">{months.map(m=><span key={m.key}>{m.label}</span>)}</div></div>;
  return <div className="chart-wrapper chart-interactive" onMouseLeave={()=>setHoverIndex(null)} onKeyDown={e=>{if(e.key==='Escape'){setPinnedIndex(null);setHoverIndex(null);}}}>
    <div className="chart-hint">{pinnedIndex===null ? 'Hover for details · Click to lock' : 'Point locked · Click again or press Esc'}</div>
    <svg ref={plotRef} viewBox={`0 0 650 ${plotHeight}`} role="group" aria-label="Six-month income and expense activity. Focus or hover a month for details; click or press Enter to pin, Escape to unlock.">
      <defs>
        <linearGradient id={`incomeTrail-${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".06"/><stop offset="52%" stopColor="var(--accent)" stopOpacity=".37"/><stop offset="100%" stopColor="var(--accent)" stopOpacity=".98"/></linearGradient>
        <linearGradient id={`expenseTrail-${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--muted)" stopOpacity=".03"/><stop offset="100%" stopColor="var(--muted)" stopOpacity=".66"/></linearGradient>
        <linearGradient id={`areaFade-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".12"/><stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/></linearGradient>
      </defs>
      <line x1="36" y1="23" x2="590" y2="23"/><line x1="36" y1={(23+plotBottom)/2} x2="590" y2={(23+plotBottom)/2}/><line x1="36" y1={plotBottom} x2="590" y2={plotBottom}/>
      {incomes.length>0&&<><path d={area('income')} fill={`url(#areaFade-${id})`}/><path className="chart-income chart-trail" d={smooth('income')} stroke={`url(#incomeTrail-${id})`}/></>}
      {expenses.length>0&&<path className="chart-expense chart-trail" d={smooth('expense')} stroke={`url(#expenseTrail-${id})`}/>}
      {activeIndex!==null && <>
        <line className="chart-focus-line" x1={point('income',activeIndex).x} x2={point('income',activeIndex).x} y1="20" y2={plotBottom} />
        {incomes.length>0 && <circle className="chart-focus-dot" cx={point('income',activeIndex).x} cy={point('income',activeIndex).y} r="5" />}
        {expenses.length>0 && <circle className="chart-focus-dot chart-expense-dot" cx={point('expense',activeIndex).x} cy={point('expense',activeIndex).y} r="5" />}
      </>}
      <text x="6" y="28">{amountLabel}</text><text x="6" y={plotBottom+4}>0</text>
      {months.map((m,i)=><text className="axis-label" key={m.key} x={40+i*110} y={plotBottom+30} textAnchor="middle">{m.label}</text>)}
      {months.map((m,i)=><rect key={`hit-${m.key}`} className="chart-hit-zone" role="button" tabIndex={0}
        aria-label={`${m.label}: Income ${moneyFormat(m.income,currencyCode)}, expenses ${moneyFormat(m.expense,currencyCode)}${pinnedIndex===i?' (pinned)':''}`}
        aria-pressed={pinnedIndex===i}
        x={i===0?14:point('income',i).x-55} y="12" width={i===0||i===5?82:110} height={plotBottom-7}
        onMouseEnter={()=>setHoverIndex(i)} onFocus={()=>setHoverIndex(i)} onBlur={()=>setHoverIndex(null)}
        onClick={()=>{setPinnedIndex(old=>old===i?null:i);setHoverIndex(i);}}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setPinnedIndex(old=>old===i?null:i);setHoverIndex(i);}}}/>) }
    </svg>
    {activeIndex!==null && <div className="chart-inspector" style={{left:`${Math.max(12,Math.min(88,(40+activeIndex*110)/650*100))}%`}} aria-live="polite">
      <div className="chart-inspector-title">{months[activeIndex].label} <span>{pinnedIndex===null?'HOVER':'LOCKED'}</span></div>
      <div><span>Income</span><strong>{moneyFormat(months[activeIndex].income,currencyCode)}</strong></div>
      <div><span>Expenses</span><strong>{moneyFormat(months[activeIndex].expense,currencyCode)}</strong></div>
      <div><span>Net</span><strong>{moneyFormat(months[activeIndex].income-months[activeIndex].expense,currencyCode)}</strong></div>
    </div>}
    <div className="chart-legend">{incomes.length>0&&<span><i className="legend-income"/>Income</span>}{expenses.length>0&&<span><i className="legend-expense"/>Expenses</span>}</div>
  </div>;
}
function ExpenseBreakdown({expenses,currency}:{expenses:Expense[];currency:string}) {
  const summary=EXPENSE_CATEGORIES.map(category=>({name:category,amount:sumAmounts(expenses.filter(e=>e.category===category))})).filter(e=>e.amount>0).sort((a,b)=>b.amount-a.amount).slice(0,3);
  const total=sumAmounts(summary);
  if(!summary.length)return <div className="ali-widget-empty"><TrendingDown size={19}/>No expenses logged this month.</div>;
  if(expenses.some(e=>!Number.isFinite(e.amount)))return <div className="simple-empty">Historical conversion unavailable.</div>;
  return <div className="ali-breakdown">{summary.map((v,i)=><div className="breakdown-row" key={v.name}><div><span>{v.name}</span><strong>{moneyFormat(v.amount,currency)}</strong></div><div className="breakdown-track"><span style={{width:`${Math.max(3,v.amount/total*100)}%`,opacity:1-i*.23}}/></div></div>)}</div>;
}
