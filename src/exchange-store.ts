import {load,type Store} from '@tauri-apps/plugin-store';
import {isDesktop} from './storage';
import {HistoricalRates,type FxCache} from './exchange-rates';
let store:Promise<Store>|undefined;const getStore=()=>store??=load('ali-exchange-rates.json',{autoSave:false});
export const historicalRates=new HistoricalRates({async read(){if(!isDesktop()){try{return JSON.parse(localStorage.getItem('ali-public-exchange-rates-v1')||'null');}catch{return null;}}return (await getStore()).get('historicalRates');},async save(cache:FxCache){if(!isDesktop()){localStorage.setItem('ali-public-exchange-rates-v1',JSON.stringify(cache));return;}const target=await getStore();await target.set('historicalRates',cache);await target.save();}});
