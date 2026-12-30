'use strict';
const root=document.documentElement, API=window.PORTAL.api;
const T=(vi,en)=>root.dataset.lang==='vi'?vi:en;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];

/* language: the last choice, else the language of the browser */
function setLang(l,keep){
  root.dataset.lang=root.lang=l; if(keep) try{localStorage.setItem('lang',l)}catch{}
  $$('[data-lang-button]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.langButton===l)); document.dispatchEvent(new Event('lang'));
}
{let l; try{l=localStorage.getItem('lang')}catch{} root.dataset.lang=root.lang=l==='vi'||l==='en'?l:(navigator.language||'').toLowerCase().startsWith('vi')?'vi':'en'}
document.addEventListener('DOMContentLoaded',()=>{$$('[data-lang-button]').forEach(b=>b.onclick=()=>setLang(b.dataset.langButton,true)); setLang(root.dataset.lang)});

/* an element with text, never HTML, so that nothing a person typed can run as code */
function el(tag,props={},...kids){const e=document.createElement(tag); for(const[k,v]of Object.entries(props)){if(v==null||v===false)continue; if(k==='class')e.className=v; else if(k.startsWith('on'))e[k]=v; else e.setAttribute(k,v===true?'':v)} e.append(...kids.filter(x=>x!=null&&x!==false)); return e}

const fill=(e,...kids)=>e.replaceChildren(...kids.filter(x=>x!=null&&x!==false&&x!==''));

async function call(method,path,{body,token}={}){
  let r; const headers={}; if(token)headers.Authorization='Bearer '+token; if(body)headers['Content-Type']='application/json';
  try{r=await fetch(API+'/api/'+path,{method,headers,body:body&&JSON.stringify(body)})}
  catch{throw Object.assign(new Error('offline'),{data:{vi:'Hiện không kết nối được với máy chủ. Vui lòng thử lại sau ít phút.',en:'The server cannot be reached right now. Please try again in a few minutes.'}})}
  const d=await r.json().catch(()=>({})); if(!r.ok)throw Object.assign(new Error(d.error||r.status),{status:r.status,data:d.en?d:{vi:'Đã có lỗi từ phía máy chủ. Vui lòng thử lại.',en:'Something went wrong on the server. Please try again.'}}); return d;
}
const message=e=>e.data?T(e.data.vi,e.data.en):T('Đã có lỗi. Vui lòng tải lại trang.','Something went wrong. Please reload the page.');

const zone={timeZone:'Asia/Ho_Chi_Minh'};
const day=(t,year)=>new Date(t*1000).toLocaleDateString(T('vi-VN','en-GB'),{...zone,day:T('2-digit','numeric'),month:T('2-digit','short'),...(year||T(1,0)?{year:'numeric'}:{})});
const when=t=>{const h=new Date(t*1000).toLocaleTimeString('en-GB',{...zone,hour:'2-digit',minute:'2-digit'}); return T(`${h} ngày ${day(t,1)} (giờ Việt Nam)`,`${day(t,1)}, ${h} (Vietnam time)`)};
const pct=x=>x==null?'':Math.round(100*x)+'%';
const points=x=>x==null?'':x.toLocaleString(T('vi-VN','en-GB'),{minimumFractionDigits:1,maximumFractionDigits:1});
const spread=r=>r.runs>1&&r.sd!=null?el('span',{class:'sd'},' ± '+points(r.sd)):'';      /* standard deviation between the runs of an entry */
const model=b=>(b||'').split('/').pop().replace(/^NVIDIA-Nemotron-Labs-/,'').replace(/-BF16$/,'');
const bytes=n=>n<1e3?n+' B':n<1e6?(n/1e3).toFixed(1)+' KB':n<1e9?(n/1e6).toFixed(1)+' MB':(n/1e9).toFixed(2)+' GB';
