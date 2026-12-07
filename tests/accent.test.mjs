import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=ts.transpile(fs.readFileSync(new URL('../src/accent.ts',import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext});
const {accentTokens,contrast}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const choices=['#a3bffc','#91c9b0','#d4b17a','#cc9aa7','#ad9bdd','#d96670','#000000','#ffffff','#ff0000','#00ff00','#0000ff'];
function tint(surface,accent){return '#'+[1,3,5].map(index=>Math.round(parseInt(surface.slice(index,index+2),16)*.85+parseInt(accent.slice(index,index+2),16)*.15).toString(16).padStart(2,'0')).join('');}
for(const theme of ['light','dark'])for(const color of choices){
 const tokens=accentTokens(color,theme),ink=tokens['--accent-ink'],foreground=tokens['--primary-text'];
 assert.ok(contrast(tokens['--primary'],foreground)>=4.5,`${theme} ${color} filled text`);
 if(theme==='light')assert.equal(foreground,'#ffffff');
 assert.ok(contrast(tokens['--primary-hover'],foreground)>=4.5,`${theme} ${color} hover text`);
 const surfaces=theme==='light'?['#ffffff','#eff2f6','#e8edf4']:['#1c2026','#252b32','#333c46'];
 for(const surface of surfaces){assert.ok(contrast(ink,surface)>=4.5);assert.ok(contrast(ink,tint(surface,color))>=4.5,`${theme} ${color} tinted surface`);}
}
console.log('PASS readable filled, hover and soft-accent text for all app accents in light/dark mode.');
