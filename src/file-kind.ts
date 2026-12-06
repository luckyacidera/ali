/** Classifies locally imported items from their MIME type and filename. This affects only the UI. */
import type { ImportedFile } from './types';
export type FileKind = 'audio'|'video'|'image'|'pdf'|'document'|'spreadsheet'|'archive'|'code'|'file';
export type FileInfo = { kind:FileKind; label:string };
export function classifyImportedFile(file:Pick<ImportedFile,'name'|'mime'>):FileInfo {
 const mime=(file.mime||'').toLowerCase().split(';')[0].trim();
 const name=(file.name||'').toLowerCase();
 const ext=name.includes('.')?name.split('.').pop()||'':'';
 if(mime.startsWith('audio/')||['mp3','m4a','wav','flac','ogg','aac','wma','aiff','opus'].includes(ext))return {kind:'audio',label:'Audio'};
 if(mime.startsWith('video/')||['mp4','mkv','mov','webm','avi','wmv','m4v','mpeg'].includes(ext))return {kind:'video',label:'Video'};
 if(mime.startsWith('image/')||['png','jpg','jpeg','gif','webp','svg','avif','bmp','heic'].includes(ext))return {kind:'image',label:'Image'};
 if(mime==='application/pdf'||ext==='pdf')return {kind:'pdf',label:'PDF'};
 if(['zip','rar','7z','tar','gz','bz2'].includes(ext)||mime.includes('zip')||mime.includes('compressed'))return {kind:'archive',label:'Archive'};
 if(['xlsx','xls','csv','ods'].includes(ext)||mime.includes('spreadsheet')||mime.includes('excel'))return {kind:'spreadsheet',label:'Spreadsheet'};
 if(['md','ts','tsx','js','jsx','py','rs','json','html','css','sql','xml','yaml','yml'].includes(ext))return {kind:'code',label:'Code'};
 if(['doc','docx','odt','txt','rtf','ppt','pptx','odp'].includes(ext)||mime.startsWith('text/')||mime.includes('word')||mime.includes('presentation'))return {kind:'document',label:'Document'};
 return {kind:'file',label:'File'};
}
export function formatFileSize(size:number):string {
 if(size<1024)return `${size} B`;
 if(size<1024*1024)return `${(size/1024).toFixed(1)} KB`;
 return `${(size/(1024*1024)).toFixed(1)} MB`;
}
