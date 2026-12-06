import type { VaultData } from './types';

export type WidgetSnapshot={enabled:boolean;locked:boolean;displayName:string;theme:'light'|'dark';accentColor?:string;tasks:{id:string;title:string;priority:string;dueDate:string;status:string;description?:string;startDate?:string;type?:string}[];notes:{id:string;title:string;body:string}[];chart:{label:string;income:number;expenses:number}[];metrics:{tasks:number;notes:number;credentials:number;income:number;expenses:number;currency:'PHP'|'USD'}};
export function widgetSnapshot(data:VaultData,locked:boolean):WidgetSnapshot {
 const month=new Date();const prefix=`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}`;
 const tasks=data.tasks.filter(task=>task.status!=='done'&&task.status!=='canceled');
 return {enabled:true,locked,displayName:locked?'ALI':data.preferences.displayName,theme:data.preferences.theme,accentColor:data.preferences.accentColor,
  tasks:locked?[]:data.tasks.slice(0,30).map(task=>({id:task.id,title:task.title,priority:task.priority,dueDate:task.dueDate,status:task.status,description:task.description,startDate:task.startDate,type:task.tags?.[0]})),
  notes:locked?[]:[...data.notes].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,3).map(note=>({id:note.id,title:note.title,body:note.body})),
  chart:locked?[]:Array.from({length:6},(_,i)=>{const d=new Date(month.getFullYear(),month.getMonth()-5+i,1);const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return {label:d.toLocaleDateString('en-US',{month:'short'}),income:data.incomes.filter(item=>item.date.startsWith(key)).reduce((sum,item)=>sum+item.amount,0),expenses:data.expenses.filter(item=>item.date.startsWith(key)).reduce((sum,item)=>sum+item.amount,0)};}),
  metrics:{tasks:locked?0:tasks.length,notes:locked?0:data.notes.length,credentials:locked?0:data.secrets.length,income:locked?0:data.incomes.filter(item=>item.date.startsWith(prefix)).reduce((total,item)=>total+item.amount,0),expenses:locked?0:data.expenses.filter(item=>item.date.startsWith(prefix)).reduce((total,item)=>total+item.amount,0),currency:data.preferences.currency}};
}
