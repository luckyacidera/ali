import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';

const source=ts.transpile(fs.readFileSync(new URL('../src/index.ts',import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext});
const {default:worker,validateEvent}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const migration=fs.readFileSync(new URL('../migrations/0001_activations.sql',import.meta.url),'utf8');
const password='local-test-only-owner-password-123456';
const event=()=>({event:'install_first_launch',installationId:randomUUID(),appVersion:'3.8.0',os:'windows',timestamp:new Date().toISOString()});
function environment(){
 const db=new DatabaseSync(':memory:');db.exec(migration);
 const limiter=()=>({limit:async()=>({success:true})});
 const env={ADMIN_PASSWORD:password,GLOBAL_LIMIT:limiter(),INSTALL_LIMIT:limiter(),ADMIN_LIMIT:limiter(),DB:{prepare(sql){let values=[];return {bind(...args){values=args;return this;},async run(){db.prepare(sql).run(...values);return {success:true};},async first(){return db.prepare(sql).get(...values)||null;}};}}};
 return {env,db};
}
const post=(payload,headers={})=>new Request('https://example.test/v1/events',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(payload)});
const admin=(path='/admin/stats',secret=password)=>new Request('https://example.test'+path,{headers:{authorization:'Basic '+btoa('admin:'+secret)}});

test('retries and concurrent duplicate requests count once and acknowledge the same ID',async()=>{
 const {env,db}=environment(),payload=event();
 for(const response of await Promise.all(Array.from({length:20},()=>worker.fetch(post(payload),env)))){assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true,event:'install_first_launch',installationId:payload.installationId});}
 assert.equal(db.prepare('SELECT count(*) AS total FROM activated_installations').get().total,1);
 assert.equal(db.prepare('SELECT total FROM activation_totals').get().total,1);
 const changed={...payload,appVersion:'3.9.0'};await worker.fetch(post(changed),env);
 assert.equal(db.prepare('SELECT app_version FROM activated_installations').get().app_version,'3.8.0');
 const stats=await worker.fetch(admin(),env);assert.deepEqual(await stats.json(),{metric:'Activated installations',total:1});db.close();
});
test('different installation IDs count independently',async()=>{const {env,db}=environment();for(let i=0;i<3;i++)assert.equal((await worker.fetch(post(event()),env)).status,200);assert.equal((await (await worker.fetch(admin(),env)).json()).total,3);db.close();});
test('validation rejects extra personal fields, malformed IDs, dates, OS and versions',async()=>{
 const {env,db}=environment(),payload=event();
 for(const invalid of [{...payload,email:'not-collected@example.test'},{...payload,event:'other'},{...payload,installationId:'not-a-uuid'},{...payload,appVersion:'bad'},{...payload,os:'hardware-id'},{...payload,timestamp:'2026-02-31T00:00:00Z'},{...payload,timestamp:'2099-01-01T00:00:00Z'},{...payload,timestamp:'2010-01-01T00:00:00Z'},[],null]){assert.equal(validateEvent(invalid),false);assert.equal((await worker.fetch(post(invalid),env)).status,400);}
 assert.equal(db.prepare('SELECT total FROM activation_totals').get().total,0);db.close();
});
test('old valid offline timestamps remain retryable',()=>{assert.equal(validateEvent({...event(),timestamp:'2020-01-01T00:00:00Z'}),true);});
test('body size, content type and HTTPS are enforced',async()=>{
 const {env,db}=environment();
 assert.equal((await worker.fetch(post({...event(),padding:'x'.repeat(1024)}),env)).status,400);
 assert.equal((await worker.fetch(post(event(),{'content-type':'text/plain'}),env)).status,415);
 assert.equal((await worker.fetch(new Request('http://public.example/v1/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(event())}),env)).status,400);db.close();
});
test('both collector limits reject excess requests before storage',async()=>{
 const {env,db}=environment();env.INSTALL_LIMIT.limit=async()=>({success:false});assert.equal((await worker.fetch(post(event()),env)).status,429);env.GLOBAL_LIMIT.limit=async()=>({success:false});const response=await worker.fetch(post(event()),env);assert.equal(response.status,429);assert.equal(response.headers.get('Retry-After'),'60');assert.equal(db.prepare('SELECT total FROM activation_totals').get().total,0);db.close();
});
test('a storage failure is never acknowledged as success',async()=>{const {env,db}=environment();env.DB.prepare=()=>({bind(){return this;},async run(){throw Error('database unavailable');}});const response=await worker.fetch(post(event()),env);assert.equal(response.status,503);assert.equal((await response.json()).ok,undefined);db.close();});
test('dashboard is owner-only, never cached and uses Activated installations label',async()=>{
 const {env,db}=environment();assert.equal((await worker.fetch(new Request('https://example.test/admin'),env)).status,401);assert.equal((await worker.fetch(admin('/admin','wrong'),env)).status,401);const response=await worker.fetch(admin('/admin'),env);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.ok((await response.text()).includes('Activated installations'));env.ADMIN_PASSWORD=undefined;assert.equal((await worker.fetch(admin(),env)).status,503);db.close();
});
test('database schema contains no personal or hardware fields',()=>{const {db}=environment();const columns=db.prepare('PRAGMA table_info(activated_installations)').all().map(column=>column.name);assert.deepEqual(columns,['installation_id','app_version','os','event_timestamp','received_at']);db.close();});
