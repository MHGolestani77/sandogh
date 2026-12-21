import Dexie,{Table} from 'dexie'
import type {Member,Loan,Payment,Exit,Fee} from './calc'
export const db=new Dexie('sandogh') as Dexie&{members:Table<Member>;loans:Table<Loan>;payments:Table<Payment>;exits:Table<Exit>;fees:Table<Fee>;openings:Table<{id:number;amount:number}>}
// برای تغییر ساختار: version(2) با upgrade اضافه کنید
db.version(1).stores({members:'++id',loans:'++id,memberId',payments:'++id,memberId',exits:'++id,memberId',fees:'from'})
db.version(2).stores({openings:'id'})
export const names=['members','loans','payments','exits','fees','openings'] as const
export async function readAll(){
  const [members,loans,payments,exits,fees,openings]=await Promise.all(names.map(n=>db.table(n).toArray()))
  return {members,loans,payments,exits,fees,openings}
}
