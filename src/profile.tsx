import {useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {db} from './db'
import {Data,Member,Loan,monthOf,statement,balance,installments,sum} from './calc'

const F=(n:number)=>n.toLocaleString('fa-IR')
const T=(n:number)=>F(n)+' تومان'
const names=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']
const M=(k:number)=>names[k%12]+' '+Math.floor(k/12).toLocaleString('fa-IR',{useGrouping:false})
type Props={d:Data;pay:(d:Data,id:number)=>void;editMember:(m:Member)=>void;editLoan:(d:Data,id:number,l?:Loan)=>void;earlyPay:(d:Data,l:Loan)=>void}

export function Profile({d,pay,editMember,editLoan,earlyPay}:Props){
  const id=Number(useParams().id), m=d.members.find(x=>x.id===id)
  const [tab,setTab]=useState(0)
  if(!m) return <p>عضو پیدا نشد.</p>
  const now=monthOf(), s=statement(d,id,now), loans=d.loans.filter(l=>l.memberId===id)
  const payments=d.payments.filter(p=>p.memberId===id), due=Math.max(0,s.owed-s.credit)
  async function leave(){
    if(s.payout<0) return alert('ابتدا بدهی تسویه شود: '+T(-s.payout))
    if(s.payout>balance(d)) return alert('موجودی صندوق کافی نیست')
    if(confirm('خروج از صندوق و پرداخت '+T(s.payout)+'؟')) await db.exits.add({memberId:id,month:now,payout:s.payout,date:new Date().toISOString()})
  }
  async function undo(){
    const p=payments.at(-1)
    if(!p||!confirm('آخرین پرداخت ('+T(p.amount)+') حذف شود؟')) return
    if(p.amount>balance(d)) return alert('حذف، موجودی را منفی می‌کند')
    await db.payments.delete(p.id!)
  }
  const section=(i:number)=>'panel'+(tab===i?'':' off')
  return <div className="profile">
    <Link to="/members">→ همه‌ی اعضا</Link>
    <section className="hero phead">
      <div className="avatar">{m.name.charAt(0)}</div>
      <h1>{m.name}</h1>
      <p><bdi>{m.phone}</bdi>{m.phone&&' · '}عضو از {M(m.join)}</p>
      <span className="pill">{s.exit?'خارج‌شده':s.overdue?'معوق':due?'در انتظار پرداخت':'تسویه'}</span>
      <div className="total"><small>موجودی در صندوق</small><b>{T(s.savings)}</b></div>
    </section>
    <div className="tiles">
      {([['قابل پرداخت',due,due?'warn':'ok'],['مانده وام',s.loanLeft,''],['بستانکاری',s.credit,'']] as const).map(([t,v,c])=><div className="card" key={t}><small>{t}</small><b className={c}>{F(v)}</b></div>)}
      <div className="card"><small>دفعات دریافت وام</small><b>{F(loans.length)}</b></div>
    </div>
    {!s.exit&&<div className="row">
      <button className="main" onClick={()=>pay(d,id)}>ثبت پرداخت</button>
      <button onClick={()=>{if(!s.loanLeft||confirm('این عضو وام فعال دارد. ادامه می‌دهید؟'))editLoan(d,id)}}>وام جدید</button>
      <button onClick={()=>editMember(m)}>ویرایش مشخصات</button>
    </div>}
    <div className="tabs">{['وام‌ها','اقساط و حق عضویت','واریزی‌ها'].map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>setTab(i)}>{t}</button>)}</div>

    <div className={section(0)}>{!loans.length&&<p>این عضو هنوز وامی نگرفته است.</p>}
      {loans.map(l=>{
        const c=s.charges.filter(x=>x.loan===l.id), total=sum(installments(l)), paid=sum(c.map(x=>x.paid)), next=c.find(x=>x.paid<x.amount)
        return <div className="card" key={l.id}>
          <div className="line"><b>وام {T(l.amount)}</b><span className={'badge '+(next?'warn':'ok')}>{next?'در جریان':'تسویه'}</span></div>
          <progress value={paid} max={total}/>
          <div className="line"><span>پرداخت‌شده {F(paid)}</span><span>مانده {F(total-paid)}</span></div>
          <small>{F(c.filter(x=>x.paid<x.amount).length)} قسط باقیمانده از {F(l.count)}{next&&' · سررسید بعدی '+M(next.month)}</small>
          {!s.exit&&<div className="row">{next&&<button className="main" onClick={()=>earlyPay(d,l)}>پرداخت زودتر قسط</button>}<button onClick={()=>editLoan(d,id,l)}>ویرایش</button><button className="danger" onClick={()=>{if(confirm('این وام حذف شود؟'))db.loans.delete(l.id!)}}>حذف</button></div>}
        </div>})}
    </div>
    <div className={section(1)}><div className="card">{s.charges.map((c,i)=>{
      const [t,k]=c.paid===c.amount?['پرداخت‌شده','ok']:c.month<now?['معوق','bad']:c.paid?['ناقص','warn']:['سررسیدنشده','']
      return <div className="line" key={i}><div><b>{c.loan?'قسط وام':'حق عضویت'}</b><small>{M(c.month)}</small></div><div className="end"><b>{F(c.amount)}</b><span className={'badge '+k}>{t}</span></div></div>})}</div></div>
    <div className={section(2)}><div className="card">{!payments.length&&<p>واریزی ثبت نشده است.</p>}
      {[...payments].reverse().map(p=><div className="line" key={p.id}><span>{new Date(p.date).toLocaleString('fa-IR',{dateStyle:'long',timeStyle:'short'})}</span><b className="ok">{T(p.amount)}</b></div>)}</div></div>

    <div className="row">
      <button onClick={()=>print()}>چاپ / ذخیره PDF</button>
      {!s.exit&&<><button className="danger" onClick={undo}>حذف آخرین پرداخت</button><button className="danger" onClick={leave}>خروج از صندوق</button></>}
    </div>
  </div>
}
