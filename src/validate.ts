import {Data,balance} from './calc'
const int=(v:unknown)=>Number.isSafeInteger(v)&&(v as number)>=0
export function validate(j:any):Data{
  const bad=()=>{throw new Error('invalid')}
  if(j?.app!=='sandogh'||![1,2].includes(j.v)) bad()
  j.openings??=[]
  const rows=(k:string,ok:(x:any)=>boolean,key='id')=>{
    const a=j[k]; if(!Array.isArray(a)||!a.every(x=>x&&int(x[key])&&ok(x))||new Set(a.map(x=>x[key])).size!==a.length) bad()
    return a as any[]
  }
  const ids=new Set(rows('members',m=>typeof m.name==='string'&&typeof m.phone==='string'&&int(m.join)&&int(m.saved??0)&&int(m.feeFrom??0)).map(m=>m.id))
  const own=(x:any)=>ids.has(x.memberId)
  rows('loans',l=>own(l)&&int(l.amount)&&int(l.fee)&&int(l.start)&&int(l.count)&&l.count>0&&l.count<=600&&int(l.prepaid??0)&&typeof l.upfront==='boolean')
  rows('payments',p=>own(p)&&int(p.amount)&&!isNaN(Date.parse(p.date))&&(p.inst===undefined||(Array.isArray(p.inst)&&p.inst.every(int))))
  rows('exits',e=>own(e)&&int(e.month)&&int(e.payout))
  rows('fees',f=>int(f.amount),'from')
  rows('openings',o=>int(o.amount))
  if(balance(j)<0) bad()
  return j
}
