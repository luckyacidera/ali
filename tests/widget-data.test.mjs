import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const fxSource=ts.transpile(fs.readFileSync(new URL('../src/exchange-rates.ts',import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}).replace("from 'decimal.js'",`from '${new URL('../node_modules/decimal.js/decimal.mjs',import.meta.url).href}'`);
const fxUrl='data:text/javascript;base64,'+Buffer.from(fxSource).toString('base64');
const source=ts.transpile(fs.readFileSync(new URL('../src/widget-data.ts',import.meta.url),'utf8').replace("'./exchange-rates'",JSON.stringify(fxUrl)),{module:ts.ModuleKind.ESNext});
const {widgetSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const data={tasks:Array.from({length:8},(_,i)=>({id:String(i),title:`Task ${i}`,status:'todo',priority:'medium',dueDate:''})),notes:Array.from({length:5},(_,i)=>({id:String(i),title:`Note ${i}`,body:'x'.repeat(900),updatedAt:'2026-12-07'})),secrets:[{password:'NEVER-EXPOSE',username:'PRIVATE-USER'}],incomes:[],expenses:[],preferences:{displayName:'Example',theme:'dark',currency:'PHP'}};
const open=widgetSnapshot(data,false);assert.equal(open.tasks.length,8);assert.equal(open.notes.length,3);assert.equal(open.notes[0].body.length,900);assert.equal(open.metrics.tasks,8);assert.ok(!JSON.stringify(open).includes('NEVER-EXPOSE'));assert.ok(!JSON.stringify(open).includes('PRIVATE-USER'));
const locked=widgetSnapshot(data,true);assert.equal(locked.tasks.length,0);assert.equal(locked.notes.length,0);assert.equal(locked.metrics.tasks,0);assert.equal(locked.metrics.credentials,0);assert.equal(locked.displayName,'ALI');
console.log('PASS widget summary bounds, credential exclusion and locked-state redaction.');

const unavailable=widgetSnapshot(data,false,true);assert.equal(unavailable.financeUnavailable,true);assert.equal(unavailable.chart.length,0);
