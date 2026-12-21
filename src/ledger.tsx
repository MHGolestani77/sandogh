import {Data,ledger} from './calc'

const T=(n:number)=>n.toLocaleString('fa-IR')+' تومان'

export function Ledger({d}:{d:Data}){
  let total=0
  // مانده از قدیم به جدید حساب می‌شود و نمایش از جدید به قدیم است
  const rows=ledger(d).map(x=>({...x,after:total+=x.amount})).reverse()
  const day=(s:string,approx?:boolean)=>new Date(s).toLocaleString('fa-IR',approx?{year:'numeric',month:'long'}:{dateStyle:'long',timeStyle:'short'})
  return <div className="card">
    <b>گردش صندوق · موجودی {T(total)}</b>
    {!rows.length&&<p>هنوز گردشی ثبت نشده است.</p>}
    {rows.map((r,i)=><div className="line" key={i}>
      <div><b>{r.title}</b><small>{[d.members.find(m=>m.id===r.memberId)?.name,r.date&&day(r.date,r.approx)].filter(Boolean).join(' · ')}</small></div>
      <div className="end"><b className={r.amount<0?'bad':'ok'}><bdi dir="ltr">{r.amount<0?'−':'+'}{Math.abs(r.amount).toLocaleString('fa-IR')}</bdi></b><small>مانده: {T(r.after)}</small></div>
    </div>)}
  </div>
}
