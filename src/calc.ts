export type Member={id?:number;name:string;phone:string;join:number;note?:string;feeFrom?:number;saved?:number}
export type Loan={id?:number;memberId:number;amount:number;fee:number;count:number;start:number;upfront:boolean;old?:boolean;prepaid?:number}
export type Payment={id?:number;memberId:number;amount:number;date:string}
export type Exit={id?:number;memberId:number;month:number;payout:number}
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
  const charges:{month:number;amount:number;paid:number;loan?:number;pre?:boolean}[]=[]
  for(let k=m.feeFrom??m.join;k<=(exit?.month??now);k++) charges.push({month:k,amount:feeAt(d.fees,k),paid:0})
  for(const l of d.loans.filter(x=>x.memberId===id))
    installments(l).forEach((amount,i)=>charges.push({month:l.start+i,amount,paid:0,loan:l.id,pre:i<(l.prepaid??0)}))
  // قدیمی‌ترین اول؛ در هر ماه اول قسط
  charges.sort((a,b)=>a.month-b.month||Number(a.loan===undefined)-Number(b.loan===undefined))
  let cash=sum(d.payments.filter(p=>p.memberId===id).map(p=>p.amount))
  for(const c of charges){ if(c.pre){c.paid=c.amount;continue} if(c.month>now && !exit) continue; c.paid=exit?c.amount:Math.min(cash,c.amount); cash-=c.paid }
  const due=charges.filter(c=>exit||c.month<=now)
  const owed=sum(due.map(c=>c.amount-c.paid))
  const overdue=sum(due.filter(c=>c.month<now).map(c=>c.amount-c.paid))
  const savings=exit?0:(m.saved??0)+sum(charges.filter(c=>c.loan===undefined).map(c=>c.paid))
  const loanLeft=sum(charges.filter(c=>c.loan!==undefined).map(c=>c.amount-c.paid))
  const credit=exit?0:cash
  const feeDebt=sum(due.filter(c=>c.loan===undefined).map(c=>c.amount-c.paid))
  return {charges,owed,overdue,savings,loanLeft,credit,payout:savings+credit-loanLeft-feeDebt,exit}
}
export const balance=(d:Data)=>(d.openings?.[0]?.amount??0)+sum(d.members.map(m=>m.saved??0))+sum(d.payments.map(p=>p.amount))
  // بخشی از وام قبلی که هنوز برنگشته، در صندوق نقد نیست
  -sum(d.loans.filter(l=>l.old).map(l=>Math.round(l.amount*(l.count-(l.prepaid??0))/l.count)))
  -sum(d.loans.filter(l=>!l.old).map(l=>l.amount-(l.upfront?l.fee:0)))-sum(d.exits.map(e=>e.payout))
export function feeIncome(d:Data,now:number){
  return Math.round(sum(d.loans.map(l=>{
    if(l.upfront) return l.fee
    const paid=sum(statement(d,l.memberId,now).charges.filter(c=>c.loan===l.id).map(c=>c.paid))
    return paid*l.fee/(l.amount+l.fee)
  })))
}
export const toInt=(s:string)=>Number(s.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/\D/g,''))
