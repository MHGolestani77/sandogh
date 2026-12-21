import {useState,ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {HashRouter,Routes,Route,NavLink,Link,useParams} from 'react-router-dom'
import {useLiveQuery} from 'dexie-react-hooks'
import {registerSW} from 'virtual:pwa-register'
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/500.css'
import '@fontsource/vazirmatn/700.css'
import './app.css'
import {db,names,readAll} from './db'
import {Data,Member,Loan,monthOf,statement,balance,feeIncome,loanFee,installments,sum,toInt} from './calc'
import {validate} from './validate'
import {form} from './form'
import {Profile} from './profile'
import {Ledger} from './ledger'
const splash=document.getElementById('splash')
setTimeout(()=>{splash?.classList.add('hide');setTimeout(()=>splash?.remove(),500)},1200)

declare const __APP_VERSION__:string
const V=__APP_VERSION__
const update=registerSW({
  async onNeedRefresh(){
    if(await form('نسخه جدید برنامه آماده است. اطلاعات شما حفظ می‌شود.',[],'به‌روزرسانی','بعداً')) update(true)
  },
  onRegisteredSW(_url,reg){
    if(!reg) return
    const check=()=>{ if(navigator.onLine) reg.update().catch(()=>{}) }
    setInterval(check,3600_000)
    document.addEventListener('visibilitychange',()=>{ if(!document.hidden) check() })
  }
})
if(localStorage.version&&localStorage.version!==V) form('برنامه به نسخه '+V+' به‌روزرسانی شد.',[],'باشه','بستن')
localStorage.version=V
navigator.storage?.persist?.()
const T=(n:number)=>n.toLocaleString('fa-IR')+' تومان'
const M=(k:number)=>`${Math.floor(k/12)}/${k%12+1}`
const parseM=(s:string)=>{const [y,m]=s.split('/').map(toInt);return y>=1300&&m>=1&&m<=12?y*12+m-1:null}
const theme=(t=localStorage.theme)=>{document.documentElement.style.colorScheme=t||'light dark'}
theme()
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(toInt(s))+':'+s.length)))).join('.')
function download(name:string,text:string,type:string){
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click()
}

async function editMember(m?:Member){
  const now=monthOf()
  const v=await form(m?'ویرایش عضو':'عضو جدید',[
    {k:'name',label:'نام و نام خانوادگی',v:m?.name},{k:'phone',label:'موبایل',type:'tel',v:m?.phone},{k:'note',label:'توضیحات',v:m?.note},
    {k:'join',label:'ماه عضویت',v:M(m?.join??now)},{k:'feeFrom',label:'محاسبه حق عضویت در برنامه از ماه',v:M(m?.feeFrom??m?.join??now)},
    {k:'saved',label:'پس‌انداز قبل از این ماه',type:'num',v:m?.saved??0}])
  if(!v) return
  const join=parseM(v.join), feeFrom=parseM(v.feeFrom)
  if(!v.name||join===null||feeFrom===null) return alert('نام یا ماه نادرست است (مثال: 1405/9)')
  const row={name:v.name,phone:v.phone,note:v.note,join,feeFrom,saved:toInt(v.saved)}
  const d=await readAll() as Data
  if(balance({...d,members:[...d.members.filter(x=>x.id!==m?.id),{...row,id:m?.id}]})<0) return alert('با این پس‌انداز، موجودی صندوق منفی می‌شود')
  if(m) await db.members.update(m.id!,row); else await db.members.add(row)
}
async function editLoan(d:Data,memberId:number,l?:Loan){
  const v=await form(l?'ویرایش وام':'وام جدید',[
    {k:'amount',label:'مبلغ وام',type:'num',v:l?.amount??20000000},{k:'count',label:'تعداد اقساط',type:'num',v:l?.count??10},
    {k:'start',label:'ماه اولین قسط',v:M(l?.start??monthOf()+1)},{k:'upfront',label:'کارمزد هنگام پرداخت کسر شود',type:'check',v:l?.upfront},
    {k:'old',label:'وام قبلی (پیش از شروع برنامه؛ فقط مانده کم می‌شود)',type:'check',v:l?.old},{k:'prepaid',label:'اقساط پرداخت‌شده قبلی (فقط وام قبلی)',type:'num',v:l?.prepaid??0}])
  if(!v) return
  const amount=toInt(v.amount), count=toInt(v.count), start=parseM(v.start), old=!!v.old, prepaid=old?toInt(v.prepaid):0
  if(!amount||count<1||count>600||prepaid>count||start===null) return alert('مقادیر وام نادرست است')
  const row:Loan={...(l?.id?{id:l.id}:{}),memberId,amount,count,start,old,prepaid,upfront:!!v.upfront,fee:l&&l.amount===amount?l.fee:loanFee(amount),date:l?l.date:new Date().toISOString()}
  if(balance({...d,loans:[...d.loans.filter(x=>x.id!==l?.id),row]})<0) return alert(old?'موجودی کافی نیست؛ ابتدا پس‌انداز قبلی اعضا را ثبت کنید':'موجودی صندوق کافی نیست')
  await db.loans.put(row)
}
async function pay(d:Data,id?:number){
  const active=d.members.filter(m=>!d.exits.some(e=>e.memberId===m.id))
  if(!active.length) return alert('ابتدا عضو اضافه کنید')
  const s=id?statement(d,id,monthOf()):null
  const v=await form('ثبت پرداخت',[...(id?[]:[{k:'id',label:'عضو',options:active.map(m=>[String(m.id),m.name] as [string,string])}]),
    {k:'amount',label:'مبلغ دریافتی (تومان)',type:'num',v:s?Math.max(0,s.owed-s.credit)||'':''}])
  if(v&&toInt(v.amount)>0) await db.payments.add({memberId:id??Number(v.id),amount:toInt(v.amount),date:new Date().toISOString()})
}

async function earlyPay(d:Data,l:Loan){
  const now=monthOf(), s=statement(d,l.memberId,now)
  if(s.owed>0) return alert('ابتدا بدهی سررسیدشده را تسویه کنید: '+T(s.owed))
  const next=s.charges.filter(c=>c.loan===l.id&&c.month>now&&c.paid<c.amount)
  if(!next.length) return alert('قسطی برای پرداخت زودتر نمانده است')
  const v=await form('پرداخت زودتر از موعد',[{k:'n',label:`تعداد اقساط (حداکثر ${next.length})`,type:'num',v:1}])
  if(!v) return
  const n=toInt(v.n)
  if(n<1||n>next.length) return alert('تعداد اقساط نادرست است')
  const pick=next.slice(0,n), total=sum(pick.map(c=>c.amount-c.paid)), amount=Math.max(0,total-s.credit)
  if(!confirm(`مبلغ اقساط: ${T(total)}\nاز بستانکاری: ${T(total-amount)}\nدریافتی از عضو: ${T(amount)}\nثبت شود؟`)) return
  await db.payments.add({memberId:l.memberId,amount,date:new Date().toISOString(),loan:l.id,inst:pick.map(c=>c.i!)})
}

function Home({d}:{d:Data}){
  const now=monthOf(), all=d.members.map(m=>statement(d,m.id!,now))
  const stats:[string,number][]=[['موجودی صندوق',balance(d)],['پس‌انداز اعضا',sum(all.map(s=>s.savings))],['مانده وام‌ها',sum(all.map(s=>s.loanLeft))],['کارمزد دریافتی',feeIncome(d,now)],
    ['وصولی این ماه',sum(d.payments.filter(p=>monthOf(new Date(p.date))===now).map(p=>p.amount))],['معوقات',sum(all.map(s=>s.overdue))]]
  const cash=balance(d), lent=sum(all.map(s=>s.loanLeft)), pct=cash+lent?Math.round(cash/(cash+lent)*100):100
  return <>
    <section className="hero"><span>موجودی صندوق</span><b>{T(cash)}</b>
      <div className="bar"><i style={{width:pct+'%'}}/></div>
      <div className="legend"><span>نقد: {pct.toLocaleString('fa-IR')}٪</span><span>در گردش وام: {T(lent)}</span></div></section>
    <div className="grid">
      <div className="card stat"><span>وام‌های پرداختی ({d.loans.length.toLocaleString('fa-IR')} فقره)</span><b>{T(sum(d.loans.map(l=>l.amount)))}</b></div>
      <div className="card stat"><span>وام‌های در جریان ({all.flatMap(s=>Array.from(new Set(s.charges.filter(c=>c.loan&&c.paid<c.amount).map(c=>c.loan)))).length.toLocaleString('fa-IR')} فقره)</span><b>{T(lent)}</b><span>مانده‌ی بازپرداخت</span></div>
      {stats.slice(1).filter(x=>x[0]!=='مانده وام‌ها').map(([t,v])=><div className="card stat" key={t}><span>{t}</span><b className={t==='معوقات'&&v?'bad':''}>{T(v)}</b></div>)}</div>
  </>
}

function Members({d,debtors}:{d:Data;debtors?:boolean}){
  const now=monthOf()
  async function leave(id:number){
    const s=statement(d,id,now)
    if(s.payout<0) return alert('ابتدا بدهی تسویه شود: '+T(-s.payout))
    if(s.payout>balance(d)) return alert('موجودی صندوق کافی نیست')
    if(confirm('خروج از صندوق و پرداخت '+T(s.payout)+'؟')) await db.exits.add({memberId:id,month:now,payout:s.payout,date:new Date().toISOString()})
  }
  async function undo(id:number){
    const p=d.payments.filter(x=>x.memberId===id).at(-1)
    if(!p||!confirm('آخرین پرداخت ('+T(p.amount)+') حذف شود؟')) return
    if(p.amount>balance(d)) return alert('حذف، موجودی را منفی می‌کند')
    await db.payments.delete(p.id!)
  }
  const removeLoan=async(l:Loan)=>{ if(confirm('وام '+T(l.amount)+' حذف شود؟ پرداخت‌ها به‌صورت بستانکاری می‌مانند.')) await db.loans.delete(l.id!) }
  const list=d.members.map(m=>({m,s:statement(d,m.id!,now)})).filter(x=>!debtors||x.s.owed>x.s.credit)
  if(!debtors) return <>
    <button className="main" onClick={()=>editMember()}>افزودن عضو</button>
    {!list.length&&<p>هنوز عضوی ثبت نشده است.</p>}
    <div className="grid" style={{marginTop:'.85rem'}}>{list.map(({m,s})=><Link className="card" key={m.id} to={'/member/'+m.id}>
      <div className="who"><b>{m.name.charAt(0)}</b><div><strong>{m.name}</strong><small>پس‌انداز: {T(s.savings)}</small></div><span className={'badge '+(s.overdue?'bad':s.owed?'warn':'ok')}>{s.exit?'خارج‌شده':s.overdue?'معوق':s.owed?'بدهکار':'تسویه'}</span></div></Link>)}</div>
  </>
  return <>
    {!debtors&&<button className="main" onClick={()=>editMember()}>افزودن عضو</button>}
    {!list.length&&<p>{debtors?'بدهکاری وجود ندارد.':'هنوز عضوی ثبت نشده است.'}</p>}
    <div className="grid">{list.map(({m,s})=><div className="card" key={m.id}>
      <div className="who"><b>{m.name.charAt(0)}</b><div><strong>{m.name}</strong><small>{m.phone}</small></div>
      <span className={'badge '+(s.overdue?'bad':s.owed?'warn':'ok')}>{s.exit?'خارج‌شده':s.overdue?'معوق':s.owed?'در انتظار پرداخت':'تسویه'}</span></div>
      <span className="due">قابل پرداخت: {T(Math.max(0,s.owed-s.credit))}</span>
      <span>پس‌انداز: {T(s.savings)} | بستانکاری: {T(s.credit)}</span>
      {debtors&&<Link to={'/member/'+m.id}>جزئیات عضو</Link>}
      {d.loans.filter(l=>l.memberId===m.id).map(l=>{
        const c=s.charges.filter(x=>x.loan===l.id), paid=sum(c.map(x=>x.paid)), next=c.find(x=>x.paid<x.amount), total=sum(installments(l))
        return <div key={l.id}><span>وام {T(l.amount)}، مانده {T(total-paid)}، {c.filter(x=>x.paid<x.amount).length} قسط{next&&`، سررسید ${M(next.month)}`}</span><progress value={paid} max={total}/>
          {!s.exit&&!debtors&&<div className="row"><button onClick={()=>editLoan(d,m.id!,l)}>ویرایش وام</button><button className="danger" onClick={()=>removeLoan(l)}>حذف وام</button></div>}</div>})}
      {!s.exit&&<div className="row"><button className="main" onClick={()=>pay(d,m.id)}>ثبت پرداخت</button>
        {!debtors&&<><button onClick={()=>{if(!s.loanLeft||confirm('این عضو وام فعال دارد. ادامه می‌دهید؟'))editLoan(d,m.id!)}}>وام جدید</button><button onClick={()=>editMember(m)}>ویرایش</button><button className="danger" onClick={()=>undo(m.id!)}>حذف آخرین پرداخت</button><button className="danger" onClick={()=>leave(m.id!)}>خروج</button></>}</div>}
    </div>)}</div>
  </>
}

function Settings({d}:{d:Data}){
  function backup(){
    download('sandogh-backup.json',JSON.stringify({app:'sandogh',v:2,...d}),'application/json')
    localStorage.lastBackup=Date.now()
  }
  function csv(){
    const q=(x:unknown)=>'"'+String(x).replace(/^([=+\-@])/,"'$1").replace(/"/g,'""')+'"'
    const name=(id:number)=>d.members.find(m=>m.id===id)?.name??''
    const rows=[['نوع','عضو','مبلغ','تاریخ'],...d.payments.map(p=>['پرداخت',name(p.memberId),p.amount,new Date(p.date).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'})]),
      ...d.loans.map(l=>[l.old?'وام قبلی':'وام',name(l.memberId),l.amount,M(l.start)]),...d.exits.map(e=>['خروج',name(e.memberId),e.payout,M(e.month)])]
    download('sandogh.csv','\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n'),'text/csv')
  }
  async function restore(file?:File){
    if(!file) return
    try{
      const j=validate(JSON.parse(await file.text())) as any
      if(!confirm('همه داده‌های فعلی جایگزین شود؟')) return
      await db.transaction('rw',names.map(n=>db.table(n)),async()=>{for(const n of names){await db.table(n).clear();await db.table(n).bulkAdd(j[n])}})
    }catch{alert('فایل پشتیبان معتبر نیست')}
  }
  async function fee(){
    const v=await form('حق عضویت از ماه بعد',[{k:'a',label:'مبلغ',type:'num',v:100000}])
    if(v&&toInt(v.a)) await db.fees.put({from:monthOf()+1,amount:toInt(v.a)})
  }
  async function opening(){
    const v=await form('موجودی اولیه صندوق',[{k:'a',label:'پول اضافه صندوق، غیر از پس‌انداز قبلی اعضا',type:'num',v:d.openings?.[0]?.amount??0}])
    if(!v) return
    const row={id:1,amount:toInt(v.a)}
    if(balance({...d,openings:[row]})<0) return alert('موجودی منفی می‌شود')
    await db.openings.put(row)
  }
  async function pin(){
    const v=await form('قفل PIN (خالی = حذف قفل)',[{k:'p',label:'PIN حداقل ۴ رقم',type:'pin'}])
    if(!v) return
    if(!v.p) return localStorage.removeItem('pin')
    if(!/^[0-9۰-۹]{4,}$/.test(v.p)) return alert('حداقل ۴ رقم وارد کنید')
    localStorage.pin=await hash(v.p)
  }
  async function reset(){
    const v=await form('همه اعضا، وام‌ها و تراکنش‌ها برای همیشه پاک می‌شوند. اول پشتیبان بگیرید.',[{k:'w',label:'برای تأیید بنویسید: حذف'}],'پاک شود')
    if(!v) return
    if(v.w!=='حذف') return alert('کلمه تأیید نادرست است؛ چیزی پاک نشد')
    await db.transaction('rw',names.map(n=>db.table(n)),async()=>{for(const n of names) await db.table(n).clear()})
    localStorage.removeItem('lastBackup')
    alert('همه اطلاعات پاک شد')
  }
  return <div className="card">
    <button onClick={opening}>موجودی اولیه</button><button onClick={fee}>تغییر حق عضویت</button>
    <label>ظاهر<select defaultValue={localStorage.theme??''} onChange={e=>{localStorage.theme=e.target.value;theme()}}><option value="">مطابق دستگاه</option><option value="light">روشن</option><option value="dark">تیره</option></select></label>
    <button onClick={pin}>قفل PIN</button><button onClick={backup}>دریافت پشتیبان</button><button onClick={csv}>خروجی CSV</button>
    <label>بازیابی پشتیبان<input type="file" accept=".json" onChange={e=>restore(e.target.files?.[0])}/></label>
    <button className="danger" onClick={reset}>ریست (پاک کردن همه اطلاعات)</button>
    <span>نسخه برنامه: {V}</span>
    <span>نصب در iOS: در Safari دکمه Share و سپس Add to Home Screen.</span>
  </div>
}

function Lock({children}:{children:ReactNode}){
  const [open,setOpen]=useState(!localStorage.pin)
  if(open) return <>{children}</>
  return <main><button className="main" onClick={async()=>{
    const v=await form('ورود',[{k:'p',label:'PIN',type:'pin'}])
    if(v){ if(await hash(v.p)===localStorage.pin) setOpen(true); else alert('PIN نادرست است') }
  }}>ورود با PIN</button></main>
}

function App(){
  const d=useLiveQuery(readAll) as Data|undefined
  if(!d) return <p>در حال بارگذاری…</p>
  const stale=d.members.length>0&&Date.now()-Number(localStorage.lastBackup??0)>30*864e5
  return <HashRouter><header><img src={import.meta.env.BASE_URL+'icon.svg'} alt=""/>صندوق قرض‌الحسنه قدس</header><nav>{[['/','داشبورد','M4 11l8-7 8 7v9H4z'],['/collect','وصولی ماه','M5 4h14v16H5zM8 12l3 3 5-6'],['/members','اعضا','M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-9 14-9 14 0M17 4a4 4 0 010 7M18 15c3 1 4 3 4 6'],['/ledger','گردش','M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4'],['/settings','تنظیمات','M4 7h16M4 17h16M9 4v6M15 14v6']].map(([to,t,icon])=><NavLink key={to} to={to} end><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon}/></svg>{t}</NavLink>)}</nav>
    <main>{stale&&<p className="warn">بیش از ۳۰ روز است پشتیبان نگرفته‌اید. <Link to="/settings">پشتیبان‌گیری</Link></p>}
      <Routes><Route path="/" element={<Home d={d}/>}/><Route path="/collect" element={<Members d={d} debtors/>}/><Route path="/members" element={<Members d={d}/>}/><Route path="/member/:id" element={<Profile d={d} pay={pay} editMember={editMember} editLoan={editLoan} earlyPay={earlyPay}/>}/><Route path="/ledger" element={<Ledger d={d}/>}/><Route path="/settings" element={<Settings d={d}/>}/></Routes></main>
    <button className="fab main" aria-label="ثبت پرداخت" onClick={()=>pay(d)}>＋ پرداخت</button></HashRouter>
}
createRoot(document.getElementById('root')!).render(<Lock><App/></Lock>)
