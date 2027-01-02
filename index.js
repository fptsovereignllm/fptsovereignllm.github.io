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
  const s=$('[name=role]'); s.options[0].textContent=T('Chọn vị trí','Choose a role'); paintBoard(); paintFinals(); paintCases(); paintPrivate();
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

/* weekly finals whose results are public */
function paintFinals(){
  const F=board&&board.finals||[]; $('#finals').hidden=!F.length;
  fill($('#weeks'),...F.flatMap(f=>{const name=T(`Tuần ${f.week}`,`Week ${f.week}`)+`, ${day(f.date,1)}`, head=[['#'],[T('Biệt danh','Nickname')],[T('Điểm','Score'),1],[T('Lập trình','Coding'),1],[T('Toán','Math'),1],[T('Công cụ','Tool use'),1],[T('Điểm công khai','Public score'),1],[T('Mô hình nguồn','Base model')]];
    return [el('h3',{},name),f.rows.length?el('div',{class:'scroll',tabindex:0,role:'region','aria-label':name},el('table',{},el('thead',{},el('tr',{},...head.map(([t,n])=>el('th',{class:n&&'num',scope:'col'},t)))),el('tbody',{},...f.rows.map(r=>el('tr',{},el('td',{},String(r.rank)),el('td',{},r.nickname),el('td',{class:'num score'},points(r.score)),...['code','math','agent'].map(k=>el('td',{class:'num'},pct(r[k]))),el('td',{class:'num'},points(r.public)),el('td',{class:'model'},model(r.base)+(r.weights==='custom'?T(' (đã huấn luyện)',' (trained)'):''))))))):'',
      f.waiting?el('p',{class:'dim small'},T(`${f.waiting} bài nộp khác của tuần này đang được chấm, vì vậy thứ hạng còn có thể thay đổi.`,`${f.waiting} more ${f.waiting===1?'entry':'entries'} of this week ${f.waiting===1?'is':'are'} still being graded, so the ranks can change.`)):'']}));
}

/* how often each of the 36 public cases was solved */
let drawn='';
function paintCases(){
  const d=board&&board.cases&&board.cases.rates&&board.cases, s=$('#cases'), now=JSON.stringify([d,root.dataset.lang]); s.hidden=!d; if(!d||now===drawn)return; drawn=now;
  const whole=x=>x>0&&x<.5?'<1':String(Math.round(x)), name=i=>T(`Bài ${i+1}`,`Case ${i+1}`), open=$('#rates details')?.open, never=d.rates.filter(x=>!x).length;
  const bars=d.rates.map((x,i)=>{const b=el('i',{class:'col'}), e=el('div',{class:'bin',tabindex:0,role:'img','aria-label':`${name(i)}: ${points(x)}%`},el('b',{},whole(x)),b,el('span',{class:'no'+((i+1)%5&&i?' odd':'')},String(i+1)),el('div',{class:'tip'+(i<6?' left':i>29?' right':'')},el('strong',{},points(x)+'%'),el('span',{},name(i)))); e.style.setProperty('--h',x/100); return e});
  fill($('#rates'),el('figure',{class:'hist'},el('div',{class:'plot'},...[100,75,50,25,0].map(y=>{const g=el('div',{class:'grid','aria-hidden':'true'},el('span',{},y+'%')); g.style.setProperty('--y',y/100); return g}),el('div',{class:'bins'},...bars)),el('figcaption',{},T('Bài kiểm tra','Test case'))),
    el('p',{class:'dim small'},T(`Tính trên ${d.submissions} bài nộp, mỗi bài được chấm ba lượt.`,`Based on ${d.submissions} submissions with three runs each.`)+(never?T(` ${never} bài kiểm tra chưa được giải trong lượt nào.`,` ${never} ${never===1?'case has':'cases have'} never been solved.`):'')),
    el('details',{open:open},el('summary',{},T('Xem dạng bảng','Show as a table')),el('div',{class:'scroll'},el('table',{},el('thead',{},el('tr',{},el('th',{scope:'col'},T('Bài kiểm tra','Test case')),el('th',{class:'num',scope:'col'},T('Tỷ lệ giải được','Solved')))),el('tbody',{},...d.rates.map((x,i)=>el('tr',{},el('td',{},String(i+1)),el('td',{class:'num'},points(x)+'%'))))))));
}

/* how often each of the 200 private cases was solved: sorted, colored by track, without case numbers */
let drawnPrivate='';
function paintPrivate(){
  const d=board&&board.private, s=$('#private'), now=JSON.stringify([d,root.dataset.lang]); s.hidden=!d; if(!d||now===drawnPrivate)return; drawnPrivate=now;
  const R=d.rates, N=R.length, K=[['code',T('Lập trình','Coding')],['math',T('Toán','Math')],['agent',T('Công cụ','Tool use')]], of=k=>R.filter(r=>r[0]===k).map(r=>r[1]), mean=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):0, never=R.filter(r=>!r[1]).length, open=$('#spread details')?.open;
  const bands=[[T('Chưa được giải','Never solved'),x=>!x],[T('Dưới 25%','Under 25%'),x=>x>0&&x<25],[T('25% đến dưới 50%','25% to under 50%'),x=>x>=25&&x<50],[T('50% đến dưới 75%','50% to under 75%'),x=>x>=50&&x<75],[T('Từ 75%','75% or more'),x=>x>=75]];
  const cols=e=>{e.style.setProperty('--n',N); return e}, bars=R.map(([k,x],i)=>{const e=el('div',{class:'bin '+k},el('i',{class:'col'}),el('div',{class:'tip'+(i<N*.15?' left':i>N*.85?' right':'')},el('strong',{},points(x)+'%'),el('span',{},K.find(t=>t[0]===k)[1]))); e.style.setProperty('--h',x/100); return e});
  fill($('#spread'),el('figure',{class:'hist many',role:'group','aria-label':T(`${N} bài kiểm tra riêng, từ ${points(R[0][1])}% xuống ${points(R[N-1][1])}% số lượt giải đúng`,`${N} private cases, from ${points(R[0][1])}% down to ${points(R[N-1][1])}% of runs solved`)},
      el('div',{class:'tracks'},...K.map(([k,t])=>el('span',{class:k},T(`${t}, trung bình ${mean(of(k))}%`,`${t}, average ${mean(of(k))}%`)))),
      el('div',{class:'plot'},...[100,75,50,25,0].map(y=>{const g=el('div',{class:'grid','aria-hidden':'true'},el('span',{},y+'%')); g.style.setProperty('--y',y/100); return g}),cols(el('div',{class:'bins','aria-hidden':'true'},...bars))),
      el('div',{class:'lanes','aria-hidden':'true'},...K.map(([k,t])=>el('div',{class:k},el('span',{},t),cols(el('div',{},...R.flatMap((r,i)=>{if(r[0]!==k)return []; const e=el('i',{}); e.style.gridColumn=String(i+1); return [e]})))))),
      el('figcaption',{},T('Các bài kiểm tra, từ được giải nhiều nhất đến ít nhất','Cases, from most to least solved'))),
    el('p',{class:'dim small'},T(`Tính trên ${d.entries} bài nộp của tuần ${d.week}, mỗi bài được chấm ba lượt.`,`Based on the ${d.entries} entries of week ${d.week} with three runs each.`)+(never?T(` ${never} bài kiểm tra chưa được giải trong lượt nào.`,` ${never} ${never===1?'case was':'cases were'} never solved.`):'')),
    el('details',{open:open},el('summary',{},T('Xem dạng bảng','Show as a table')),el('div',{class:'scroll'},el('table',{},el('thead',{},el('tr',{},el('th',{scope:'col'},T('Tỷ lệ giải được','Solved')),...K.map(([k,t])=>el('th',{class:'num',scope:'col'},t)))),el('tbody',{},...bands.map(([t,f])=>el('tr',{},el('td',{},t),...K.map(([k])=>el('td',{class:'num'},String(of(k).filter(f).length))))))))));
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
async function refresh(){try{board=await call('GET','leaderboard');paintBoard();paintFinals();paintCases();paintPrivate()}catch{} setTimeout(refresh,60000)}
document.addEventListener('lang',paint); $('#form').addEventListener('submit',submit); $('#resend').addEventListener('submit',resend); $('#enter').addEventListener('submit',enter); load();
