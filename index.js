'use strict';
const TEST=new URLSearchParams(location.search).get('test')||'';      /* the private test link ends in ?test=CODE */
let info=null, board=null, state='wait', sentTo='', testLink='', fail=null;

function paint(){
  const n=$('#notice'), open=state==='open'&&!sentTo; $('#form').hidden=!open; $('#again').hidden=state!=='open'&&state!=='closed'; $('#done').hidden=!sentTo; n.hidden=state==='open'&&!TEST;
  fill(n,el('p',{},{open:T('Chế độ thử nghiệm: chỉ người có liên kết thử này mới đăng ký được.','Test mode: only people with this test link can apply.'),wait:T('Đang kết nối với máy chủ…','Connecting to the server…'),soon:T('Cổng đăng ký sẽ sớm được mở tại trang này.','Applications will open on this page soon.'),closed:T('Đã hết hạn đăng ký. Nếu đã có mã cá nhân, bạn vẫn dùng được đến hết thời hạn của mã.','Applications are closed. If you already have a personal code, it keeps working until its own deadline.'),down:T('Hiện không kết nối được với máy chủ đăng ký. Vui lòng tải lại trang sau ít phút.','The application server cannot be reached right now. Please reload this page in a few minutes.')}[state]||''));
  const c=$('#closes'); c.hidden=!(info&&info.closes&&state==='open'); if(!c.hidden)c.textContent=T('Hạn đăng ký: ','Apply by: ')+when(Date.parse(info.closes+'+07:00')/1000);
  $('#contact').textContent=info&&info.contact?T('Câu hỏi xin gửi về ','Questions? Write to ')+info.contact:'';
  if(sentTo){
    fill($('#done'),el('p',{},el('strong',{},T('Đã nhận đăng ký.','We have your application.'))),el('p',{},T(`Chúng tôi đang gửi mã cá nhân đến ${sentTo}. Nếu sau 10 phút chưa thấy email, hãy kiểm tra thư rác hoặc dùng mục "Gửi lại mã cá nhân".`,`We are sending your personal code to ${sentTo}. If nothing arrives within ten minutes, check your spam folder or use "Send my code again".`)),
      testLink&&el('p',{},T('Chế độ thử nghiệm: hệ thống có thể chưa gửi được email, nên bạn mở trang cá nhân ngay tại đây: ','Test mode: emails may not be set up yet, so you can open your page right here: '),el('a',{href:testLink},T('mở trang cá nhân','open your personal page'))));
  }
  const s=$('[name=role]'); s.options[0].textContent=T('Chọn vị trí','Choose a role'); paintBoard(); paintCases();
}

function paintBoard(){
  const b=$('#board'), rows=board?[...board.rows,...board.references.map(r=>({...r,ref:true}))].sort((x,y)=>y.score-x.score):[]; 
  if(!rows.length){fill(b,el('p',{},state==='wait'?T('Đang tải…','Loading…'):T('Chưa có bài nào được chấm. Kết quả sẽ xuất hiện tại đây.','No entry has been graded yet. Results will appear here.')));return}
  const several=board.rows.some(r=>r.runs>1), head=[['#'],[T('Biệt danh','Nickname')],[T('Điểm','Score'),1],[T('Lập trình','Coding'),1],[T('Toán','Math'),1],[T('Công cụ','Tool use'),1],[T('Số bài nộp','Attempts'),1],[T('Mô hình nguồn','Base model')],[T('Chấm ngày','Graded')]];
  fill(b,el('div',{class:'scroll',tabindex:0,role:'region','aria-label':T('Bảng xếp hạng','Leaderboard')},el('table',{},el('thead',{},el('tr',{},...head.map(([t,n])=>el('th',{class:n&&'num',scope:'col'},t)))),el('tbody',{},...rows.map(r=>el('tr',{class:r.ref&&'ref'},
    el('td',{},r.ref?'–':String(r.rank)),el('td',{},r.ref?T(r.name_vi||r.name,r.name):r.nickname),el('td',{class:'num score'},points(r.score),spread(r)),el('td',{class:'num'},pct(r.code)),el('td',{class:'num'},pct(r.math)),el('td',{class:'num'},pct(r.agent)),el('td',{class:'num'},String(r.submissions||'')),el('td',{},model(r.base)+(r.weights==='custom'?T(' (đã huấn luyện)',' (trained)'):'')),el('td',{},r.graded?day(r.graded):'')))))),
    several?el('p',{class:'dim small'},T('Điểm là trung bình của ba lượt chấm trên cùng 36 bài kiểm tra. Số sau dấu ± là độ lệch chuẩn giữa các lượt chấm.','The score is the average of three runs on the same 36 cases. The number after ± is the standard deviation between these runs.')):'',
    el('p',{class:'dim small'},T(`Số bài nộp là số bài đã được chấm của mỗi ứng viên${info&&info.submissions?`, tối đa ${info.submissions}`:''}.`,`Attempts is the number of graded entries of each applicant${info&&info.submissions?`, at most ${info.submissions}`:''}.`)),
    board.waiting?el('p',{class:'dim small'},T(`${board.waiting} bài nộp đang chờ hoặc đang được chấm.`,`${board.waiting} ${board.waiting===1?'submission is':'submissions are'} waiting or being graded.`)):'');
}

/* histogram of the 36 public cases by solve rate */
let drawn='';
function paintCases(){
  const d=board&&board.cases, s=$('#cases'), now=JSON.stringify([d,root.dataset.lang]); s.hidden=!d; if(!d||now===drawn)return; drawn=now;
  const tracks=[['code',T('Lập trình','Coding')],['math',T('Toán','Math')],['agent',T('Công cụ','Tool use')]], sum=i=>tracks.reduce((n,[k])=>n+d.bins[k][i],0), all=[...Array(10).keys()].map(sum), top=Math.max(...all), range=i=>`${10*i}–${10*i+10}%`, cases=n=>T(`${n} bài`,`${n} ${n===1?'case':'cases'}`);
  const bars=all.map((n,i)=>{const b=el('i',{class:'col'}); b.style.setProperty('--h',n/top);
    return el('div',{class:'bin',tabindex:0,role:'img','aria-label':`${range(i)}: ${cases(n)}. `+tracks.map(([k,t])=>`${t} ${d.bins[k][i]}`).join(', ')},el('b',{},n?String(n):''),b,el('div',{class:'tip'+(i<2?' left':i>7?' right':'')},el('strong',{},cases(n)),el('span',{},T('giải được trong ','solved in ')+range(i)+T(' số lượt',' of runs')),...tracks.map(([k,t])=>el('span',{},`${t}: ${d.bins[k][i]}`))))});
  fill($('#rates'),el('figure',{class:'hist'},el('div',{class:'bins'},...bars),el('div',{class:'ticks','aria-hidden':'true'},...[...Array(11).keys()].map(i=>el('span',{},String(10*i)))),el('figcaption',{},T('Tỷ lệ giải được (% số lượt chấm)','Solve rate (% of runs)'))),
    el('p',{class:'dim small'},T(`Tính trên ${d.runs} lượt chấm của bài tốt nhất của ${d.applicants} ứng viên.`,`Based on ${d.runs} runs: the best entry of each of ${d.applicants} applicants.`)+(d.never?T(` ${d.never} bài chưa được giải trong lượt nào.`,` ${d.never} ${d.never===1?'case was':'cases were'} not solved in any of them.`):'')),
    el('details',{},el('summary',{},T('Xem số liệu theo nhóm bài','Show the numbers by track')),el('div',{class:'scroll'},el('table',{},el('thead',{},el('tr',{},el('th',{scope:'col'},T('Tỷ lệ giải được','Solve rate')),...tracks.map(([,t])=>el('th',{class:'num',scope:'col'},t)),el('th',{class:'num',scope:'col'},T('Tất cả','All')))),el('tbody',{},...all.map((n,i)=>el('tr',{},el('td',{},range(i)),...tracks.map(([k])=>el('td',{class:'num'},String(d.bins[k][i]))),el('td',{class:'num score'},String(n)))))))));
}

function mark(form,field,text){
  $$('.err',form).forEach(e=>e.id!=='problem'&&e.remove()); $$('[aria-invalid]',form).forEach(e=>{e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby')}); const p=$('#problem'); if(form.id==='form')p.hidden=true; if(!text)return;
  const f=field&&form.elements[field]; if(!f){if(form.id==='form'){p.textContent=text;p.hidden=false}else $('#sent').textContent=text;return}
  f.setAttribute('aria-invalid','true'); f.setAttribute('aria-describedby','e-'+field); (f.type==='checkbox'?f.closest('div'):f.parentElement).append(el('span',{class:'err',id:'e-'+field},text)); f.focus();
}

async function submit(ev){
  ev.preventDefault(); const f=ev.target, b=$('button',f), d=Object.fromEntries(new FormData(f)); d.consent=f.elements.consent.checked; d.lang=root.dataset.lang; if(TEST)d.test=TEST; mark(f);
  for(const k of ['name','email','phone','role','profile','nickname'])if(!(d[k]||'').trim())return mark(f,k,T('Vui lòng điền thông tin này.','Please fill in this field.'));
  if(!d.consent)return mark(f,'consent',T('Chúng tôi cần bạn đồng ý để xử lý hồ sơ.','We need your consent to process the application.'));
  b.disabled=true; try{const r=await call('POST','apply',{body:d}); sentTo=d.email.trim(); testLink=r.test_link||''; paint(); $('#done').focus()}
  catch(e){mark(f,e.data&&e.data.field,message(e))} finally{b.disabled=false}
}
async function resend(ev){
  ev.preventDefault(); const f=ev.target, b=$('button',f); mark(f); $('#sent').textContent=''; b.disabled=true;
  try{await call('POST','resend',{body:{email:f.elements.email.value}}); $('#sent').textContent=T('Nếu email này đã đăng ký, mã sẽ đến trong vài phút.','If this address has applied, the code arrives in a few minutes.')}
  catch(e){mark(f,e.data&&e.data.field,message(e))} finally{b.disabled=false}
}

function enter(ev){
  ev.preventDefault(); const f=ev.target.elements.code, w=$('#wrong'), code=f.value.replace(/\s/g,'').split('#').pop(), ok=/^[A-Za-z0-9_-]{20,80}$/.test(code); w.hidden=ok; f.toggleAttribute('aria-invalid',!ok);
  if(ok)location.href='entry.html#'+code; else{w.textContent=T('Mã này chưa đầy đủ. Vui lòng sao chép toàn bộ mã trong email.','This code is not complete. Please copy the whole code from the email.');f.focus()}
}
async function load(){
  if(API==null||window.PORTAL.testing&&!TEST){state='soon';return paint()}
  try{info=await call('GET','info')}catch{state='down';return paint()}
  state=info.closed?'closed':'open'; const s=$('[name=role]'); s.append(...info.roles.map(r=>el('option',{value:r},r))); $$('[data-months]').forEach(e=>e.textContent=info.retention_months);
  $('#leaderboard').hidden=!info.leaderboard; paint(); if(info.leaderboard)refresh();
}
async function refresh(){try{board=await call('GET','leaderboard');paintBoard();paintCases()}catch{} setTimeout(refresh,60000)}
document.addEventListener('lang',paint); $('#form').addEventListener('submit',submit); $('#resend').addEventListener('submit',resend); $('#enter').addEventListener('submit',enter); load();
