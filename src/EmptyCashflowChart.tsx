import { useId } from 'react';

export function EmptyCashflowChart({onIncome,onExpense}:{onIncome:()=>void;onExpense:()=>void}) {
  const id=useId().replace(/:/g,'');
  const months=Array.from({length:6},(_,index)=>new Date(new Date().getFullYear(),new Date().getMonth()-5+index,1).toLocaleDateString('en-US',{month:'short'}));
  return <div className="empty-cashflow">
    <div className="empty-cashflow-status"><span>No transactions yet</span><div><span className="preview-legend-income"/>Income<span className="preview-legend-expense"/>Expenses</div></div>
    <div className="empty-cashflow-plot">
      <svg viewBox="0 0 650 250" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={`preview-fill-${id}`} x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".1"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></linearGradient><linearGradient id={`preview-stroke-${id}`}><stop stopColor="var(--accent)" stopOpacity=".15"/><stop offset=".6" stopColor="var(--accent)" stopOpacity=".6"/><stop offset="1" stopColor="var(--accent)" stopOpacity=".15"/></linearGradient></defs>
        {[35,90,145,200].map(y=><line key={y} x1="16" x2="634" y1={y} y2={y} className="preview-grid-line"/>)}
        <path d="M16 182 C70 182 82 132 140 142 S222 196 264 141 S348 145 388 99 S470 127 512 73 S596 66 634 46 L634 216 L16 216Z" fill={`url(#preview-fill-${id})`}/>
        <path d="M16 182 C70 182 82 132 140 142 S222 196 264 141 S348 145 388 99 S470 127 512 73 S596 66 634 46" fill="none" stroke={`url(#preview-stroke-${id})`} strokeWidth="2.5"/>
        <path d="M16 203 C80 203 90 180 140 188 S220 153 264 173 S340 191 388 152 S470 176 512 145 S590 150 634 115" fill="none" className="preview-expense-line" strokeWidth="2" strokeDasharray="5 6"/>
      </svg>
      <div className="preview-months">{months.map((month,index)=><span key={index}>{month}</span>)}</div>
    </div>
    <div className="empty-cashflow-footer"><div><strong>Make your first entry</strong><p>Illustrative preview. Your real chart appears after you add a transaction.</p></div><div className="financial-start-actions"><button className="button button-solid" onClick={onIncome}>Add income</button><button className="button button-outline" onClick={onExpense}>Add expense</button></div></div>
  </div>;
}
