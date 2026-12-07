/* Day Clock tracker logic: ported from the Claude-hosted version; storage now goes through the app API. */
/* eslint-disable */
export function initDayClock(){

const PAL=['#2f5bea','#e4572e','#1f9d55','#c2185b','#7b4fd6','#0e8a8a','#b7791f','#5d6b7a','#d6336c','#3b7d23','#0b7fc4','#8a5a44'];
const DEF=[['work','Work',0],['break','Break',6],['dog','Dog walk',2],['meal','Eating',1],['learn','Learning',4],['exercise','Exercise',5],['commute','Commute',7],['sleep','Sleep',8]].map(([id,n,i])=>({id,n,c:PAL[i]}));
const H=3600e3,DAY=24*H;
let S={acts:DEF.slice(),running:null,days:{}},view=dkey(Date.now()),editing=false,B=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dkey(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dstart(k){const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d).getTime()}
function shift(k,n){const[y,m,d]=k.split('-').map(Number);return dkey(new Date(y,m-1,d+n).getTime())}
const hm=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false});
function dur(ms){const m=Math.round(ms/60000);if(m<1)return '<1m';const h=Math.floor(m/60);return h?h+'h '+(m%60)+'m':m+'m'}
function clock(ms){const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const act=id=>S.acts.find(a=>a.id===id)||{id,n:'Removed activity',c:'#888'};
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2600)}

/* ---------- storage: the server (MySQL) ---------- */
let q=Promise.resolve(),pending=0;
const enqueue=f=>{pending++;q=q.then(f).catch(e=>{console.error(e);if(e?.status===401){location.href='/login';return}toast('Could not save — check your connection');$('sync').textContent='Last save failed'}).finally(()=>{pending--;if(!pending&&$('sync').textContent!=='Last save failed')$('sync').textContent='Saved'})};
async function api(path,opts){const r=await fetch(path,{headers:{'Content-Type':'application/json'},cache:'no-store',...opts});if(!r.ok){const err=new Error('HTTP '+r.status);err.status=r.status;throw err}return r.json()}
const apiBackend={
  saveProfile:()=>{$('sync').textContent='Saving…';return api('/api/profile',{method:'PUT',body:JSON.stringify({acts:S.acts,running:S.running})})},
  saveDay:d=>{$('sync').textContent='Saving…';return api('/api/days/'+d,{method:'PUT',body:JSON.stringify({entries:S.days[d]?.entries||[]})})}
};
B=apiBackend;
async function load(){const d=await api('/api/state');S={acts:d.acts,running:d.running,days:d.days};render();$('sync').textContent='Saved'}
const saveProfile=()=>enqueue(()=>B.saveProfile());
const saveDay=d=>enqueue(()=>B.saveDay(d));

/* ---------- actions ---------- */
function addEntry(en){const d=dkey(en.s);const day=S.days[d]||(S.days[d]={date:d,entries:[]});day.entries.push(en);day.entries.sort((a,b)=>a.s-b.s);saveDay(d)}
function closeRunning(t){const r=S.running;if(r&&t-r.s>=1000)addEntry({id:rid(),a:r.a,s:r.s,e:t});S.running=null}
function punch(aid){const t=Date.now();if(S.running?.a===aid)return;const prev=S.running&&act(S.running.a).n;closeRunning(t);S.running={a:aid,s:t};saveProfile();view=dkey(t);render();if(prev)toast(prev+' clocked out · '+act(aid).n+' started')}
function clockOut(){if(!S.running)return;const n=act(S.running.a).n;closeRunning(Date.now());saveProfile();render();toast(n+' clocked out')}
function setRunStart(v){if(!S.running||!v)return;const[h,m]=v.split(':').map(Number);const d=new Date(S.running.s);d.setHours(h,m,0,0);let t=d.getTime();if(t>Date.now())t-=DAY;S.running={...S.running,s:t};saveProfile();render()}

/* ---------- day maths ---------- */
function dayEntries(k){const a=dstart(k),b=dstart(shift(k,1)),out=[];
  [shift(k,-1),k].forEach(d=>(S.days[d]?.entries||[]).forEach(e=>{if(e.e>a&&e.s<b)out.push({...e,d,cs:Math.max(e.s,a),ce:Math.min(e.e,b)})}));
  const r=S.running,now=Date.now();if(r&&now>a&&r.s<b)out.push({id:'run',a:r.a,s:r.s,e:now,cs:Math.max(r.s,a),ce:Math.min(now,b),run:true});
  return out.sort((x,y)=>x.cs-y.cs)}
function totalsOf(list){const t={};list.forEach(e=>t[e.a]=(t[e.a]||0)+e.ce-e.cs);return t}
const sumv=o=>Object.values(o).reduce((x,y)=>x+y,0);
function week(k){const days=[];for(let i=6;i>=0;i--){const d=shift(k,-i),list=dayEntries(d),tot=totalsOf(list);days.push({d,list,tot,sum:sumv(tot)})}
  const n=days.filter(x=>x.sum>0).length,agg={};
  days.forEach(x=>Object.entries(x.tot).forEach(([a,ms])=>{const g=agg[a]||(agg[a]={ms:0,days:0});g.ms+=ms;g.days++}));
  const rows=Object.entries(agg).map(([a,g])=>({a,total:g.ms,avg:g.ms/(n||1),days:g.days})).sort((x,y)=>y.total-x.total);
  return{days,n,rows,avgTracked:sumv(Object.fromEntries(days.map(x=>[x.d,x.sum])))/(n||1)}}
const segs=(list,a)=>list.map(e=>`<div class="seg ${e.run?'run':''}" title="${esc(act(e.a).n)} ${hm(e.cs)}–${hm(e.ce)}" style="--c:${esc(act(e.a).c)};left:${(e.cs-a)/DAY*100}%;width:${Math.max(.15,(e.ce-e.cs)/DAY*100)}%"></div>`).join('');
const shortLbl=k=>{const d=new Date(dstart(k));return d.toLocaleDateString([], {weekday:'short'})+' '+d.getDate()};

/* ---------- render ---------- */
function renderNow(){const el=$('now'),r=S.running;
  if(!r){el.className='now';el.innerHTML=`<div class="lbl"><span class="dot" style="background:var(--mute)"></span>Clocked out</div><div class="act">Nothing running</div><div class="big">0:00:00</div><div class="since">Tap an activity to punch in. Tapping another one later closes this one for you.</div>`;return}
  const a=act(r.a);el.className='now live';
  el.innerHTML=`<i class="stripe" style="background:${esc(a.c)}"></i><div class="lbl"><span class="dot"></span>Now doing</div><div class="act">${esc(a.n)}</div><div class="big" id="tick">${clock(Date.now()-r.s)}</div>
  <div class="nowrow"><label class="since">Started at <input type="time" id="runStart" value="${hm(r.s)}"></label><button class="btn out" id="outBtn">Clock out</button></div>`;
  $('outBtn').onclick=clockOut;$('runStart').onchange=e=>setRunStart(e.target.value)}
function renderPad(){const today=dayEntries(dkey(Date.now())),tot={};today.forEach(e=>tot[e.a]=(tot[e.a]||0)+e.ce-e.cs);
  const vis=S.acts.filter(a=>!a.arch);
  $('pad').innerHTML=vis.map(a=>`<button class="tile ${S.running?.a===a.id?'on':''}" style="--c:${esc(a.c)}" data-a="${esc(a.id)}"><span>${esc(a.n)}</span><small>${S.running?.a===a.id?'Running':tot[a.id]?dur(tot[a.id])+' today':'Start'}</small>${editing?`<span class="x" data-e="${esc(a.id)}" role="button" aria-label="Edit">✎</span>`:''}</button>`).join('')+`<button class="tile add" id="addAct">+ New activity</button>`;
  $('pad').querySelectorAll('[data-a]').forEach(b=>b.onclick=ev=>{const e=ev.target.closest('[data-e]');if(e)return editAct(e.dataset.e);punch(b.dataset.a)});
  $('addAct').onclick=()=>editAct(null);$('manage').textContent=editing?'Done':'Edit activities'}
function renderDay(){const k=view,isToday=k===dkey(Date.now()),a=dstart(k),list=dayEntries(k);
  $('dayTitle').textContent=new Date(a).toLocaleDateString([], {weekday:'long',day:'numeric',month:'short'});
  $('next').disabled=isToday;$('tod').hidden=isToday;$('mDay').textContent=isToday?'Today':'Day';
  $('strip').innerHTML=segs(list,a)+(isToday?`<div class="nowline" style="left:${(Date.now()-a)/DAY*100}%"></div>`:'');
  const step=innerWidth<600?6:3;$('ticks').innerHTML=Array.from({length:24/step},(_,i)=>`<span style="left:${i*step/24*100}%">${String(i*step).padStart(2,'0')}:00</span>`).join('');
  const tot={};list.forEach(e=>tot[e.a]=(tot[e.a]||0)+e.ce-e.cs);const tracked=Object.values(tot).reduce((x,y)=>x+y,0);
  const span=isToday?Date.now()-a:DAY;
  $('sum').innerHTML=`<span>Tracked <b>${dur(tracked)}</b></span><span>Untracked <b>${dur(Math.max(0,span-tracked))}</b></span><span><b>${list.length}</b> ${list.length===1?'entry':'entries'}</span>`;
  const rows=Object.entries(tot).sort((x,y)=>y[1]-x[1]),max=rows[0]?.[1]||1;
  $('bars').innerHTML=rows.length?rows.map(([id,ms])=>`<div class="bar" style="--c:${esc(act(id).c)}"><span>${esc(act(id).n)}</span><i style="width:${ms/max*100}%"></i><span>${dur(ms)} · ${Math.round(ms/tracked*100)}%</span></div>`).join(''):`<div class="empty">Nothing tracked ${isToday?'yet today':'on this day'}.</div>`;
  $('log').innerHTML=list.length?list.slice().reverse().map(e=>`<li style="--c:${esc(act(e.a).c)}"><span class="sw"></span><span>${esc(act(e.a).n)}${e.run?' <small style="color:var(--live)">· running</small>':''}</span><span class="t">${hm(e.s)}–${e.run?'now':hm(e.e)} · ${dur(e.e-e.s)}</span>${e.run?'<span></span>':`<button class="ed" data-d="${esc(e.d)}" data-id="${esc(e.id)}">Edit</button>`}</li>`).join(''):`<li class="empty" style="display:block">Punch in above and your entries appear here.</li>`;
  $('log').querySelectorAll('.ed').forEach(b=>b.onclick=()=>editEntry(b.dataset.d,b.dataset.id));renderWeek()}
function renderWeek(){const k=view,w=week(k),isToday=k===dkey(Date.now()),cur=w.days[6].tot;
  $('wkTitle').textContent=isToday?'Last 7 days':'7 days to '+shortLbl(k);
  $('week').innerHTML=w.days.map(x=>`<div class="wk ${x.d===k?'cur':''}" data-d="${x.d}" role="button" tabindex="0" title="Open this day"><span>${esc(shortLbl(x.d))}</span><div class="strip">${segs(x.list,dstart(x.d))}</div><span>${x.sum?dur(x.sum):'–'}</span></div>`).join('');
  $('week').querySelectorAll('.wk').forEach(r=>{r.onclick=()=>{view=r.dataset.d;setMode('day');renderDay()};r.onkeydown=e=>{if(e.key==='Enter')r.click()}});
  $('avgSum').innerHTML=w.n?`<span><b>${dur(w.avgTracked)}</b> tracked per day</span><span>averaged over <b>${w.n}</b> of 7 days with entries</span>`:'';
  const mx=Math.max(1,...w.rows.map(r=>Math.max(r.avg,cur[r.a]||0)));
  $('avg').innerHTML=w.rows.length?`<div class="key"><span><i></i>Average per day</span><span><b></b>${isToday?'Today':esc(shortLbl(k))}</span></div>`+w.rows.map(r=>`<div class="bar" style="--c:${esc(act(r.a).c)}"><span>${esc(act(r.a).n)}</span><div class="track"><i style="width:${r.avg/mx*100}%"></i>${cur[r.a]?`<b class="mk" style="left:${Math.min(99.5,cur[r.a]/mx*100)}%"></b>`:''}</div><span>${dur(r.avg)}<small> /day</small></span></div>`).join(''):`<div class="empty">No entries in these 7 days yet.</div>`}
function render(){$('today').textContent=new Date().toLocaleDateString([], {weekday:'long',day:'numeric',month:'long',year:'numeric'});renderNow();renderPad();renderDay()}

/* ---------- dialogs ---------- */
function dialog(html,wire){$('ovl').innerHTML=`<div class="ov"><form class="dlg">${html}</form></div>`;const f=$('ovl').querySelector('form');$('ovl').querySelector('.ov').onclick=e=>{if(e.target.classList.contains('ov'))closeDlg()};f.querySelector('[data-x]').onclick=closeDlg;wire(f);f.querySelector('input,select')?.focus()}
function closeDlg(){$('ovl').innerHTML=''}
function editAct(id){const a=id?act(id):{n:'',c:PAL[S.acts.length%PAL.length]};let c=a.c;
  dialog(`<h2 style="margin:0">${id?'Edit activity':'New activity'}</h2><label>Name<input id="an" maxlength="40" required value="${esc(a.n)}" placeholder="e.g. Reading, Calls, Gym"></label><div class="sws">${PAL.map(p=>`<button type="button" style="--c:${p}" data-c="${p}" class="${p===c?'sel':''}" aria-label="Colour ${p}"></button>`).join('')}</div>
  <div class="row">${id?'<button type="button" class="btn grow" id="arch">Remove</button>':''}<button type="button" class="btn" data-x>Cancel</button><button class="btn out" style="background:var(--ink);color:var(--bg)">Save</button></div>`,f=>{
    f.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{c=b.dataset.c;f.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('sel',x===b))});
    if(id)f.querySelector('#arch').onclick=()=>{if(S.running?.a===id)closeRunning(Date.now());S.acts=S.acts.map(x=>x.id===id?{...x,arch:true}:x);saveProfile();closeDlg();render();toast('Removed · past entries keep its name')};
    f.onsubmit=e=>{e.preventDefault();const n=f.querySelector('#an').value.trim();if(!n)return;if(id)S.acts=S.acts.map(x=>x.id===id?{...x,n,c}:x);else S.acts=[...S.acts,{id:rid(),n,c}];saveProfile();closeDlg();render()}})}
function editEntry(d,id){const en=S.days[d]?.entries.find(e=>e.id===id);if(!en)return;
  dialog(`<h2 style="margin:0">Edit entry</h2><label>Activity<select id="ea">${S.acts.filter(a=>!a.arch||a.id===en.a).map(a=>`<option value="${esc(a.id)}" ${a.id===en.a?'selected':''}>${esc(a.n)}</option>`).join('')}</select></label>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Start<input type="time" id="es" value="${hm(en.s)}"></label><label>End<input type="time" id="ee" value="${hm(en.e)}"></label></div>
  <div class="row"><button type="button" class="btn grow" id="del" style="color:var(--live)">Delete</button><button type="button" class="btn" data-x>Cancel</button><button class="btn out" style="background:var(--ink);color:var(--bg)">Save</button></div>`,f=>{
    f.querySelector('#del').onclick=()=>{S.days[d].entries=S.days[d].entries.filter(e=>e.id!==id);saveDay(d);closeDlg();render();toast('Entry deleted')};
    f.onsubmit=e=>{e.preventDefault();const at=(base,v)=>{const[h,m]=v.split(':').map(Number);const x=new Date(base);x.setHours(h,m,0,0);return x.getTime()};
      const s=at(en.s,f.querySelector('#es').value);let t=at(en.s,f.querySelector('#ee').value);if(t<=s)t+=DAY;
      const nd=dkey(s),upd={...en,a:f.querySelector('#ea').value,s,e:t};S.days[d].entries=S.days[d].entries.filter(x=>x.id!==id);
      if(nd===d){S.days[d].entries.push(upd);S.days[d].entries.sort((a,b)=>a.s-b.s);saveDay(d)}else{saveDay(d);addEntry(upd)}closeDlg();render()}})}

/* ---------- export ---------- */
function saveFile(name,data,type){const blob=data instanceof Blob?data:new Blob([data],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
async function exportCsv(){let all;try{all=(await api('/api/state?all=1')).entries}catch(e){return toast('Could not load your full history')}
  const rows=[['date','activity','start','end','minutes']];
  all.forEach(e=>rows.push([e.d,act(e.a).n,new Date(e.s).toLocaleString(),new Date(e.e).toLocaleString(),Math.round((e.e-e.s)/60000)]));
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
  saveFile('day-clock-'+dkey(Date.now())+'.csv','\ufeff'+csv,'text/csv;charset=utf-8')}

/* ---------- PDF report for one day ---------- */
const longD=k=>new Date(dstart(k)).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const shortD=k=>new Date(dstart(k)).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
function buildPdf(k,jsPDF){
  const doc=new jsPDF({unit:'mm',format:'a4'}),PW=210,PH=297,M=16,CW=PW-2*M;let y=M;
  const INK=[18,20,23],MUTE=[100,106,115],LINE=[225,228,232];
  const rgb=h=>/^#[0-9a-f]{6}$/i.test(h)?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):[136,136,136];
  const f=(sz,st,c)=>{doc.setFont('helvetica',st||'normal');doc.setFontSize(sz);doc.setTextColor(...(c||INK))};
  const T=(s,x,yy,o)=>doc.text(String(s),x,yy,o);
  const clip=(s,w)=>{s=String(s);while(s.length>1&&doc.getTextWidth(s)>w)s=s.slice(0,-1);return s};
  const need=h=>{if(y+h>PH-M-6){doc.addPage();y=M}};
  const head=s=>{need(22);y+=5;f(13,'bold');T(s,M,y);y+=6};
  const strip=(list,a,x,yy,w,h,ticks)=>{doc.setFillColor(243,244,246);doc.rect(x,yy,w,h,'F');doc.setDrawColor(...LINE);doc.setLineWidth(.15);
    for(let i=1;i<24;i++){const xx=x+w*i/24;doc.line(xx,yy,xx,yy+h)}
    list.forEach(e=>{doc.setFillColor(...rgb(act(e.a).c));doc.rect(x+w*(e.cs-a)/DAY,yy,Math.max(.3,w*(e.ce-e.cs)/DAY),h,'F')});
    if(ticks){f(7.5,'normal',MUTE);for(let i=0;i<=24;i+=3)T(String(i).padStart(2,'0')+':00',x+w*i/24,yy+h+4,{align:i===0?'left':i===24?'right':'center'})}};
  const list=dayEntries(k),tot=totalsOf(list),tracked=sumv(tot),isToday=k===dkey(Date.now()),span=isToday?Date.now()-dstart(k):DAY,w=week(k);
  doc.setFillColor(...INK);doc.rect(0,0,PW,30,'F');
  f(20,'bold',[255,255,255]);T('Day Clock',M,14);f(10,'normal',[200,204,210]);T('Daily time report',M,21);
  f(13,'bold',[255,255,255]);T(longD(k),PW-M,14,{align:'right'});
  f(8.5,'normal',[200,204,210]);T('Generated '+new Date().toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})+(isToday?'  (day in progress)':''),PW-M,21,{align:'right'});
  y=42;
  const top=Object.entries(tot).sort((p,q)=>q[1]-p[1])[0];
  const kpi=[['Tracked',dur(tracked)],['Untracked',dur(Math.max(0,span-tracked))],['Entries',String(list.length)],['Top activity',top?act(top[0]).n:'-'],['7-day avg tracked',w.n?dur(w.avgTracked):'-']];
  const kw=CW/kpi.length;kpi.forEach(([l,v],i)=>{const x=M+i*kw;f(8,'normal',MUTE);T(l,x,y);f(13,'bold');T(clip(v,kw-3),x,y+6.5)});y+=12;
  head('The day on a 24-hour strip');strip(list,dstart(k),M,y,CW,12,true);y+=19;
  head('Where the time went');
  const rows=Object.entries(tot).sort((p,q)=>q[1]-p[1]),mx=rows[0]?.[1]||1;
  if(!rows.length){f(10,'normal',MUTE);T('Nothing tracked on this day.',M,y+3);y+=8}
  rows.forEach(([id,ms])=>{need(8);f(10);T(clip(act(id).n,40),M,y+3.8);doc.setFillColor(...rgb(act(id).c));doc.rect(M+44,y,Math.max(.5,(CW-44-36)*ms/mx),5,'F');
    f(10,'bold');T(dur(ms),PW-M-13,y+3.8,{align:'right'});f(9,'normal',MUTE);T(Math.round(ms/tracked*100)+'%',PW-M,y+3.8,{align:'right'});y+=7.5});
  head('Week view: '+shortD(w.days[0].d)+' to '+shortD(k));
  w.days.forEach(x=>{need(8);f(9,x.d===k?'bold':'normal',x.d===k?INK:MUTE);T(shortD(x.d),M,y+4);strip(x.list,dstart(x.d),M+26,y,CW-26-20,5.5,false);f(9,'bold');T(x.sum?dur(x.sum):'-',PW-M,y+4,{align:'right'});y+=8});
  head('Daily average by activity, last 7 days');
  f(8.5,'normal',MUTE);T(w.n?('Averaged over the '+w.n+' day'+(w.n>1?'s':'')+' with entries out of the last 7. Average tracked per day: '+dur(w.avgTracked)+'.'):'No entries in the last 7 days.',M,y);y+=7;
  if(w.rows.length){const c=[M,M+72,M+104,M+136,PW-M];
    f(8.5,'bold',MUTE);T('Activity',c[0],y);T('Avg / day',c[1],y);T('This day',c[2],y);T('7-day total',c[3],y);T('Days',c[4],y,{align:'right'});y+=2;doc.setDrawColor(...LINE);doc.line(M,y,PW-M,y);y+=5;
    w.rows.forEach(r=>{need(7);doc.setFillColor(...rgb(act(r.a).c));doc.rect(M,y-2.8,3,3,'F');f(10);T(clip(act(r.a).n,62),M+5,y);T(dur(r.avg),c[1],y);T(tot[r.a]?dur(tot[r.a]):'-',c[2],y);T(dur(r.total),c[3],y);T(String(r.days),c[4],y,{align:'right'});y+=6.5})}
  head('Time card');
  if(!list.length){f(10,'normal',MUTE);T('No entries.',M,y+3);y+=8}else{
    const c=[M,M+22,M+44,PW-M];const hdr=()=>{f(8.5,'bold',MUTE);T('Start',c[0],y);T('End',c[1],y);T('Activity',c[2],y);T('Duration',c[3],y,{align:'right'});y+=2;doc.setDrawColor(...LINE);doc.line(M,y,PW-M,y);y+=5};
    hdr();list.forEach(e=>{if(y+6.5>PH-M-6){doc.addPage();y=M;hdr()}f(10);T(hm(e.s),c[0],y);T(e.run?'now':hm(e.e),c[1],y);doc.setFillColor(...rgb(act(e.a).c));doc.rect(c[2],y-2.8,3,3,'F');
      T(clip(act(e.a).n+(e.run?' (running)':''),95),c[2]+5,y);f(10,'bold');T(dur(e.e-e.s),c[3],y,{align:'right'});doc.setDrawColor(240,241,243);doc.line(M,y+2.3,PW-M,y+2.3);y+=6.5})}
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);f(8,'normal',MUTE);T('Day Clock  |  '+longD(k),M,PH-8);T('Page '+i+' of '+n,PW-M,PH-8,{align:'right'})}
  return doc}
async function exportPdf(){const k=view;let blob;try{const {jsPDF}=await import('jspdf');blob=buildPdf(k,jsPDF).output('blob')}catch(e){console.error(e);return toast('Could not build the PDF')}
  saveFile('day-clock-'+k+'.pdf',blob)}

/* ---------- wire ---------- */
$('pdf').onclick=exportPdf;
$('manage').onclick=()=>{editing=!editing;renderPad()};
function setMode(m){$('pDay').hidden=m!=='day';$('pWeek').hidden=m!=='week';$('mDay').setAttribute('aria-selected',m==='day');$('mWeek').setAttribute('aria-selected',m==='week');try{localStorage.setItem('dayclock-mode',m)}catch(e){}}
$('mDay').onclick=()=>setMode('day');$('mWeek').onclick=()=>setMode('week');
try{if(localStorage.getItem('dayclock-mode')==='week')setMode('week')}catch(e){}
$('prev').onclick=()=>{view=shift(view,-1);renderDay()};
$('next').onclick=()=>{view=shift(view,1);renderDay()};
$('tod').onclick=()=>{view=dkey(Date.now());renderDay()};
$('exp').onclick=exportCsv;
let lastMin=-1;
const timer=setInterval(()=>{const r=S.running;if(r&&$('tick'))$('tick').textContent=clock(Date.now()-r.s);const m=Math.floor(Date.now()/60000);if(m!==lastMin){lastMin=m;if(lastMin>0){renderDay();renderPad()}}},1000);
const onResize=()=>renderDay();addEventListener('resize',onResize);
// Refresh from the server when you come back to the tab, so another device's punches show up.
const onVis=()=>{if(document.visibilityState==='visible'&&!pending&&!$('ovl').innerHTML)load().catch(()=>{})};document.addEventListener('visibilitychange',onVis);
$('pdf').hidden=false;$('exp').hidden=false;$('sync').textContent='Loading…';
$('where').textContent='Your log is private to your account and syncs across your devices.';
render();load().catch(e=>{if(e?.status===401)location.href='/login';else $('sync').textContent='Could not load — reload to retry'});
return()=>{clearInterval(timer);removeEventListener('resize',onResize);document.removeEventListener('visibilitychange',onVis)};
}
