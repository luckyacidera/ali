type Statement={bind(...values:unknown[]):Statement;run():Promise<{success:boolean}>;first<T>():Promise<T|null>};
type RateLimit={limit(options:{key:string}):Promise<{success:boolean}>};
export type Env={DB:{prepare(sql:string):Statement};GLOBAL_LIMIT:RateLimit;INSTALL_LIMIT:RateLimit;ADMIN_LIMIT:RateLimit;ADMIN_PASSWORD?:string};
export type InstallEvent={event:'install_first_launch';installationId:string;appVersion:string;os:string;timestamp:string};
const MAX_BODY=1024;
const secureHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Strict-Transport-Security':'max-age=31536000'};
const json=(body:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{...secureHeaders,'Content-Type':'application/json; charset=utf-8',...headers}});
const limited=()=>json({error:'Too many requests. Retry on a future launch.'},429,{'Retry-After':'60'});

export function validateEvent(value:unknown,now=Date.now()):value is InstallEvent{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const item=value as Record<string,unknown>;
 if(Object.keys(item).sort().join(',')!=='appVersion,event,installationId,os,timestamp')return false;
 if(item.event!=='install_first_launch'||typeof item.installationId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(item.installationId))return false;
 if(typeof item.appVersion!=='string'||item.appVersion.length>64||!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(item.appVersion))return false;
 if(typeof item.os!=='string'||!['windows','macos','linux','ios','android'].includes(item.os))return false;
 if(typeof item.timestamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(item.timestamp))return false;
 const timestamp=Date.parse(item.timestamp);
 return Number.isFinite(timestamp)&&timestamp>=Date.UTC(2020,0,1)&&timestamp<=now+5*60_000&&new Date(timestamp).toISOString().slice(0,19)===item.timestamp.slice(0,19);
}

async function readBody(request:Request){
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw new Error('body');
 if(!request.body)throw new Error('body');
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();throw new Error('body');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)) as unknown;
}

async function authorized(request:Request,password:string){
 const header=request.headers.get('authorization');if(!header?.startsWith('Basic ')||header.length>1024)return false;
 let decoded:string;try{decoded=atob(header.slice(6));}catch{return false;}
 const separator=decoded.indexOf(':');if(separator<0||decoded.slice(0,separator)!=='admin')return false;
 const digest=async(value:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
 const [provided,expected]=await Promise.all([digest(decoded.slice(separator+1)),digest(password)]);
 let difference=0;for(let i=0;i<expected.length;i++)difference|=provided[i]^expected[i];return difference===0;
}

export default {async fetch(request:Request,env:Env):Promise<Response>{
 try{
  const url=new URL(request.url);
  // Local Wrangler development is the only HTTP exception. Published clients require HTTPS.
  if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))return json({error:'HTTPS required'},400);
  if(url.pathname==='/v1/events'&&request.method==='POST'){
   if(!(await env.GLOBAL_LIMIT.limit({key:'activation-ingest'})).success)return limited();
   if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json({error:'Use application/json'},415);
   let payload:unknown;try{payload=await readBody(request);}catch{return json({error:'Invalid JSON or body exceeds 1 KB'},400);}
   if(!validateEvent(payload))return json({error:'Invalid install_first_launch event'},400);
   if(!(await env.INSTALL_LIMIT.limit({key:payload.installationId})).success)return limited();
   const result=await env.DB.prepare('INSERT INTO activated_installations (installation_id, app_version, os, event_timestamp) VALUES (?, ?, ?, ?) ON CONFLICT(installation_id) DO NOTHING').bind(payload.installationId,payload.appVersion,payload.os,payload.timestamp).run();
   if(!result.success)throw new Error('storage');
   return json({ok:true,event:'install_first_launch',installationId:payload.installationId});
  }
  if((url.pathname==='/admin'||url.pathname==='/admin/stats')&&request.method==='GET'){
   if(!(await env.ADMIN_LIMIT.limit({key:'activation-admin'})).success)return limited();
   if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<24)return json({error:'Admin access is not configured'},503);
   if(!await authorized(request,env.ADMIN_PASSWORD))return json({error:'Authentication required'},401,{'WWW-Authenticate':'Basic realm="ALI activations", charset="UTF-8"'});
   const row=await env.DB.prepare('SELECT total FROM activation_totals WHERE id = 1').first<{total:number}>();
   if(!row||!Number.isSafeInteger(row.total)||row.total<0)throw new Error('storage');
   if(url.pathname==='/admin/stats')return json({metric:'Activated installations',total:row.total});
   const total=row.total.toLocaleString('en-US');
   return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ALI · Activated installations</title><style>body{font:16px/1.5 system-ui;margin:10vh auto;padding:24px;max-width:600px;background:#14181d;color:#f5f6f7}h1{font-size:24px}strong{display:block;font-size:72px;line-height:1.2}p{color:#aab4bf}a{color:#a8c6ff}</style><h1>Activated installations</h1><strong>${total}</strong><p>Unique installation IDs that reported a first successful launch. This measures activations, not downloads or people. Reinstalls or cleared app data may create a new ID.</p><p>Refresh to update. <a href="/admin/stats">View JSON</a></p></html>`,{headers:{...secureHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
  }
  return json({error:'Not found'},404);
 }catch{
  // Do not log identifiers, request bodies, authorization headers, or connection metadata.
  return json({error:'Service unavailable. Retry on a future launch.'},503);
 }
}};
