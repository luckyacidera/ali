import type { Folder, ImportedFile } from './types';

export const normalizedName=(name:string)=>name.normalize('NFC').trim().replace(/[. ]+$/g,'').toLowerCase();

/** Plan the entire upload before committing; never overwrite an existing file. */
export function planFileImport(incoming:{name:string;webkitRelativePath?:string}[],folders:Folder[],files:Pick<ImportedFile,'name'|'folderId'>[],destination:string,preserveFolders:boolean,makeId:()=>string) {
  if(destination&&!folders.some(folder=>folder.id===destination)) throw new Error('The destination folder no longer exists.');
  const newFolders:Folder[]=[];
  const occupied=new Set(files.map(file=>JSON.stringify([file.folderId,normalizedName(file.name)])));
  const placements=incoming.map(file=>{
    let parent=destination;
    if(preserveFolders&&file.webkitRelativePath) {
      const parts=file.webkitRelativePath.split('/').slice(0,-1);
      for(const part of parts) {
        if(!part||part==='.'||part==='..') throw new Error('Invalid folder path.');
        const existing=[...folders,...newFolders].find(folder=>(folder.parentId||'')===parent&&normalizedName(folder.name)===normalizedName(part));
        if(existing) parent=existing.id;
        else {
          const folder:Folder={id:makeId(),name:part,kind:'files',parentId:parent,color:'#8aa9e8',createdAt:new Date().toISOString()};
          newFolders.push(folder); parent=folder.id;
        }
      }
    }
    const name=file.name.slice(0,180);
    const identity=JSON.stringify([parent,normalizedName(name)]);
    if(occupied.has(identity)) throw new Error(`A file named “${name}” already exists in the destination folder. Rename it before uploading. No files were added.`);
    occupied.add(identity);
    return {name,folderId:parent};
  });
  return {newFolders,placements};
}
