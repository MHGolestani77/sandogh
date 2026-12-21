export type Member={id?:number;name:string;phone:string;join:number;note?:string;feeFrom?:number;saved?:number}
export type Loan={id?:number;memberId:number;amount:number;fee:number;count:number;start:number;upfront:boolean;old?:boolean;prepaid?:number;date?:string}
export type Payment={id?:number;memberId:number;amount:number;date:string;loan?:number;inst?:number[]}
export type Exit={id?:number;memberId:number;month:number;payout:number;date?:string}
export type Fee={from:number;amount:number}
export type Data={members:Member[];loans:Loan[];payments:Payment[];exits:Exit[];fees:Fee[];openings?:{id:number;amount:number}[]}

/** شماره ماه شمسی: سال×۱۲ + ماه − ۱ */
export function monthOf(d=new Date()){
  const p=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric'}).formatToParts(d)
  const g=(t:string)=>parseInt(p.find(x=>x.type===t)!.value)
  return g('year')*12+g('month')-1
}
export const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
export const feeAt=(f:Fee[],m:number)=>[...f].sort((a,b)=>b.from-a.from).find(x=>x.from<=m)?.amount??100000
export const loanFee=(amount:number,pct=2)=>Math.round(amount*pct/100)
export function installments(l:Loan){
  const total=l.amount+(l.upfront?0:l.fee), base=Math.floor(total/l.count)
  return Array.from({length:l.count},(_,i)=>i<l.count-1?base:total-base*(l.count-1))
}
export function statement(d:Data,id:number,now:number){
  const m=d.members.find(x=>x.id===id)!, exit=d.exits.find(x=>x.memberId===id)
  const charges:{month:number;amount:number;paid:number;loan?:number;i?:number;pre?:boolean;early?:boolean}[]=[]
  for(let k=m.feeFrom??m.join;k<=(exit?.month??now);k++) charges.push({month:k,amount:feeAt(d.fees,k),paid:0})
  for(const l of d.loans.filter(x=>x.memberId===id))
    installments(l).forEach((amount,i)=>charges.push({month:l.start+i,amount,paid:0,loan:l.id,i,pre:i<(l.prepaid??0)}))
  // قدیمی‌ترین اول؛ در هر ماه اول قسط
  charges.sort((a,b)=>a.month-b.month||Number(a.loan===undefined)-Number(b.loan===undefined))
  let cash=0
  // پرداخت زودتر از موعد: اول همان اقساط انتخاب‌شده، باقی‌مانده مثل واریز عادی
  for(const p of d.payments.filter(p=>p.memberId===id)){
    let left=p.amount
    for(const c of charges) if(c.loan!==undefined&&c.loan===p.loan&&p.inst?.includes(c.i!)){
      c.early=true
      if(!c.pre){ const x=Math.min(left,c.amount-c.paid); c.paid+=x; left-=x }
    }
    cash+=left
  }
  for(const c of charges){ if(c.pre){c.paid=c.amount;continue} if(c.month>now && !exit && !c.early) continue; const x=Math.min(cash,c.amount-c.paid); cash-=x; c.paid=exit?c.amount:c.paid+x }
  const due=charges.filter(c=>exit||c.month<=now)
  const owed=sum(due.map(c=>c.amount-c.paid))
  const overdue=sum(due.filter(c=>c.month<now).map(c=>c.amount-c.paid))
  const savings=exit?0:(m.saved??0)+sum(charges.filter(c=>c.loan===undefined).map(c=>c.paid))
  const loanLeft=sum(charges.filter(c=>c.loan!==undefined).map(c=>c.amount-c.paid))
  const credit=exit?0:cash
  const feeDebt=sum(due.filter(c=>c.loan===undefined).map(c=>c.amount-c.paid))
  return {charges,owed,overdue,savings,loanLeft,credit,payout:savings+credit-loanLeft-feeDebt,exit}
}
/** تاریخ تقریبی اول ماه شمسی، برای رکوردهایی که تاریخ دقیق ندارند */
export const monthDate=(k:number)=>{const m=k%12; return new Date(Date.UTC(Math.floor(k/12)+621,2,21+(m<6?m*31:186+(m-6)*30)+1,12)).toISOString()}
export type Entry={title:string;memberId?:number;amount:number;date?:string;approx?:boolean}
/** همه‌ی ورود و خروج‌های نقدی صندوق (قدیمی‌ترین اول). موجودی = جمع همین ردیف‌ها */
export function ledger(d:Data):Entry[]{
  const at=(date:string|undefined,month:number)=>date?{date}:{date:monthDate(month),approx:true}
  const rows:Entry[]=[]
  for(const m of d.members) if(m.saved) rows.push({title:'پس‌انداز قبلی',memberId:m.id,amount:m.saved,...at(undefined,m.feeFrom??m.join)})
  for(const l of d.loans){
    const when=at(l.date,l.start-1), memberId=l.memberId
    if(l.old) rows.push({title:'وام قبلی (مانده‌ی برنگشته)',memberId,amount:-Math.round(l.amount*(l.count-(l.prepaid??0))/l.count),...when})
    else{
      rows.push({title:'پرداخت وام',memberId,amount:-l.amount,...when})
      if(l.upfront) rows.push({title:'کارمزد کسرشده از وام',memberId,amount:l.fee,...when})
    }
  }
  for(const p of d.payments) if(p.amount) rows.push({title:p.inst?'پرداخت زودتر قسط':'واریز عضو',memberId:p.memberId,amount:p.amount,date:p.date||undefined})
  for(const e of d.exits) rows.push({title:'تسویه خروج عضو',memberId:e.memberId,amount:-e.payout,...at(e.date,e.month)})
  rows.sort((a,b)=>(a.date??'').localeCompare(b.date??''))
  const opening=d.openings?.[0]?.amount
  return opening?[{title:'موجودی اولیه',amount:opening},...rows]:rows
}
export const balance=(d:Data)=>sum(ledger(d).map(x=>x.amount))
export function feeIncome(d:Data,now:number){
  return Math.round(sum(d.loans.map(l=>{
    if(l.upfront) return l.fee
    const paid=sum(statement(d,l.memberId,now).charges.filter(c=>c.loan===l.id).map(c=>c.paid))
    return paid*l.fee/(l.amount+l.fee)
  })))
}
export const toInt=(s:string)=>Number(s.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/\D/g,''))
