export type Field={k:string;label:string;v?:string|number|boolean;type?:'num'|'text'|'check'|'pin';options?:[string,string][]}
export function form(title:string,fields:Field[],ok='ثبت',no='انصراف'){
  return new Promise<Record<string,string>|null>(res=>{
    const el=(t:string,p:object={})=>Object.assign(document.createElement(t),p) as any
    const d=el('dialog'), f=el('form',{method:'dialog',className:'card'}); f.append(el('b',{textContent:title}))
    const inputs=fields.map(x=>{
      const i=el(x.options?'select':'input')
      if(x.options) x.options.forEach(([value,textContent])=>i.append(el('option',{value,textContent})))
      else if(x.type==='check'){i.type='checkbox';i.checked=!!x.v}
      else{i.type=x.type==='pin'?'password':'text';i.inputMode=x.type==='num'||x.type==='pin'?'numeric':'text';i.value=x.v??''}
      const l=el('label',{textContent:x.label}); l.append(i); f.append(l); return i
    })
    const cancel=el('button',{type:'button',textContent:no,onclick:()=>d.close('')})
    f.append(el('button',{value:'ok',textContent:ok,className:'main'}),cancel); d.append(f); document.body.append(d)
    d.onclose=()=>{res(d.returnValue==='ok'?Object.fromEntries(fields.map((x,n)=>[x.k,x.type==='check'?(inputs[n].checked?'1':''):inputs[n].value.trim()])):null);d.remove()}
    d.showModal()
  })
}
