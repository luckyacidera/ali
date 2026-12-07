import type {MonetaryRecord} from './exchange-rates';
type MonetaryFields=Omit<MonetaryRecord,'amount'|'date'>;
export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done' | 'canceled';
export type Category = 'Food' | 'Transport' | 'Shopping' | 'Bills' | 'Health' | 'Other';
export type IncomeCategory = 'Salary' | 'Freelance' | 'Consulting' | 'Bonus' | 'Royalties' | 'Other';
export type Theme = 'light' | 'dark';
export type FontSize = 'small' | 'medium' | 'large';

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  startDate?: string;
  startTime?: string;
  dueTime?: string;
  createdAt: string;
  tags?: string[];
  checklist?: {id:string;text:string;done:boolean}[];
  trackedMinutes?: number;
  assignee?: string;
}
export interface Secret {
  id: string;
  title: string;
  username: string;
  password: string;
  website: string;
  notes: string;
  createdAt: string;
  favorite?: boolean;
  folderId?: string;
  cardTheme?: string;
}
export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  favorite?: boolean;
  folderId?: string;
}
export interface Folder {
  id: string;
  name: string;
  kind: 'secrets' | 'notes' | 'files';
  createdAt: string;
  parentId?: string;
  color?: string;
}
export interface ImportedFile {
  id: string;
  folderId: string;
  name: string;
  mime: string;
  size: number;
  base64: string;
  createdAt: string;
}
export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  start: string;
  end?: string;
  category: 'Personal' | 'Business' | 'Family' | 'Holiday' | 'Other';
  notes: string;
}
export interface Expense extends MonetaryFields {
  id: string;
  title: string;
  amount: number;
  category: Category;
  date: string;
  notes: string;
}
export interface Income extends MonetaryFields {
  id: string;
  source: string;
  amount: number;
  category: IncomeCategory;
  date: string;
  notes: string;
}
export interface ActivityEntry {
  id: string;
  type: 'task' | 'vault' | 'note' | 'income' | 'expense' | 'folder' | 'file' | 'security' | 'job';
  action: string;
  timestamp: string;
}
export interface VaultData {
  links?: import('./FavoriteLinks').FavoriteLink[];
  jobs: JobApplication[];
  events: CalendarEvent[];
  tasks: Task[];
  secrets: Secret[];
  expenses: Expense[];
  notes: Note[];
  folders: Folder[];
  files: ImportedFile[];
  incomes: Income[];
  activity: ActivityEntry[];
  preferences: {
    worldClocks?: (string|import('./clock-data').SavedClock)[];
    clockFormat?: '12'|'24';
    clockStyle?: 'digital'|'analog';
    mainClock?: {zone:string;city:string};
    idleLockMinutes: number;
    currency: string;
    displayName: string;
    theme: Theme;
    fontSize: FontSize;
    taskReminders: boolean;
    spotifyUrl: string;
    avatarImage?: string;
    accentColor?: string;
  };
}
export const blankVault = (): VaultData => ({
  links: [], jobs: [], events: [], tasks: [], secrets: [], expenses: [], notes: [], folders: [], files: [], incomes: [], activity: [],
  preferences: { idleLockMinutes: 5, currency: 'PHP', displayName: 'ALI', theme: 'dark', fontSize: 'medium', taskReminders: false, spotifyUrl: '' },
});

/** Adds missing modules/preferences when opening vaults created by ALI 1.0. */
export function migrateVault(value: VaultData): VaultData {
  const initial = blankVault();
  return {
    ...initial,
    ...value,
    links: Array.isArray(value.links) ? value.links : [],
    jobs: Array.isArray(value.jobs) ? value.jobs : [],
    events: Array.isArray(value.events) ? value.events : [],
    tasks: Array.isArray(value.tasks) ? value.tasks : [],
    secrets: Array.isArray(value.secrets) ? value.secrets : [],
    expenses: Array.isArray(value.expenses) ? value.expenses : [],
    notes: Array.isArray(value.notes) ? value.notes : [],
    folders: Array.isArray(value.folders) ? value.folders : [],
    files: Array.isArray(value.files) ? value.files : [],
    incomes: Array.isArray(value.incomes) ? value.incomes : [],
    activity: Array.isArray(value.activity) ? value.activity : [],
    preferences: { ...initial.preferences, ...value.preferences },
  };
}

export type JobStatus = 'applied' | 'screening' | 'interview' | 'offer' | 'rejected' | 'withdrawn';
export interface JobApplication {
  id:string;
  position:string;
  company:string;
  dateApplied:string;
  status:JobStatus;
  resume?:{name:string;mime:string;size:number;base64:string};
  createdAt:string;
  updatedAt:string;
}
export const storedFileBytes=(data:VaultData)=>data.files.reduce((total,file)=>total+file.size,0)+(data.jobs||[]).reduce((total,job)=>total+(job.resume?.size||0),0);
