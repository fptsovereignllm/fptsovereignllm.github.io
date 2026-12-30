'use strict';
const token=location.hash.slice(1), PIECE=16*2**20;
let me=null, gate=null, docs=null, open='', jobs={}, note={}, sending=false, asking=false, skew=0;
const api=(m,p,b)=>call(m,p,{body:b,token});
const FILES=[['harness.json',true,['Cấu hình điều khiển quá trình suy luận','Your configuration of the inference harness'],'.json'],['REPORT.md',true,['Báo cáo kỹ thuật, tối đa hai trang','Your technical report, at most two pages'],'.md'],['model.safetensors',false,['Chỉ khi bạn đã thay đổi trọng số','Only if you changed the weights'],'.safetensors']];

/* ---- uploads: pieces of 16 MB, continued after an interruption at the place that the server names */
function put(name,file,from,job){
  const part=file.slice(from,Math.min(file.size,from+PIECE)), q=new URLSearchParams({offset:from,total:file.size,tag:file.size+'-'+file.lastModified});
  return new Promise((ok,no)=>{const x=job.x=new XMLHttpRequest(); x.open('PUT',`${API}/api/files/${name}?${q}`); x.setRequestHeader('Authorization','Bearer '+token); x.setRequestHeader('Content-Type','application/octet-stream'); x.timeout=600000;
    x.upload.onprogress=e=>{job.at=from+Math.min(e.loaded,part.size);progress(name)}; x.onerror=x.ontimeout=()=>no(new Error('offline')); x.onabort=()=>no(new Error('stopped'));
    x.onload=()=>{let d={};try{d=JSON.parse(x.responseText)}catch{} if(x.status===200)ok(d.size); else if(x.status===409&&d.error==='offset')ok(d.size); else no(Object.assign(new Error(d.error||'server'),{status:x.status,data:d.en?d:null}))}; x.send(part)});
}
async function upload(name,file){
  const spec=FILES.find(f=>f[0]===name), most=me.limits[name]; note[name]=''; asking=false;
  if(!file.size||file.size>most){note[name]=file.size?T(`Tệp quá lớn. Tối đa ${bytes(most)}.`,`This file is too large. The limit is ${bytes(most)}.`):T('Tệp này trống.','This file is empty.');return paint()}
  if(!file.name.toLowerCase().endsWith(spec[3])){note[name]=T(`Vui lòng chọn tệp ${spec[3]}.`,`Please choose a ${spec[3]} file.`);return paint()}
  const job=jobs[name]={at:0,size:file.size,from:Date.now(),waiting:false}, tag=file.size+'-'+file.lastModified, have=me.files[name]; let at=have&&have.tag===tag&&have.total===file.size&&have.size<file.size?have.size:0, fails=0; job.start=at; job.at=at; paint();
  while(at<file.size||!at)try{at=await put(name,file,at,job); job.at=at; fails=0; job.waiting=false; progress(name)}
    catch(e){if(e.message==='stopped')break; const again=e.message==='offline'||e.status>=500&&e.status!==507||e.status===429; if(!again||++fails>40){note[name]=e.data?T(e.data.vi,e.data.en):T('Tải lên bị gián đoạn. Hãy chọn lại đúng tệp này để tiếp tục.','The upload was interrupted. Choose the same file again to continue.');break}
      job.waiting=true; progress(name); await new Promise(r=>setTimeout(r,Math.min(30000,1000*2**fails)))}
  delete jobs[name]; await refresh();
}
function progress(name){
  const j=jobs[name], b=$(`[data-bar="${name}"]`); if(!j||!b)return; const s=(Date.now()-j.from)/1000, v=(j.at-j.start)/s, left=v>0?(j.size-j.at)/v:0; $('progress',b).value=j.at;
  $('p',b).textContent=j.waiting?T('Mất kết nối, đang thử lại…','Connection lost, trying again…'):`${bytes(j.at)} / ${bytes(j.size)}`+(s>5&&left>5?T(`, còn khoảng ${span(left)}`,`, about ${span(left)} left`):'');
}
const span=s=>{const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),n=(x,vi,one,many)=>x+' '+T(vi,x===1?one:many); return d?n(d,'ngày','day','days')+(h?' '+n(h,'giờ','hour','hours'):''):h?n(h,'giờ','hour','hours')+(m?' '+n(m,'phút','minute','minutes'):''):m?n(m,'phút','minute','minutes'):T('dưới 1 phút','less than a minute')};

/* asks inside the page: some browsers inside other apps do not show confirm() */
function ask(yes){asking=yes; paint(); $(yes?'#sure':'#send').focus()}
function sure(){
  const left=me.allowed-me.used; return el('div',{class:'note',id:'sure',tabindex:-1,role:'group'},el('p',{},T(`Nộp bài với các tệp này? Bạn sẽ dùng 1 trong ${left} lượt còn lại và không thể thay đổi tệp sau đó.`,`Submit these files? This uses one of your ${left} remaining submission${left>1?'s':''}, and the files cannot be changed afterwards.`)),
    el('p',{},el('button',{type:'button',class:'main',onclick:submit},T('Nộp ngay','Yes, submit')),' ',el('button',{type:'button',class:'plain',onclick:()=>ask(false)},T('Quay lại','Go back'))));
}
async function submit(){
  asking=false; sending=true; note.submit=''; paint(); try{await api('POST','submit')}catch(e){note.submit=message(e)} sending=false; await refresh(); if(!note.submit)$('#results').scrollIntoView();
}
async function drop(name){asking=false; if(jobs[name]){jobs[name].x.abort();return} try{await api('DELETE','files/'+name)}catch(e){note[name]=message(e)} refresh()}

/* ---- drawing */
function fileCard([name,must,text,ext]){
  const have=me.files[name], job=jobs[name], done=have&&have.size===have.total, input=el('input',{type:'file',accept:ext,hidden:true,onchange:e=>e.target.files[0]&&upload(name,e.target.files[0])});
  const c=el('div',{class:'file','data-file':name},el('div',{},el('h3',{},name,' ',el('span',{class:'dim small'},must?T('bắt buộc','required'):T('không bắt buộc','optional'))),el('p',{class:'dim'},T(...text)),
      !job&&done&&el('p',{},T('Đã tải lên: ','Uploaded: ')+bytes(have.size)),!job&&have&&!done&&el('p',{class:'err'},T(`Mới tải lên ${bytes(have.size)} trong ${bytes(have.total)}. Hãy chọn lại đúng tệp này để tiếp tục.`,`${bytes(have.size)} of ${bytes(have.total)} uploaded. Choose the same file again to continue.`)),note[name]&&el('p',{class:'err',role:'alert'},note[name])),
    el('div',{class:'do'},input,!job&&el('button',{type:'button',class:'plain',onclick:()=>input.click()},have?T('Thay tệp','Replace'):T('Chọn tệp','Choose file')),(have||job)&&el('button',{type:'button',class:'plain',onclick:()=>drop(name)},job?T('Dừng','Stop'):T('Xóa','Remove'))),
    job&&el('div',{class:'bar','data-bar':name},el('progress',{max:job.size,value:job.at,'aria-label':name}),el('p',{class:'small dim'},bytes(job.at)+' / '+bytes(job.size))));
  c.ondragover=e=>{e.preventDefault();c.classList.add('over')}; c.ondragleave=()=>c.classList.remove('over'); c.ondrop=e=>{e.preventDefault();c.classList.remove('over'); if(!jobs[name]&&e.dataTransfer.files[0])upload(name,e.dataTransfer.files[0])}; return c;
}
function paintFiles(){
  const f=$('#files'); if(me.expired)return fill(f,el('div',{class:'note'},el('p',{},T(`Liên kết đã hết hạn lúc ${when(me.deadline)}. Bạn vẫn xem được kết quả bên dưới.`,`The upload link expired on ${when(me.deadline)}. You can still see your results below.`))));
  if(!me.open)return fill(f,el('div',{class:'note'},el('p',{},T(`Bạn đã dùng hết ${me.allowed} lượt nộp bài.`,`You have used all ${me.allowed} submissions.`))));
  const busy=Object.keys(jobs).length, ready=FILES.every(([n,must])=>me.files[n]?me.files[n].size===me.files[n].total:!must)&&!busy&&!sending;
  fill(f,el('p',{},T('Tải các tệp lên rồi bấm nút Nộp bài. Bạn có thể thay tệp cho đến khi nộp. Nếu mất kết nối khi tải trọng số, việc tải sẽ tiếp tục từ chỗ đã dừng.','Upload the files, then press Submit. You can replace files until you submit. If the connection breaks while you upload weights, the upload continues where it stopped.')),
    ...FILES.map(fileCard),asking&&ready?sure():el('p',{},el('button',{type:'button',class:'main',id:'send',disabled:!ready,onclick:()=>ask(true)},sending?T('Đang nộp…','Submitting…'):T('Nộp bài','Submit'))),note.submit&&el('p',{class:'err',role:'alert'},note.submit),
    el('p',{class:'dim small'},T('Bài có tệp không hợp lệ được trả lại và không bị tính vào số lượt nộp.','A submission with an invalid file is returned and does not count.')));
}
const NAMES={checking:['Đang kiểm tra tệp','Checking the files'],queued:['Đang xếp hàng','In the queue'],running:['Đang chấm','Being graded'],scored:['Đã chấm','Graded'],rejected:['Không hợp lệ, không tính lượt','Not valid, not counted'],failed:['Lỗi hệ thống, chúng tôi đang xử lý','Problem on our side, we are looking into it']};
function paintSubs(){
  fill($('#subs'),...(me.submissions.length?me.submissions.map((s,i)=>el('div',{class:'sub'},el('h3',{},T(`Bài nộp ${i+1}`,`Submission ${i+1}`),el('span',{class:'tag '+s.status},T(...NAMES[s.status]))),
    s.status==='scored'&&el('p',{class:'big'},points(s.score),spread(s),' ',el('span',{class:'dim small'},T('trên 100 điểm','of 100 points'))),s.status==='scored'&&el('p',{},T(`Lập trình ${pct(s.code)} · Toán ${pct(s.math)} · Sử dụng công cụ ${pct(s.agent)}`,`Coding ${pct(s.code)} · Math ${pct(s.math)} · Tool use ${pct(s.agent)}`)),
    s.status==='scored'&&s.runs>1&&el('p',{class:'dim small'},T(`Điểm trung bình của ${s.runs} lượt chấm trên cùng 36 bài kiểm tra. Số sau dấu ± là độ lệch chuẩn giữa các lượt chấm.`,`Average of ${s.runs} runs on the same 36 cases. The number after ± is the standard deviation between the runs.`)),s.why&&el('p',{class:'err'},s.why),s.of>1&&el('p',{},T(`Lượt chấm ${s.run} trên ${s.of}. Bạn nhận điểm trung bình sau lượt cuối.`,`Run ${s.run} of ${s.of}. You get the average after the last one.`)),s.ahead>0&&el('p',{},T(`Còn ${s.ahead} bài phía trước. Mỗi lượt chấm mất tối đa một giờ.`,`${s.ahead} ${s.ahead===1?'submission is':'submissions are'} ahead of yours. Each run takes up to an hour.`)),
    el('p',{class:'dim small'},T('Nộp lúc ','Submitted ')+when(s.submitted)+' · '+model(s.base)+(s.weights==='custom'?T(', trọng số đã thay đổi',', changed weights'):T(', trọng số gốc',', published weights'))),
    s.harness_sha&&el('p',{class:'dim small'},'SHA-256 harness.json: ',el('code',{},s.harness_sha)),s.weights_sha&&el('p',{class:'dim small'},'SHA-256 model.safetensors: ',el('code',{},s.weights_sha)))):[el('p',{},T('Bạn chưa nộp bài nào.','You have not submitted anything yet.'))]));
}
function paint(){
  $('#gate').hidden=!!me; $('#content').hidden=$('#menu').hidden=$('#status').hidden=!me; if(!me){if(gate)fill($('#gate'),el('p',{},gate()));return}
  $('#hello').textContent=T('Chào ','Hello ')+me.name; paintStatus(); $('#contact').textContent=me.contact?T('Câu hỏi xin gửi về ','Questions? Write to ')+me.contact:''; paintFiles(); paintSubs(); Object.keys(jobs).forEach(progress);
}
function paintStatus(){
  const left=me.deadline-Date.now()/1000-skew;
  fill($('#status'),el('div',{},T('Hạn nộp bài','Deadline'),el('b',{},left>0?T('Còn ','')+span(left)+T('',' left'):T('Đã hết hạn','Expired')),el('span',{class:'dim small'},when(me.deadline))),el('div',{},T('Số lượt đã dùng','Submissions used'),el('b',{},T(`${me.used} trên ${me.allowed}`,`${me.used} of ${me.allowed}`)),el('span',{class:'dim small'},T('Chúng tôi lấy điểm cao nhất','Your best score counts'))),el('div',{},T('Mã hồ sơ','Application ID'),el('b',{},me.code),el('span',{class:'dim small'},me.role+' · '+me.nickname)));
}
async function refresh(quiet){
  const old=me&&JSON.stringify({...me,now:0});
  try{me=await api('GET','me'); skew=me.now-Date.now()/1000}
  catch(e){if(!me)gate=()=>message(e); if(e.status===401)me=null; else if(quiet)return}
  if(quiet&&me&&JSON.stringify({...me,now:0})===old)paintStatus(); else paint();                  // nothing changed: leave the buttons alone, somebody may be using them
}
async function show(k){
  try{docs=docs||await api('GET','statement')}catch(e){$('#kit-note').textContent=message(e);return}
  open=k; $$('[data-doc]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.doc===k)); const d=$('#doc'); d.innerHTML=docs[k]; d.lang='en-US'; d.hidden=false;          // our own text, made from Markdown by the server
}
$('#kit').onclick=async()=>{const n=$('#kit-note'); n.textContent=''; try{const r=await fetch(API+'/api/kit',{headers:{Authorization:'Bearer '+token}}); if(!r.ok)throw 0; const u=URL.createObjectURL(await r.blob()); el('a',{href:u,download:'FPT_Applicant_Kit_v2.zip'}).click(); setTimeout(()=>URL.revokeObjectURL(u),60000)}catch{n.textContent=T('Không tải được bộ công cụ. Vui lòng thử lại.','The kit could not be downloaded. Please try again.')}};
$$('[data-doc]').forEach(b=>b.onclick=()=>show(b.dataset.doc)); $$('[data-to]').forEach(a=>a.onclick=e=>{e.preventDefault();$('#'+a.dataset.to).scrollIntoView()});
addEventListener('beforeunload',e=>{if(Object.keys(jobs).length)e.preventDefault()}); addEventListener('hashchange',()=>location.reload()); document.addEventListener('lang',paint);
if(API==null){gate=()=>T('Máy chủ của thử thách chưa hoạt động.','The challenge server is not running yet.');paint()}
else if(!token){gate=()=>T('Vui lòng mở trang chủ và dán mã cá nhân trong email.','Please open the home page and paste the personal code from your email.');paint()}
else refresh().then(()=>me&&show('rules'));
setInterval(()=>{if(me&&!document.hidden&&!Object.keys(jobs).length&&!sending)refresh(true)},20000);
