export type Field={k:string;label:string;v?:string|number|boolean;type?:'tel'|'num'|'text'|'check'|'pin';options?:[string,string][]}
// جداکردن سه‌رقمی با حفظ جای مکان‌نما
function group(i:HTMLInputElement){
  const digits=(s:string)=>s.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/\D/g,'')
  const before=digits(i.value.slice(0,i.selectionStart??i.value.length)).length
  i.value=digits(i.value).replace(/\B(?=(\d{3})+(?!\d))/g,',')
  let pos=0
  for(let n=0;pos<i.value.length&&n<before;pos++) if(i.value[pos]!==',') n++
  if(document.activeElement===i) i.setSelectionRange(pos,pos)
}
export function form(title:string,fields:Field[],ok='ثبت',no='انصراف'){
  return new Promise<Record<string,string>|null>(res=>{
    const el=(t:string,p:object={})=>Object.assign(document.createElement(t),p) as any
    const d=el('dialog'), f=el('form',{method:'dialog',className:'card'}); f.append(el('b',{textContent:title}))
    const inputs=fields.map(x=>{
      const i=el(x.options?'select':'input')
      if(x.options) x.options.forEach(([value,textContent])=>i.append(el('option',{value,textContent})))
      else if(x.type==='check'){i.type='checkbox';i.checked=!!x.v}
      else{i.type=x.type==='pin'?'password':'text';i.inputMode=x.type==='num'||x.type==='pin'?'numeric':'text';i.value=x.v??''
        if(x.type==='tel') i.inputMode='tel'
        if(x.type==='num'){ group(i); i.oninput=()=>group(i) }
      }
      const l=el('label',{textContent:x.label}); l.append(i); f.append(l); return i
    })
    const cancel=el('button',{type:'button',textContent:no,onclick:()=>d.close('')})
    f.append(el('button',{value:'ok',textContent:ok,className:'main'}),cancel); d.append(f); document.body.append(d)
    d.onclose=()=>{res(d.returnValue==='ok'?Object.fromEntries(fields.map((x,n)=>[x.k,x.type==='check'?(inputs[n].checked?'1':''):inputs[n].value.trim()])):null);d.remove()}
    d.showModal()
  })
}
