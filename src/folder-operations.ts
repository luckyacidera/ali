import { normalizedName } from './folder-import';
import { storedFileBytes, type VaultData } from './types';

export type FolderItem={kind:'folder'|'file'|'note'|'secret';id:string};
export const itemKey=(item:FolderItem)=>`${item.kind}:${item.id}`;
export function parseItemKey(key:string):FolderItem { const split=key.indexOf(':');return {kind:key.slice(0,split) as FolderItem['kind'],id:key.slice(split+1)}; }
function folderTree(data:VaultData,ids:string[]) { const result=new Set(ids);let changed=true;while(changed){changed=false;for(const folder of data.folders)if(folder.parentId&&result.has(folder.parentId)&&!result.has(folder.id)){result.add(folder.id);changed=true;}}return result; }
function cleanSelection(data:VaultData,items:FolderItem[]) {
 const selectedFolders=items.filter(item=>item.kind==='folder').map(item=>item.id);
 const unique=Array.from(new Map(items.map(item=>[itemKey(item),item])).values());
 return unique.filter(item=>{
  let parent=item.kind==='folder'?data.folders.find(folder=>folder.id===item.id)?.parentId:item.kind==='file'?data.files.find(file=>file.id===item.id)?.folderId:item.kind==='note'?data.notes.find(note=>note.id===item.id)?.folderId:data.secrets.find(secret=>secret.id===item.id)?.folderId;
  const visited=new Set<string>();while(parent&&!visited.has(parent)){if(selectedFolders.includes(parent))return false;visited.add(parent);parent=data.folders.find(folder=>folder.id===parent)?.parentId;}return true;
 });
}
function uniqueName(name:string,names:string[],file=false) {
 const used=new Set(names.map(normalizedName));if(!used.has(normalizedName(name)))return name;
 const dot=file?name.lastIndexOf('.'):-1,stem=dot>0?name.slice(0,dot):name,extension=dot>0?name.slice(dot):'';
 for(let index=1;;index++){const suffix=index===1?' (copy)':` (copy ${index})`;const candidate=`${stem.slice(0,Math.max(1,180-extension.length-suffix.length))}${suffix}${extension}`;if(!used.has(normalizedName(candidate)))return candidate;}
}
export function transferFolderItems(data:VaultData,selection:FolderItem[],destination:string,mode:'copy'|'move',makeId:()=>string):VaultData {
 if(destination&&!data.folders.some(folder=>folder.id===destination))throw new Error('The destination folder no longer exists.');
 const items=cleanSelection(data,selection);
 const selectedFolders=items.filter(item=>item.kind==='folder').map(item=>item.id);
 if(folderTree(data,selectedFolders).has(destination))throw new Error('A folder cannot be placed inside itself or one of its subfolders.');
 const result={...data,folders:[...data.folders],files:[...data.files],notes:[...data.notes],secrets:[...data.secrets]};
 const timestamp=new Date().toISOString();
 const cloneFolder=(sourceId:string,parentId:string)=>{
  const source=data.folders.find(folder=>folder.id===sourceId);if(!source)throw new Error('A selected folder no longer exists.');
  const id=makeId(),name=uniqueName(source.name,result.folders.filter(folder=>(folder.parentId||'')===parentId).map(folder=>folder.name));
  result.folders.push({...source,id,name,parentId,createdAt:timestamp});
  for(const file of data.files.filter(file=>file.folderId===sourceId)){const filename=uniqueName(file.name,result.files.filter(file=>file.folderId===id).map(file=>file.name),true);result.files.push({...file,id:makeId(),name:filename,folderId:id,createdAt:timestamp});}
  for(const note of data.notes.filter(note=>note.folderId===sourceId))result.notes.push({...note,id:makeId(),folderId:id,createdAt:timestamp,updatedAt:timestamp});
  for(const secret of data.secrets.filter(secret=>secret.folderId===sourceId))result.secrets.push({...secret,id:makeId(),folderId:id,createdAt:timestamp});
  for(const folder of data.folders.filter(folder=>folder.parentId===sourceId))cloneFolder(folder.id,id);
 };
 for(const item of items){
  if(item.kind==='folder'){
   const source=data.folders.find(folder=>folder.id===item.id);if(!source)throw new Error('A selected folder no longer exists.');
   if(mode==='copy')cloneFolder(source.id,destination);
   else {if(result.folders.some(folder=>folder.id!==source.id&&(folder.parentId||'')===destination&&normalizedName(folder.name)===normalizedName(source.name)))throw new Error(`A folder named “${source.name}” already exists there. Nothing was moved.`);result.folders=result.folders.map(folder=>folder.id===source.id?{...folder,parentId:destination}:folder);}
  } else if(item.kind==='file'){
   const source=data.files.find(file=>file.id===item.id);if(!source)throw new Error('A selected file no longer exists.');
   const occupied=result.files.filter(file=>file.folderId===destination&&(mode==='copy'||file.id!==source.id)).map(file=>file.name);
   if(mode==='copy')result.files.push({...source,id:makeId(),folderId:destination,name:uniqueName(source.name,occupied,true),createdAt:timestamp});
   else {if(occupied.some(name=>normalizedName(name)===normalizedName(source.name)))throw new Error(`A file named “${source.name}” already exists there. Nothing was moved.`);result.files=result.files.map(file=>file.id===source.id?{...file,folderId:destination}:file);}
  } else if(item.kind==='note'){
   const source=data.notes.find(note=>note.id===item.id);if(!source)throw new Error('A selected note no longer exists.');
   if(mode==='copy')result.notes.push({...source,id:makeId(),folderId:destination,createdAt:timestamp,updatedAt:timestamp});else result.notes=result.notes.map(note=>note.id===source.id?{...note,folderId:destination,updatedAt:timestamp}:note);
  } else {
   const source=data.secrets.find(secret=>secret.id===item.id);if(!source)throw new Error('A selected credential no longer exists.');
   if(mode==='copy')result.secrets.push({...source,id:makeId(),folderId:destination,createdAt:timestamp});else result.secrets=result.secrets.map(secret=>secret.id===source.id?{...secret,folderId:destination}:secret);
  }
 }
 if(storedFileBytes(result)>12*1024*1024)throw new Error('Copying these items would exceed the 12 MB encrypted file limit.');
 return result;
}
export function removeFolderItems(data:VaultData,selection:FolderItem[]):VaultData {
 const items=cleanSelection(data,selection),folders=folderTree(data,items.filter(item=>item.kind==='folder').map(item=>item.id));
 const selected=(kind:FolderItem['kind'],id:string)=>items.some(item=>item.kind===kind&&item.id===id);
 return {...data,folders:data.folders.filter(folder=>!folders.has(folder.id)),files:data.files.filter(file=>!folders.has(file.folderId)&&!selected('file',file.id)),notes:data.notes.filter(note=>!folders.has(note.folderId||'')&&!selected('note',note.id)),secrets:data.secrets.filter(secret=>!folders.has(secret.folderId||'')&&!selected('secret',secret.id))};
}
