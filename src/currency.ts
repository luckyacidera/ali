/** Keep the currency symbol and value together with a readable nonbreaking gap. */
export function formatCurrency(value:number,currency:string,options:Intl.NumberFormatOptions={}){
 if(!Number.isFinite(value))return 'Unavailable';
 const parts=new Intl.NumberFormat('en-PH',{style:'currency',currency,...options}).formatToParts(value);
 return parts.map((part,index)=>part.type==='currency'?part.value+'\u00a0':part.type==='literal'&&parts[index-1]?.type==='currency'?'':part.value).join('');
}
