import {test,expect} from 'vitest'
import {installments,loanFee,statement,balance,ledger,monthDate,monthOf,toInt,Data} from './calc'
const loan={id:1,memberId:1,amount:20_000_000,fee:400_000,count:10,start:10,upfront:false}
const d:Data={members:[{id:1,name:'الف',phone:'',join:10}],loans:[loan],payments:[{memberId:1,amount:2_100_000,date:''}],exits:[],fees:[]}
test('کارمزد و اقساط',()=>{
  expect(loanFee(20_000_000)).toBe(400_000)
  expect(installments(loan)).toEqual(Array(10).fill(2_040_000))
  expect(installments({...loan,count:3}).at(-1)).toBe(6_800_000)
})
test('اول قسط، بعد حق عضویت',()=>{
  const s=statement(d,1,10)
  expect([s.savings,s.owed,s.loanLeft]).toEqual([60_000,40_000,18_360_000])
})
test('مازاد بستانکاری و موجودی',()=>{
  expect(statement({...d,loans:[]},1,10).credit).toBe(2_000_000)
  expect(balance(d)).toBe(-17_900_000)
})
test('ارقام فارسی',()=>expect(toInt('۲٬۰۰۰')).toBe(2000))
test('وام قبلی از موجودی کم نمی‌شود',()=>{
  const old={...d,members:[{...d.members[0],saved:20_000_000}],payments:[],loans:[{...loan,old:true,prepaid:4}],openings:[{id:1,amount:5_000_000}]}
  expect(balance(old)).toBe(13_000_000)
  expect(statement(old,1,10).loanLeft).toBe(12_240_000)
})
test('پرداخت وام از موجودی کم می‌شود و در گردش می‌آید',()=>{
  const base:Data={members:[{id:1,name:'الف',phone:'',join:10}],loans:[],payments:[{memberId:1,amount:30_000_000,date:'2026-01-01T00:00:00Z'}],exits:[],fees:[]}
  const l={...loan,date:'2026-02-01T00:00:00Z'}
  expect(balance({...base,loans:[l]})).toBe(10_000_000)
  expect(balance({...base,loans:[{...l,upfront:true}]})).toBe(10_400_000)
  expect(ledger({...base,loans:[l]}).map(x=>x.amount)).toEqual([30_000_000,-20_000_000])
})
test('تاریخ تقریبی در همان ماه شمسی است',()=>{
  for(let k=1400*12;k<1420*12;k++) expect(monthOf(new Date(monthDate(k)))).toBe(k)
})
test('پرداخت زودتر قسط، با پول و با بستانکاری',()=>{
  const base:Data={members:[{id:1,name:'الف',phone:'',join:10,feeFrom:99}],loans:[loan],payments:[{memberId:1,amount:2_040_000,date:''}],exits:[],fees:[]}
  const early={memberId:1,amount:2_040_000,date:'',loan:1,inst:[1]}
  const s=statement({...base,payments:[...base.payments,early]},1,10)
  expect([s.loanLeft,s.credit,s.owed]).toEqual([16_320_000,0,0])
  const c=statement({...base,payments:[{memberId:1,amount:4_080_000,date:''},{...early,amount:0}]},1,10)
  expect([c.loanLeft,c.credit]).toEqual([16_320_000,0])
})
