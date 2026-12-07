import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {historicalRates} from './exchange-store';
import {convertRecord,type MonetaryRecord} from './exchange-rates';
import type {VaultData} from './types';
export function useHistoricalFinance(data:VaultData,enabled:boolean){
 const revision=useSyncExternalStore(historicalRates.subscribe,()=>historicalRates.revision);
 const [online,setOnline]=useState(navigator.onLine),[retry,setRetry]=useState(0);
 useEffect(()=>{const change=()=>{setOnline(navigator.onLine);if(navigator.onLine)setRetry(v=>v+1);};window.addEventListener('online',change);window.addEventListener('offline',change);return()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change);};},[]);
 const records=useMemo(()=>[...data.incomes,...data.expenses],[data.incomes,data.expenses]);
 useEffect(()=>{if(enabled){void historicalRates.catalog();}},[enabled,retry]);
 useEffect(()=>{if(enabled)void historicalRates.synchronize(records,data.preferences.currency);},[records,data.preferences.currency,enabled,retry]);
 const converted=useMemo(()=>{const project=<T extends MonetaryRecord>(record:T)=>{const result=convertRecord(record,data.preferences.currency,historicalRates.cache);return {...record,amount:result.amount,displayDecimal:result.decimal};};return {...data,incomes:data.incomes.map(project),expenses:data.expenses.map(project)};},[data,revision]);
 const results=records.map(record=>convertRecord(record,data.preferences.currency,historicalRates.cache));
 const missing=results.filter(result=>!Number.isFinite(result.amount)).length;
 return {data:converted,missing,online,revision,results,status:!online?'Offline':missing?'Unavailable':historicalRates.updated.size?'Updated':'Cached',currencies:historicalRates.cache.currencies,loading:historicalRates.busy>0,error:historicalRates.error,refresh:()=>historicalRates.synchronize(records,data.preferences.currency,true),describe:(record:MonetaryRecord)=>{const result=convertRecord(record,data.preferences.currency,historicalRates.cache);return result.reason||`${result.source} · Rate date: ${result.rateDate} · Rate: ${result.rate}${result.lastSynced?` · Last synced: ${new Date(result.lastSynced).toLocaleString()}`:''}`;}};
}
