export const ACCENT_PRESETS=['#a3bffc','#91c9b0','#d4b17a','#cc9aa7','#ad9bdd','#d96670','#40a6b5','#e28d58','#7b8acb','#8cab67','#b685b5','#748492'];
type RGB = [number,number,number];
const rgb=(hex:string):RGB=>[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16)) as RGB;
const mix=(first:string,second:string,amount:number):RGB=>rgb(first).map((value,index)=>value*(1-amount)+rgb(second)[index]*amount) as RGB;
const hex=(color:RGB)=>'#'+color.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
function luminance(color:RGB) { const v=color.map(value=>{const s=value/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});return .2126*v[0]+.7152*v[1]+.0722*v[2]; }
export function contrast(first:string,second:string) {const a=luminance(rgb(first)),b=luminance(rgb(second));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
export function accentTokens(selected:string|undefined,theme:'light'|'dark') {
  const base=selected&&/^#[0-9a-f]{6}$/i.test(selected)?selected:theme==='dark'?'#a3bffc':'#507ad2';
  let primary=base;
  if(theme==='light'){
    for(let step=0;step<=100;step++){
      primary=hex(mix(base,'#000000',step/100));
      if(contrast(primary,'#ffffff')>=4.6)break;
    }
  }
  let foreground=contrast(primary,'#15181b')>=contrast(primary,'#ffffff')?'#15181b':'#ffffff';
  if(contrast(primary,foreground)<4.5)foreground='#000000';
  if(theme==='light')foreground='#ffffff';
  // Text links must contrast against both the main and raised surfaces.
  const surfaces=theme==='dark'?['#1c2026','#252b32','#333c46']:['#ffffff','#eff2f6','#e8edf4'];
  const backgrounds=[...surfaces,...surfaces.map(surface=>hex(mix(surface,base,.15)))];
  const hover=hex(mix(primary,foreground==='#ffffff'?'#000000':'#ffffff',.12));
  let ink=base;
  const target=theme==='dark'?255:0;
  for(let step=0;step<=100;step++) {
    ink=hex(rgb(base).map(value=>value+(target-value)*step/100) as RGB);
    if(backgrounds.every(background=>contrast(ink,background)>=4.5)) break;
  }
  return {'--accent':base,'--primary':primary,'--primary-text':foreground,'--primary-hover':hover,'--accent-ink':ink};
}
