import Decimal from 'decimal.js';
Decimal.set({precision:40,rounding:Decimal.ROUND_HALF_UP});
export interface MonetaryRecord{amount:number;amountDecimal?:string;originalCurrency?:string;date:string;manualRate?:{targetCurrency:string;rate:string;transactionDate:string};displayDecimal?:string}
export interface FxRate{rate:string;rateDate:string;lastSynced:string;source:'Frankfurter API'}
export interface FxCache{version:1;dates:Record<string,Record<string,FxRate>>;currencies:{code:string;name:string}[]}
export interface FxResult{amount:number;decimal?:string;reason?:string;source?:'Frankfurter API'|'Manual'|'Original';rate?:string;rateDate?:string;lastSynced?:string}
export const INITIAL_CURRENCIES=[['PHP','Philippine Peso'],['USD','US Dollar'],['EUR','Euro'],['GBP','Pound Sterling'],['JPY','Japanese Yen']].map(([code,name])=>({code,name}));
const validDate=(date:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
const validCode=(code:string)=>/^[A-Z]{3}$/.test(code);
const positive=(rate:string)=>{try{return new Decimal(rate).isFinite()&&new Decimal(rate).gt(0);}catch{return false;}};
export function emptyFxCache():FxCache{return {version:1,dates:{},currencies:INITIAL_CURRENCIES};}
export function sumAmounts(items:Pick<MonetaryRecord,'amount'|'displayDecimal'>[]):number{try{return items.reduce((sum,item)=>sum.plus(item.displayDecimal??item.amount),new Decimal(0)).toNumber();}catch{return NaN;}}
export const subtractAmounts=(a:number,b:number)=>new Decimal(a).minus(b).toNumber();
export function convertRecord(record:MonetaryRecord,target:string,cache:FxCache):FxResult{
 if(!record.originalCurrency)return {amount:NaN,reason:'Original currency needs confirmation. Edit this transaction to choose its original currency.'};
 const source=record.originalCurrency;const original=record.amountDecimal??String(record.amount);
 if(source===target)return {amount:Number(original),decimal:original,source:'Original',rate:'1',rateDate:record.date};
 if(!validDate(record.date))return {amount:NaN,reason:'Invalid transaction date.'};
 const manual=record.manualRate;
 if(manual?.targetCurrency===target&&manual.transactionDate===record.date&&positive(manual.rate)){
  const decimal=new Decimal(original).times(manual.rate).toString();return {amount:Number(decimal),decimal,source:'Manual',rate:manual.rate,rateDate:record.date};
 }
 const rates=cache.dates[record.date]||{};
 const identity:FxRate={rate:'1',rateDate:record.date,lastSynced:'',source:'Frankfurter API'};
 const from=source==='EUR'?identity:rates[source],to=target==='EUR'?identity:rates[target];
 if(!from||!to)return {amount:NaN,reason:`Historical ${source} → ${target} rate unavailable for ${record.date}. Connect to sync missing rates.`};
 const rate=new Decimal(to.rate).div(from.rate);const decimal=new Decimal(original).times(rate).toString();
 return {amount:Number(decimal),decimal,source:'Frankfurter API',rate:rate.toString(),rateDate:[...new Set([source==='EUR'?to.rateDate:from.rateDate,target==='EUR'?from.rateDate:to.rateDate])].join(' / '),lastSynced:[from.lastSynced,to.lastSynced].filter(Boolean).sort().at(-1)};
}
export class HistoricalRates{
 cache=emptyFxCache();revision=0;busy=0;error='';loaded=false;updated=new Set<string>();
 private listeners=new Set<()=>void>();private loading?:Promise<void>;private pending=new Map<string,Promise<void>>();private write=Promise.resolve();private catalogRequest?:Promise<void>;
 constructor(private storage:{read:()=>Promise<unknown>;save:(cache:FxCache)=>Promise<void>},private request:typeof fetch=(input,init)=>fetch(input,init),private online=()=>typeof navigator==='undefined'||navigator.onLine!==false){}
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 private changed(){this.revision++;this.listeners.forEach(listener=>listener());}
 async load(){this.loading??=(async()=>{try{const value=await this.storage.read() as FxCache;if(value?.version===1&&value.dates){for(const [date,rates] of Object.entries(value.dates)){if(!validDate(date)||!rates||typeof rates!=='object')continue;for(const [code,rate] of Object.entries(rates)){if(validCode(code)&&positive(rate.rate)&&validDate(rate.rateDate)&&rate.rateDate<=date&&typeof rate.lastSynced==='string'){this.cache.dates[date]??={};this.cache.dates[date][code]=rate;}}}if(Array.isArray(value.currencies))this.cache.currencies=value.currencies.filter(item=>validCode(item.code)&&typeof item.name==='string');}}catch{this.error='Exchange-rate cache could not be read. Existing financial records are unchanged.';}finally{this.loaded=true;this.changed();}})();return this.loading;}
 private persist(){const snapshot=JSON.parse(JSON.stringify(this.cache)) as FxCache;this.write=this.write.catch(()=>{}).then(()=>this.storage.save(snapshot));return this.write;}
 async catalog(){await this.load();if(!this.online())return;this.catalogRequest??=this.loadCatalog().finally(()=>{this.catalogRequest=undefined;});return this.catalogRequest;}
 private async loadCatalog(){await this.load();if(!this.online())return;try{const response=await this.request('https://api.frankfurter.dev/v2/currencies',{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Currency list unavailable');const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid currency list');const catalog=rows.filter((r:{type?:string;iso_code?:string;name?:string})=>r.type==='currency'&&validCode(r.iso_code||'')&&typeof r.name==='string').map((r:{iso_code:string;name:string})=>({code:r.iso_code,name:r.name}));if(catalog.length){this.cache.currencies=catalog;await this.persist();this.changed();}}catch{/* Built-in currencies and cached catalog stay usable. */}}
 async ensure(date:string,codes:string[],refresh=false):Promise<void>{
  await this.load();if(!validDate(date)||date>new Date().toISOString().slice(0,10)||!this.online())return;
  const missing=[...new Set(codes)].filter(code=>code!=='EUR'&&validCode(code)&&(refresh||!this.cache.dates[date]?.[code]));if(!missing.length)return;
  const current=this.pending.get(date);if(current){await current;return this.ensure(date,codes,false);}
  const promise=(async()=>{this.busy++;this.changed();try{
   const url=`https://api.frankfurter.dev/v2/rates?date=${date}&base=EUR&quotes=${missing.join(',')}&expand=providers`;
   const response=await this.request(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error(`Historical rates unavailable (${response.status})`);
   const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid historical rates response');let count=0;const synced=new Date().toISOString();
   for(const row of rows){if(row.base!=='EUR'||!missing.includes(row.quote)||!validDate(row.date)||row.date>date||!positive(String(row.rate)))continue;
    const observations=Array.isArray(row.providers)?row.providers.filter((p:{excluded?:boolean;date?:string})=>!p.excluded&&typeof p.date==='string'&&validDate(p.date)&&p.date<=date).map((p:{date:string})=>p.date).sort():[];
    const rateDate=observations.at(-1)||row.date;this.cache.dates[date]??={};
    // Historical snapshots never change after first retrieval, including refreshes.
    if(!this.cache.dates[date][row.quote])this.cache.dates[date][row.quote]={rate:String(row.rate),rateDate,lastSynced:synced,source:'Frankfurter API'};
    else this.cache.dates[date][row.quote].lastSynced=synced;
    this.updated.add(`${date}:${row.quote}`);count++;
   }
   if(!count)throw Error('No historical rates available on or before the transaction date.');await this.persist();this.error='';
  }catch(error){this.error=error instanceof Error?error.message:'Historical rate request failed';}finally{this.busy--;this.changed();}})();
  this.pending.set(date,promise);try{await promise;}finally{this.pending.delete(date);}
 }
 async synchronize(records:MonetaryRecord[],target:string,refresh=false){await this.load();const dates=new Map<string,Set<string>>();for(const record of records){if(!record.originalCurrency||record.originalCurrency===target)continue;if(record.manualRate?.targetCurrency===target&&record.manualRate.transactionDate===record.date&&positive(record.manualRate.rate))continue;const codes=dates.get(record.date)||new Set<string>();codes.add(record.originalCurrency);codes.add(target);dates.set(record.date,codes);}const entries=[...dates.entries()];let next=0;await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{while(next<entries.length){const [date,codes]=entries[next++];await this.ensure(date,[...codes],refresh);}}));}
}
