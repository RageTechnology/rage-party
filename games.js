// Team games. The master screen owns every game: phones only send requests (through room presence),
// the master checks them against the rules and writes the result to db, which phones read.
{
const $=i=>document.getElementById(i),{G,other,TEAM}=ENG,KEY='rage-games-1',ME='rage-player-1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>(b%36).toString(36)).join('');
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const mine=rid(),blank=()=>({round:1,score:{R:0,G:0},ep:'',deb:{topic:'',yes:'R',used:[]},host:'',at:0});
const blankI=()=>({open:false,tab:'talent',mins:3,players:[],gone:[],cur:null,board:false,final:null,where:''});
let R={};
const blankF=()=>({phase:'off'});let F=blankF(),H={};
const blankW=()=>({phase:'off'});let W=blankW();
let S=blank(),T={},I=blankI(),V={},db=null,room=null,host=false,peers=[],focus=null,sel=null,ready=false,seen={},netMsg='Connecting phones…';
const view=()=>document.body.dataset.v;

/* ---------- sync ---------- */
const queue={},busy={};
async function flush(id){if(busy[id]||!(id in queue)||!db)return;busy[id]=true;const j=queue[id];delete queue[id];
  try{const d=db.doc('live/'+id);await(j===null?d.delete():d.set({j,at:Date.now()}));if(netMsg.startsWith('Phones can’t'))net()}
  catch(e){if(!(id in queue))queue[id]=j;netMsg='Phones can’t see updates right now. Retrying…';show();setTimeout(()=>{busy[id]=false;flush(id)},2500);return}
  busy[id]=false;flush(id)}
function push(id,obj){keep(KEY,{S,T,I,V,R,F,H,W});if(db){queue[id]=obj?JSON.stringify(obj):null;flush(id)}}
const sane=t=>!!G[t?.type]&&(t.type!=='ludo'||t.st.R.length===8); // older ludo matches had four pieces a side
const pushF=()=>push('flash',F);
// phones get the hands and the size of the market, never the order of the cards in it
const pushW=()=>push('whot',W.deck?{...W,deck:undefined,market:W.deck.length,pile:W.pile.slice(-1)}:W);
const pushI=()=>{I.at=Date.now();push('solo',I)};
const whereNow=v=>{I.where=v;I.open=v==='solo'||v!=='games'&&(!!I.cur?.id||I.tab==='flash'&&F.phase!=='off'||I.tab==='whot'&&W.phase!=='off')};
const pushS=()=>{S.at=Date.now();push('state',S)},pushT=t=>push('t-'+t.id,t);
const stage=()=>view()==='games'||view()==='solo';
function claim(){if(host||!stage())return;host=true;S.host=mine;S.ep||=rid();if(W.phase==='play'&&!W.deck)W.deck=WHOT.rebuild(W);if(I.cur?.phase==='run')I.cur.phase='pause';whereNow(view());pushS();Object.values(T).forEach(pushT);pushI();pushW();if(['read','ask','wait'].includes(F.phase))askQ(F.i);else pushF();readPeers();show()}
function absorb(docs){const t={};let s=null,i=null,f=null,w=null;for(const d of docs){let v;try{v=JSON.parse(d.data().j)}catch{continue}if(!v)continue;if(d.id==='state')s=v;else if(d.id==='solo')i=v;else if(d.id==='flash')f=v;else if(d.id==='whot')w=v;else if(d.id.startsWith('t-')&&sane(v))t[v.id]=v}
  if(host){if(s&&s.host!==mine&&s.at>S.at){host=false}else return}
  if(s)S={...blank(),...s};T=t;if(w){W=w;gotW()}syncEp();if(f){F=f;gotF()}if(i){I={...blankI(),...i};if(I.cur?.phase==='run'&&I.at!==lastAt){lastAt=I.at;endAt=Date.now()+I.cur.left}}show()}
function net(){netMsg=room&&db?'Phones can join':'Phones can’t connect here. Play on this screen.'}

async function connect(){
  const old=load(KEY);if(old?.S){S={...blank(),...old.S,host:''};T=Object.fromEntries(Object.entries(old.T||{}).filter(x=>sane(x[1])));W=old.W||blankW();I={...blankI(),...old.I};V=old.V||{};R=old.R||{};F=old.F||blankF();H=old.H||{};I.players.forEach(p=>{if(p.res){R[p.id]=p.res;p.done=true;delete p.res}})}
  show();
  const use=n=>{try{return window.claude?.use?Promise.resolve(window.claude.use(n)).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}};
  use('user').then(async u=>{let own=true;try{own=u?await u.isOwner():true}catch{}if(own===false&&view()!=='join')PARTY.show('join')});
  use('room').then(r=>{room=r;net();if(r){r.onPeers(c=>{raw=c.peers;peers=raw.filter(current);host?readPeers():0;show()},()=>{room=null;net();show()});hello()}show()});
  const go=()=>{if(!ready){ready=true;claim();show()}},timer=setTimeout(go,window.HOSTED&&view()!=='join'?700:10000);
  use('db').then(async d=>{db=d;net();
    if(d){try{const q=await d.collection('live').get();
        if(host){Object.keys(T).forEach(i=>pushT(T[i]));q.docs.forEach(x=>{if(x.id!=='state'&&x.id!=='solo'&&x.id!=='flash'&&x.id!=='whot'&&!T[x.id.slice(2)])push(x.id,null)});pushS();pushI();pushF();pushW()}
        else{let s=null;q.docs.forEach(x=>{if(x.id==='state')try{s=JSON.parse(x.data().j)}catch{}});if(view()==='join'||s&&s.at>=S.at)absorb(q.docs)}
      }catch{}
      d.collection('live').onSnapshot(q=>absorb(q.docs),()=>{db=null;net();show()})}
    clearTimeout(timer);go();show()});
}

/* ---------- reset everything ---------- */
// Every full reset gets a new stamp. A phone that joined under an older stamp is ignored and sent back to the join form.
let raw=[];const current=p=>!S.ep||p.presence?.ep===S.ep;
function syncEp(){if(view()!=='join'||!S.ep||!me.team||me.ep===S.ep)return;if(!me.ep){me.ep=S.ep;keep(ME,me);sess(me);hello();return}
  me={pid:me.pid,name:'',team:'',ep:''};keep(ME,me);sess(me);closed.clear();sel=sent=myRate=null;$('jn').value='';room?.presence({pid:null,name:null,team:null,a:null,ep:null}).catch(()=>{});$('jm').textContent='The host has started afresh. Join again to play.'}
function wipe(){clearTimeout(autoLead);clearTimeout(fT);clearTimeout(allIn.t);allIn.t=null;SND.stop();halt();tl=len;clock();host=true;Object.keys(T).forEach(i=>push('t-'+i,null));
  S={...blank(),host:mine,ep:rid()};T={};I={...blankI(),where:view()};V={};R={};F=blankF();H={};W=blankW();wOut.clear();focus=sel=null;peers=[];pushS();pushI();pushF();pushW();show()}

/* ---------- master: what players asked for ---------- */
function readPeers(){if(!host)return;roster();for(const p of peers){const q=p.presence||{},a=q.a;if(typeof q.pid!=='string'||!TEAM[q.team]||!a||!(a.n>(seen[q.pid]||0)))continue;seen[q.pid]=a.n;
  const who={pid:q.pid.slice(0,20),name:String(q.name||'Player').slice(0,24)},t=T[a.t];
  if(a.k==='sit'&&t&&t.status!=='done'&&!t.seats[q.team]&&!Object.values(T).some(x=>x.status!=='done'&&x.seats[q.team]?.pid===who.pid)){t.seats[q.team]=who;begin(t)}
  else if(a.k==='up'&&t&&t.status!=='done'&&t.seats[q.team]?.pid===who.pid){t.seats[q.team]=null;t.v++;pushT(t)}
  else if(a.k==='mv'&&t&&a.v===t.v&&t.seats[q.team]?.pid===who.pid)act(t,q.team,String(a.m));
  else if(a.k==='rate')rated(who.pid,a.c,a.m);
  else if(a.k==='fl')hitF(who,q.team,a);
  else if(a.k==='wh')hitW(who.pid,a)}}
function begin(t){t.v++;if(t.seats.R&&t.seats.G&&t.status==='open')t.status='play';pushT(t);show()}
function act(t,team,m){const g=G[t.type];if(t.status!=='play'||g.turn(t.st)!==team||!g.moves(t.st).includes(m))return;
  t.st=g.apply(t.st,m);t.v++;PARTY.play('tick');const o=g.over(t.st);if(o)finish(t,o.w,o.why);else pushT(t);show()}
function finish(t,w,why){if(t.status==='done')return;t.status='done';t.v++;t.res={w,why};if(w)S.score[w]+=3;else{S.score.R++;S.score.G++}pushT(t);pushS();PARTY.play('win');show()}
function open(key){const[type,goal]=key.split(':'),t={id:rid(),type,status:'open',v:1,n:Date.now(),seats:{R:null,G:null},st:G[type].init(crypto.getRandomValues(new Uint8Array(1))[0]%2?'R':'G',+goal)};T[t.id]=t;focus=t.id;sel=null;pushT(t);show()}

/* ---------- drawing ---------- */
const chip=(t,n)=>`<span class="chip ${t}">${esc(n)}</span>`;
const result=t=>t.res.w?`${TEAM[t.res.w]} wins`:'It’s a draw';
const status=t=>t.status==='done'?`${result(t)}. ${t.res.why}`:t.status==='open'?'Waiting for players':`${t.seats[G[t.type].turn(t.st)]?.name||TEAM[G[t.type].turn(t.st)]+' team'} to play`;
const setHTML=(e,h)=>{if(e._h!==h){e._h=h;e.innerHTML=h}};
function show(){const v=view();if(v==='games')master();else if(v==='solo')solo();else if(v==='join')player()}
function master(){
  $('sR').textContent=S.score.R;$('sG').textContent=S.score.G;$('net').textContent=netMsg;
  $('take').hidden=host||!ready;
  document.querySelectorAll('[data-round]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.round===S.round));
  $('r1').hidden=S.round!==1;$('r2').hidden=S.round!==2;
  const ps=new Map();for(const p of peers){const q=p.presence||{};if(q.pid&&TEAM[q.team])ps.set(q.pid,q)}
  const nm=t=>[...ps.values()].filter(q=>q.team===t).map(q=>chip(t,String(q.name).slice(0,24))).join(' ');
  setHTML($('roster'),ps.size?`<span class="vs">${nm('R')}${nm('G')}</span>`:'Nobody has joined yet.');
  const list=Object.values(T).sort((a,b)=>b.n-a.n);
  const row=t=>`<article class="gc live"><h2>${G[t.type].name}</h2>${G[t.type].svg(t.st,{})}<div class="vs">${['R','G'].map(k=>chip(k,t.seats[k]?.name||'Open seat')).join('')}</div><b>${esc(status(t))}</b><button data-open="${t.id}">${t.status==='done'?'See result':'Show on big screen'}</button></article>`;
  setHTML($('tables'),list.filter(t=>t.status!=='done').map(row).join('')
   +Object.entries(G).map(([k,g])=>`<article class="gc"><h2>${g.name}</h2><p>${g.rule}</p>${k==='ludo'?'<div class="row"><button data-new="ludo:4">Quick: first to 4 points</button><button data-new="ludo:8">Full: first to 8 points</button></div>':`<button data-new="${k}">Start ${g.name.toLowerCase()}</button>`}</article>`).join('')
   +list.filter(t=>t.status==='done').map(row).join(''));
  const t=T[focus],on=t;if(!on)focus=null;$('focus').hidden=!on;document.querySelector('.lobby').hidden=!!on;document.querySelector('.lobby').style.display=on?'none':'';
  if(on)setHTML($('focus'),table(t));
  const d=S.deb;$('dh').textContent=d.topic?'The motion':'Round 2';$('dt').textContent=d.topic||'Draw a topic to start the debate';
  setHTML($('ds'),d.topic?chip(d.yes,TEAM[d.yes]+' argues for')+chip(other(d.yes),TEAM[other(d.yes)]+' argues against'):'');$('dswap').disabled=!d.topic;
}
function table(t){const g=G[t.type],turn=g.turn(t.st),live=host&&t.status==='play'&&t.seats[turn]?.local,o={live,sel:live?(g.force?.(t.st)??sel):null,me:t.seats.R?.local&&!t.seats.G?.local?'R':t.seats.G?.local&&!t.seats.R?.local?'G':null};
  const seat=k=>`<div class="seat ${k} ${t.status==='play'&&turn===k?'on':''}"><span>${esc(t.seats[k]?.name||TEAM[k]+' seat is open')}</span>${t.status==='done'?'':t.seats[k]?`<button data-free="${k}">Free seat</button>`:`<button data-local="${k}">Play here</button>`}</div>`;
  return`<div class="stage" style="--ar:${t.type==='ayo'?2.6:t.type==='four'?1.15:t.type==='ludo'?.86:1}">${g.svg(t.st,o)}</div><div class="panel"><h2>${g.name}</h2>${seat('R')}${seat('G')}<p class="say">${esc(status(t))}${t.status==='play'&&g.note(t.st)?'. '+esc(g.note(t.st)):''}</p><p>${g.rule}</p>
  ${t.status==='done'?`<button data-again="${t.type}${t.st.goal?':'+t.st.goal:''}">Play again</button><button data-del="1">Clear this match</button>`:`<div class="row"><button class="wr" data-end="R">Red wins</button><button data-end="D">Draw</button><button class="wg" data-end="G">Green wins</button></div><p>Use these only to end a match early.</p><button data-del="1">Cancel match</button>`}<button data-back="1">Back to all games</button></div>`}
/* ---------- master: clicks ---------- */
function tap(t,team,c,go){const g=G[t.type],ms=g.moves(t.st),from=g.force?.(t.st)??sel;
  if(ms.includes(c)){sel=null;go(c)}else if(from!=null&&ms.includes(from+'-'+c)){sel=null;go(from+'-'+c)}else{sel=ms.some(m=>m.startsWith(c+'-'))?c:null;show()}}
$('games').addEventListener('click',e=>{const b=e.target.closest('button,[data-c]');if(!b)return;const d=b.dataset;
  if(b.id==='take'){claim();return}
  if(d.open){focus=d.open;sel=null;return show()}if(d.back){focus=null;return show()}
  if(!host){if(b.closest('#own'))return;netMsg=ready?'Another window is running the games':'Still connecting, one moment';return show()}
  const t=T[focus];
  if(d.pt){S.score[d.pt[0]]=Math.max(0,S.score[d.pt[0]]+ +d.pt.slice(1));pushS()}
  else if(b.id==='zero'){if(!d.a){d.a=1;b.textContent='Click again to clear everything';setTimeout(()=>{delete d.a;b.textContent='Reset games'},4000);return}
    delete d.a;b.textContent='Reset games';halt();tl=len;clock();Object.keys(T).forEach(i=>push('t-'+i,null));T={};focus=null;S={...blank(),host:mine};pushS()}
  else if(d.round){S.round=+d.round;pushS()}
  else if(d.new||d.again)return open(d.new||d.again);
  else if(d.win){S.score[d.win]+=3;pushS();PARTY.play('win')}
  else if(t){if(d.local){t.seats[d.local]={local:1,name:TEAM[d.local]+' team'};begin(t)}
    else if(d.free){t.seats[d.free]=null;t.v++;pushT(t)}
    else if(d.end)finish(t,d.end==='D'?null:d.end,'Decided by the host');
    else if(d.del){delete T[t.id];focus=null;push('t-'+t.id,null)}
    else if(d.c!=null){const team=G[t.type].turn(t.st);if(t.status==='play'&&t.seats[team]?.local)tap(t,team,d.c,m=>act(t,team,m))}}
  show()});

/* ---------- debate ---------- */
let len=120,tl=120,ti;
const clock=()=>{$('dc').textContent=(tl/60|0)+':'+String(tl%60).padStart(2,'0');$('dc').classList.toggle('end',tl<=10);$('dgo').textContent=ti?'Pause':tl<len&&tl?'Resume':'Start timer'};
const halt=()=>{clearInterval(ti);ti=null};
const motion=x=>{S.deb.topic=x;S.deb.yes=Math.random()<.5?'R':'G';halt();tl=len;clock();pushS();PARTY.play('riff');show()};
$('dnew').onclick=()=>{if(!host)return;const d=S.deb;let a=TOPICS.filter(x=>!d.used.includes(x));if(!a.length){d.used=[];a=TOPICS}const x=a[Math.random()*a.length|0];d.used.push(x);motion(x)};
$('dswap').onclick=()=>{if(host){S.deb.yes=other(S.deb.yes);pushS();show()}};
$('own').onsubmit=e=>{e.preventDefault();const x=$('ot').value.trim();if(x&&host){motion(x);$('ot').value=''}};
document.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{halt();len=tl=+b.dataset.min;clock()});
$('dgo').onclick=()=>{if(ti)halt();else{if(!tl)tl=len;const end=Date.now()+tl*1000;ti=setInterval(()=>{const n=Math.max(0,Math.ceil((end-Date.now())/1000));if(n===tl)return;tl=n;if(tl<=5&&tl)PARTY.play('tick');if(!tl){halt();PARTY.play('oops')}clock()},200)}clock()};
clock();

/* ---------- phone ---------- */
const sess=(v)=>{try{if(v)sessionStorage.setItem(ME,JSON.stringify(v));else return JSON.parse(sessionStorage.getItem(ME))}catch{return null}};
let me=sess()||load(ME),sent=null,closed=new Set;
if(!me?.pid)me={pid:rid(),name:'',team:''};
const hold=()=>navigator.locks?.request('rage-'+me.pid,{ifAvailable:!sess()},l=>{if(l){sess(me);return new Promise(()=>{})}me={pid:rid(),name:'',team:''};sess(me);hold();show()}).catch(()=>{});
if(view()==='join')hold();
function hello(a){if(room&&me.team&&view()==='join')room.presence({pid:me.pid,name:me.name,team:me.team,ep:me.ep||'',...(a?{a}:{})}).catch(()=>{sent=null;$('jm').textContent='That did not send. Try again.';show()})}
const send=a=>{hello({n:Date.now(),...a})};
$('jf').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();const n=$('jn').value.trim();if(!n){$('jm').textContent='Type your name first.';$('jn').focus();return}me={...me,name:n,team:b.value,ep:S.ep};keep(ME,me);sess(me);hello();awake();show()});
$('jf').onsubmit=e=>e.preventDefault();
function player(){
  if(!$('jn').value&&me.name&&document.activeElement!==$('jn'))$('jn').value=me.name;
  $('jf').hidden=!!me.team;$('pl').hidden=!me.team;if(!me.team)return;
  const my=Object.values(T).sort((a,b)=>b.n-a.n).find(t=>t.seats[me.team]?.pid===me.pid&&!closed.has(t.id));let h=`<div class="me ${me.team}"><span>${esc(me.name)}, ${TEAM[me.team]} team</span><button data-k="team">Change</button></div>`;
  if(!db||!room)h+=`<div class="it"><h2>${ready?'Not connected':'Connecting…'}</h2>${ready?'<p>Check your internet, then scan the code on the big screen again.</p>':''}</div>`;
  else if(I.open)h+=soloCard();
  else{if(S.round===2&&I.where==='games')h+=`<div class="it"><h2>${S.deb.topic?esc(S.deb.topic):'Debate time'}</h2><p>${S.deb.topic?`Your team argues <b>${S.deb.yes===me.team?'for':'against'}</b> this.`:'Look at the big screen for the topic.'}</p></div>`;
   if(my){const g=G[my.type],turn=g.turn(my.st),live=my.status==='play'&&turn===me.team&&sent!==my.id+my.v;
    h+=`<div class="it"><h2>${g.name}</h2><p class="say">${my.status==='done'?esc(status(my)):my.status==='open'?'Waiting for the other team':sent===my.id+my.v?'Sending your move…':turn===me.team?'Your turn':'Waiting for '+esc(my.seats[turn]?.name||TEAM[turn])}${my.status==='play'&&g.note(my.st)?'. '+esc(g.note(my.st)):''}</p>${g.svg(my.st,{live,sel:live?(g.force?.(my.st)??sel):null,me:me.team})}<p>${g.rule}</p><button data-k="${my.status==='done'?'close':'up'}" data-t="${my.id}">${my.status==='done'?'Back to games':'Leave this seat'}</button></div>`}
   else{const l=Object.values(T).filter(t=>t.status!=='done').sort((a,b)=>b.n-a.n);
    h+=l.map(t=>`<div class="it"><h2>${G[t.type].name}</h2><div class="vs">${['R','G'].map(k=>chip(k,t.seats[k]?.name||'Open seat')).join('')}</div>${t.seats[me.team]?'<p>Your team’s seat is taken.</p>':`<button class="w${me.team.toLowerCase()}" data-k="sit" data-t="${t.id}">Play for ${TEAM[me.team]}</button>`}</div>`).join('')||(!(S.round===2&&I.where==='games')?'<div class="it"><h2>You’re in!</h2><p>Games show up here when the host starts one.</p></div>':'')}}
  setHTML($('pl'),h);phoneClock()}
$('pl').addEventListener('click',e=>{const b=e.target.closest('button,[data-c]');if(!b)return;const d=b.dataset;
  if(d.k==='team'){me.team='';keep(ME,me);sess(me)}
  else if(d.k==='close')closed.add(d.t);
  else if(d.fa!=null)answerF(+d.fa);
  else if(d.wk)tapW(d.wk,d.wv);
  else if(d.rate){myRate={c:I.cur?.k,m:+d.rate};send({k:'rate',c:myRate.c,m:myRate.m})}
  else if(d.k==='sit'||d.k==='up'){sel=null;send({k:d.k,t:d.t})}
  else if(d.c!=null){const t=Object.values(T).sort((a,b)=>b.n-a.n).find(t=>t.seats[me.team]?.pid===me.pid&&!closed.has(t.id));
    if(t&&t.status==='play'&&G[t.type].turn(t.st)===me.team&&sent!==t.id+t.v)tap(t,me.team,d.c,m=>{const k=sent=t.id+t.v;send({k:'mv',t:t.id,v:t.v,m});setTimeout(()=>{if(sent===k){sent=null;show()}},6000);show()})}
  show()});

/* ---------- individual games: timer, ratings, tally, leaderboard ---------- */
let endAt=0,lastAt=-1,myRate=null,lastPush=0,autoLead;
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return(s/60|0)+':'+String(s%60).padStart(2,'0')},one=x=>(Math.round(x*10)/10).toFixed(1);
const who=()=>I.players.find(p=>p.id===I.cur?.id),phones=()=>new Set(peers.map(p=>p.presence?.pid).filter(Boolean));
const togo=()=>I.cur?.phase==='run'?Math.max(0,endAt-Date.now()):I.cur?I.cur.left:I.mins*60000;
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const ranked=()=>{const a=I.players.filter(p=>R[p.id]&&p.done).map(p=>({...p,res:R[p.id]})).sort((x,y)=>y.res.avg-x.res.avg);return a.map(p=>({...p,rank:1+a.filter(q=>q.res.avg>p.res.avg).length}))};
const awake=()=>{try{navigator.wakeLock?.request('screen').catch(()=>{})}catch{}};document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view()==='join')awake()});
const TROPHY='<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 22H12c0 24 8 38 27 40M90 22h18c0 24-8 38-27 40" fill="none" stroke="#c98a12" stroke-width="8" stroke-linecap="round"/><path d="M28 10h64c0 38-8 62-32 66C36 72 28 48 28 10z" fill="#f2b92c"/><path d="M60 10h32c0 38-8 62-32 66z" fill="#dc9d1a"/><path d="M36 17h9c0 20 2 34 9 46-12-7-17-23-18-46z" fill="#ffe48f"/><path d="M54 74h12v16H54z" fill="#c98a12"/><path d="M40 90h40v8H40z" fill="#f2b92c"/><path d="M32 98h56v14H32z" fill="#8a4b22"/><path d="M60 24l5 10 11 1.500-8 7.700 2 11-10-5.200-10 5.200 2-11-8-7.700L55 34z" fill="#fff"/></svg>';
$('cup').innerHTML=TROPHY;
function roster(){let ch=false;for(const p of peers){const q=p.presence||{};if(typeof q.pid!=='string'||!TEAM[q.team]||I.gone.includes(q.pid))continue;
  const name=String(q.name||'Player').slice(0,24),pid=q.pid.slice(0,20);let x=I.players.find(y=>y.pid===pid);
  if(!x){I.players.push({id:pid,pid,name,team:q.team,done:false});ch=true}else if(x.name!==name||x.team!==q.team){x.name=name;x.team=q.team;ch=true}}
 if(ch)pushI();allIn()}
const votes=()=>Object.values(V.k===I.cur?.k?V.v:{});
function rated(pid,c,m){if(I.cur?.phase!=='rate'||c!==I.cur.k||pid===who()?.pid||!Number.isInteger(m)||m<1||m>10)return;if(V.k!==I.cur.k)V={k:I.cur.k,v:{}};V.v[pid]=m;I.cur.n=votes().length;pushI();allIn()}
const raters=()=>[...phones()].filter(x=>x!==who()?.pid),phoneless=()=>I.players.some(x=>!x.pid&&x.id!==I.cur?.id);
const everyPhone=()=>{const a=raters();return I.cur?.phase==='rate'&&a.length>0&&a.every(x=>V.k===I.cur.k&&V.v[x])};
// once every phone has rated, save and move on; the short wait lets people correct a slip
function allIn(){if(everyPhone()&&!phoneless()){if(!allIn.t)allIn.t=setTimeout(()=>{allIn.t=null;if(host&&everyPhone())saveTurn()},2500)}else{clearTimeout(allIn.t);allIn.t=null}}
function setCur(id){clearTimeout(autoLead);I.board=false;I.final=null;I.cur=id===undefined?null:{k:rid(),id,len:I.mins*60000,left:I.mins*60000,phase:'ready',n:0};pushI()}
function runClock(){if(!I.cur)setCur(null);I.cur.phase='run';endAt=Date.now()+I.cur.left;lastPush=Date.now();pushI()}
function timeUp(){I.cur.left=0;I.cur.phase=I.cur.id?'rate':'over';V={k:I.cur.k,v:{}};pushI();PARTY.play(I.cur.id?'win':'oops')}
const nextUp=()=>I.players.find(x=>!x.done&&x.id!==I.cur?.id);
function saveTurn(){const v=votes(),p=who();if(!v.length||!p||I.cur.phase!=='rate')return;const sum=v.reduce((a,b)=>a+b,0),k=I.cur.k;R[p.id]={sum,n:v.length,avg:sum/v.length};p.done=true;I.cur.phase='saved';pushI();PARTY.play('riff');show();
  autoLead=setTimeout(()=>{if(host&&I.cur?.k===k){const x=nextUp();setCur(x?x.id:undefined);show()}},3500)}
let lastSec=-1;
const tick=()=>{if(I.cur?.phase!=='run')return;const l=togo();
  if(host){const s=Math.ceil(l/1000);if(s!==lastSec){lastSec=s;if(s<=10&&s>0)PARTY.play('tick')}I.cur.left=l;if(!l){timeUp();return show()}if(Date.now()-lastPush>4000){lastPush=Date.now();pushI()}if(view()==='solo')dial()}
  else if(view()==='join')phoneClock();else if(view()==='solo')dial()};setInterval(tick,200);document.addEventListener('beat',tick);
function dial(){const c=I.cur,l=togo();$('it').textContent=c?.phase==='saved'?'Rated':mmss(l);$('iu').textContent=c?.phase==='pause'?'paused':'';
  $('arc').style.opacity=l>0?1:0;$('arc').style.strokeDashoffset=100-l/(c?.len||I.mins*60000)*100;$('arc').classList.toggle('hot',!!c&&l<=10000)}
function solo(){const fl=I.tab==='flash',wh=I.tab==='whot',idle=!I.cur&&['off','end','review'].includes(F.phase)&&W.phase!=='play';document.querySelectorAll('#stabs button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.tab===I.tab);b.disabled=b.dataset.tab!==I.tab&&!idle});
  document.querySelector('.count').style.display=document.querySelector('.tally').style.display=fl||wh?'none':'';$('flash').hidden=!fl;$('whot').hidden=!wh;if(fl)return flash();if(wh)return whot();
  const c=I.cur,p=who(),ph=c?.phase,next=nextUp(),need=raters().length,b=(k,t,cl='')=>`<button data-i="${k}" class="${cl}">${t}</button>`,fin=I.players.filter(x=>x.done).length,every=fin>0&&fin===I.players.length;
  $('iw').textContent=p?(ph==='ready'?`${p.name} is up`:ph==='rate'?`Rate ${p.name}`:ph==='saved'?`Thank you, ${p.name}!`:`${p.name} is on`):ph==='over'?'Time is up!':every&&!I.board?'Everyone has performed!':'Set the counter';
  $('is').textContent=!c?(every?(I.board?'Reset to start a new round.':'The scores are ready to reveal.'):'Start a plain countdown, or press Assign beside a name.'):ph==='rate'?`${c.n} of ${Math.max(need,c.n)} ratings in${everyPhone()&&phoneless()?'. Add ratings for people without phones, then save.':''}`:ph==='saved'?(next?`Ratings saved. ${next.name} is next.`:'Ratings saved. That was the last performer!'):p?.pid?`The timer also shows on ${p.name}’s phone.`:'';
  $('im').hidden=!!c&&ph!=='ready';document.querySelectorAll('#im button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.m===I.mins));
  setHTML($('ic'),!c?(every&&!I.board?b('board','Reveal the leaderboard','pri'):next?b('next','Next: '+esc(next.name),'pri'):'')+b('go','Start countdown',every||next?'':'pri'):ph==='ready'?b('go','Start the timer','pri')+b('drop','Unassign'):ph==='run'?b('pause','Pause')+b('fin',p?'Finish now':'Stop'):ph==='pause'?b('go','Resume','pri')+b('fin',p?'Finish now':'Stop')+b('drop','Cancel turn')
    :ph==='rate'?`<button data-i="save" class="pri" ${c.n?'':'disabled'}>Save and move on</button>`+b('drop','Cancel turn'):ph==='saved'?(next?b('next','Next: '+esc(next.name),'pri'):b('drop','Continue','pri')):b('drop','Set it again','pri'));
  setHTML($('ih'),ph==='rate'?`<p>For people without a phone, tap their rating here:</p><div class="ten">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button data-hand="${n}">${n}</button>`).join('')}</div>`:'');
  const open=I.board,st=x=>x.id===c?.id&&ph!=='saved'?({ready:'Up next',run:'On stage',pause:'Paused',rate:'Being rated'})[ph]:x.done?'Rated':'Waiting';
  setHTML($('itb'),I.players.length?`<table><thead><tr><th>Player</th>${open?'<th>Score</th><th>Points</th>':'<th>Status</th>'}<th></th></tr></thead><tbody>${(open?[...ranked(),...I.players.filter(x=>!x.done)]:I.players).map(x=>`<tr class="${x.id===c?.id?'on':''}"><td><i class="dot ${x.team||''}"></i>${esc(x.name)}</td>${open?`<td><b>${x.res?one(x.res.avg):'–'}</b></td><td>${x.res?x.res.sum:'–'}</td>`:`<td><span class="tag ${x.done?'ok':''}">${st(x)}</span></td>`}<td><button data-who="${esc(x.id)}" ${ph&&!['ready','saved','over'].includes(ph)?'disabled':''}>${x.done?'Go again':'Assign'}</button><button data-rm="${esc(x.id)}" aria-label="Remove ${esc(x.name)}" ${x.id===c?.id?'disabled':''}>×</button></td></tr>`).join('')}</tbody></table>`:'<p class="none">Players appear here when they join on their phones.</p>');
  $('iprog').textContent=I.players.length?`${fin} of ${I.players.length} done. ${open?'':every?'Ready to reveal.':'Scores are hidden until everyone has performed.'}`:'';
  $('ilead').disabled=!every||!!c&&ph!=='saved';$('itake').hidden=host||!ready;$('inet').textContent=netMsg;dial()}
$('solo').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.type==='submit'&&b.closest('form'))return;const d=b.dataset;
  if(b.id==='itake')return claim();if(!host){netMsg=ready?'Another window is running the games':'Still connecting, one moment';return show()}
  if(d.tab){I.tab=d.tab;pushI()}
  else if(d.f)return clickF(d);
  else if(d.w)return clickW(d);
  else if(d.m){I.mins=+d.m;if(I.cur)I.cur.len=I.cur.left=I.mins*60000;pushI()}
  else if(d.who){setCur(d.who)}
  else if(d.rm){const x=I.players.find(p=>p.id===d.rm);I.players=I.players.filter(p=>p!==x);delete R[d.rm];if(x?.pid)I.gone.push(x.pid);pushI()}
  else if(d.hand)rated('h'+rid(),I.cur.k,+d.hand);
  else if(b.id==='ilead'||d.i==='board')return board();
  else if(b.id==='izero'){if(!d.a){d.a=1;b.textContent='Click again to clear all scores';setTimeout(()=>{delete d.a;b.textContent='Reset individual games'},4000);return}
    delete d.a;b.textContent='Reset individual games';clearTimeout(autoLead);I={...blankI(),open:true,where:'solo',tab:I.tab};V={};R={};roster();pushI()}
  else if(d.i==='go')runClock();else if(d.i==='pause'){I.cur.left=togo();I.cur.phase='pause';pushI()}
  else if(d.i==='fin'){if(I.cur.id)timeUp();else setCur()}
  else if(d.i==='drop')setCur();else if(d.i==='save')saveTurn();
  else if(d.i==='next'){const x=nextUp();if(x)setCur(x.id)}
  show()});
$('iadd').onsubmit=e=>{e.preventDefault();const n=$('iname').value.trim();if(!n||!host)return;I.players.push({id:'n'+rid(),pid:null,name:n,team:'',done:false});$('iname').value='';pushI();show()};
let lt=0;
let lastBoard;
function board(){if(!I.players.length||I.players.some(p=>!p.done))return;clearTimeout(autoLead);const a=ranked().map(p=>({...p,w:p.res.avg*10,txt:one(p.res.avg)}));
  stageBoard(a,p=>`${one(p.res.avg)} out of 10`,()=>{if(host){I.board=true;I.cur=null;I.final=a.map(p=>[p.id,p.rank,p.res.avg]);pushI()}})}
async function stageBoard(a,say,after){if(!a.length)return;lastBoard=[a,say,after];const my=++lt,ok=()=>my===lt,nap=ms=>new Promise(f=>setTimeout(f,ms));
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,top=a.filter(p=>p.rank===1),rest=a.filter(p=>p.rank>1),L=$('lead'),champ=$('champ'),R=$('rows');
  document.querySelectorAll('#lead .cf').forEach(x=>x.remove());L.className='';champ.innerHTML='<div class="wait"><span>?</span></div>';champ.className='';
  R.innerHTML=rest.map(p=>`<div class="lr r${p.rank}"><b class="rk">${p.rank<4?`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M11 2h7l4 12h-7zM29 2h-7l-4 12h7z" fill="#cf1019"/><circle cx="20" cy="25" r="13"/><text x="20" y="31" text-anchor="middle">${p.rank}</text></svg>`:p.rank}</b><span class="nm"><i class="dot ${p.team||''}"></i>${esc(p.name)}</span><span class="br"><i data-w="${p.w}"></i></span><b class="sc">${p.txt}</b></div>`).join('');
  if(!L.open)L.showModal();const els=[...R.children].reverse(),gap=Math.max(550,Math.min(1500,14000/(els.length||1)));
  const on=x=>{x.classList.add('in');const i=x.querySelector('.br i');i.style.width=i.dataset.w+'%'};
  const crown=()=>{const p=top[0];champ.className='in';champ.innerHTML=`<div class="rays"></div><div class="cup">${TROPHY}</div><div class="cn"><div class="big">${esc(top.map(x=>x.name).join(' and '))}</div><p>${top.length>1?'share first place':'is the champion'} with ${say(p)}</p></div>`};
  if(calm){els.forEach(on);crown()}
  else{await nap(900);for(const x of els){if(!ok())return;on(x);x.scrollIntoView({block:'nearest',behavior:'smooth'});PARTY.play('riff');await nap(gap)}
    if(!ok())return;L.classList.add('drum');champ.scrollIntoView({block:'nearest',behavior:'smooth'});PARTY.play('roll');await nap(2300);if(!ok())return;L.classList.remove('drum');crown();PARTY.play('win');PARTY.confetti(L);
    setTimeout(()=>{if(ok()&&L.open)PARTY.confetti(L)},1800)}
  after();show()}
$('lagain').onclick=()=>stageBoard(...lastBoard);$('lclose').onclick=()=>$('lead').close();$('lead').addEventListener('close',()=>{lt++;document.querySelectorAll('#lead .cf').forEach(x=>x.remove());show()});
function soloCard(){if(I.tab==='flash')return flashCard();if(I.tab==='whot')return whotCard();const c=I.cur,p=who(),mineTurn=p&&p.pid===me.pid,ph=c?.phase,box=(t,b='')=>`<div class="it"><h2>${t}</h2>${b}</div>`,clk='<p class="pc big"></p>';
  if(I.board){const f=I.final||[],r=f.find(x=>I.players.find(q=>q.id===x[0])?.pid===me.pid);return box(r?`You finished ${nth(r[1])} of ${f.length}`:'The leaderboard is up!',r?`<p>Your score is ${one(r[2])} out of 10.</p>`:'<p>Look at the big screen.</p>')}
  if(!p&&I.players.length&&I.players.every(x=>x.done))return box('Everyone has performed!','<p>Watch the big screen for the leaderboard.</p>');
  if(!p)return box('You’re in!','<p>Watch the big screen. Your phone will tell you when it is your turn, or time to rate someone.</p>');
  const n=esc(p.name);
  if(mineTurn)return ph==='ready'?box('You’re up next!',clk+'<p>The timer starts when the host says go.</p>'):ph==='rate'?box('Time! Well done.','<p>The others are rating you now.</p>'):ph==='saved'?box('Your ratings are in!','<p>Scores stay secret until the leaderboard.</p>'):box(ph==='pause'?'Paused':'You’re on!',clk);
  if(ph==='rate'){const m=myRate?.c===c.k?myRate.m:0;return box(`Rate ${n}`,`<p>${m?`You gave ${m}. Tap another number to change it.`:'1 is poor, 10 is amazing.'}</p><div class="ten">${[1,2,3,4,5,6,7,8,9,10].map(i=>`<button data-rate="${i}" aria-pressed="${i===m}">${i}</button>`).join('')}</div>`)}
  return ph==='saved'?box('Thanks for rating!','<p>Scores stay secret until the leaderboard.</p>'):box(ph==='ready'?`${n} is up next`:`${n} is on`,clk+'<p>Watch closely. You’ll rate them when the time is up.</p>')}
function phoneClock(){const e=document.querySelector('.pc');if(e){const t=mmss(togo());if(e.textContent!==t)e.textContent=t;e.classList.toggle('end',I.cur?.phase==='run'&&togo()<=10000)}}

/* ---------- quick fire: read the question, then answer fast ---------- */
// A right answer is worth 500, plus up to 500 for speed. Each phone times itself from the moment it shows the options,
// so a slow connection does not cost points. Contents of H (answers) never leave the host's laptop.
let fT=null,fEnd=0,fs={t:'',at:0,m:null},fSay=-1;
const fq=()=>FLASH[F.q],LET='ABCD',others=()=>[...phones()];
const fpts=(ms,len)=>Math.round(500+500*Math.max(0,1-ms/len));
const later=(ms,f)=>{clearTimeout(fT);fEnd=Date.now()+ms;fT=setTimeout(f,ms)};
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
function pickSet(n){H.used=(H.used||[]).filter(i=>FLASH[i]);const quiet=PARTY.muted(),fit=i=>!(quiet&&FLASH[i][6]);let pool=[...FLASH.keys()].filter(i=>fit(i)&&!H.used.includes(i));if(pool.length<n){H.used=[];pool=[...FLASH.keys()].filter(fit)}
  const by={};shuf(pool).forEach(i=>(by[FLASH[i][0]]??=[]).push(i));
  // spread the categories in proportion to their size, so every game is a real mix
  const all=Object.values(by).flatMap(a=>a.map((i,k)=>[(k+Math.random())/a.length,i])).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  const set=shuf(all.slice(0,n));H.used.push(...set);return set}
function startF(){SND.wake();const n=F.want||20,len=F.len||5;{const set=pickSet(n);H={used:H.used,set,ord:[],ans:[],who:{}}};F={phase:'read',n:H.set.length,len,want:n};askQ(0)}
function askQ(i){if(!H.set?.length){F={...blankF(),want:F.want,len:F.len};return pushF()}
  H.ans[i]={};H.ord[i]=shuf([0,1,2,3]);const q=FLASH[H.set[i]],words=q[1].split(' ').length,ms=q[6]?4800:Math.min(5000,1900+words*210);
  F={phase:'read',t:rid(),i,n:H.set.length,q:H.set[i],ord:H.ord[i],len:F.len,want:F.want,count:0};pushF();show();if(q[6])setTimeout(()=>SND.play(q[6]),500);
  later(ms,()=>{F.phase='ask';pushF();later(F.len*1000,()=>{F.phase='wait';pushF();show();later(1500,showF)});show()})}
function hitF(w,team,a){if(!['ask','wait'].includes(F.phase)||a.c!==F.t||!(a.m>=0&&a.m<4))return;const A=H.ans[F.i];if(A[w.pid])return;
  const len=F.len*1000,seen=F.phase==='ask'?len-(fEnd-Date.now()):len,ms=Math.max(0,Math.min(len,Math.max(+a.ms||0,seen-1500)));
  H.who[w.pid]={name:w.name,team};A[w.pid]={m:+a.m,ms,pts:+a.m===0?fpts(ms,len):0};F.count=Object.keys(A).length;keep(KEY,{S,T,I,V,R,F,H,W});
  if(others().every(x=>A[x]))later(350,showF);show()}
function showF(){const A=H.ans[F.i],cnt=[0,0,0,0],got={};for(const[k,x]of Object.entries(A)){cnt[x.m]++;got[k]=x.pts}
  const best=Object.entries(A).filter(x=>x[1].pts).sort((x,y)=>x[1].ms-y[1].ms)[0];
  F.phase='show';F.cnt=cnt;F.got=got;F.count=Object.keys(A).length;F.best=best?[H.who[best[0]].name,best[1].ms]:null;pushF();PARTY.play(cnt[0]?'win':'oops');later(6500,nextF);show()}
function nextF(){if(F.phase!=='show')return;F.i+1<F.n?askQ(F.i+1):endF()}
function endF(){clearTimeout(fT);SND.stop();const cut=['read','ask','wait'].includes(F.phase)?F.i:F.i+1;H.ans.length=H.ord.length=cut;H.set=H.set.slice(0,cut);F={phase:cut?'end':'off',n:cut,want:F.want,len:F.len};pushF();show()}
function table2(){const o={};for(const p of peers){const q=p.presence||{};if(q.pid&&TEAM[q.team])H.who[q.pid]??={name:String(q.name||'Player').slice(0,24),team:q.team}}
  for(const k in H.who)o[k]={id:k,...H.who[k],pts:0,right:0,ms:0};H.ans.forEach(A=>{for(const k in A){const x=o[k];if(x&&A[k].pts){x.pts+=A[k].pts;x.right++;x.ms+=A[k].ms}}});
  const a=Object.values(o).sort((x,y)=>y.pts-x.pts||y.right-x.right),max=a[0]?.pts||1;return a.map(p=>({...p,rank:1+a.filter(q=>q.pts>p.pts).length,w:p.pts/max*100,txt:p.pts.toLocaleString('en')}))}
function clickF(d){const k=d.f;
  if(k==='n')F.want=Math.max(10,Math.min(50,+d.v));else if(k==='len')F.len=+d.v;else if(k==='start')return startF();
  else if(k==='again')SND.play(fq()[6]);else if(k==='hold'){if(F.hold){F.hold=false;later(1200,nextF)}else{F.hold=true;clearTimeout(fT)}}
  else if(k==='next'){F.hold=false;return nextF()}else if(k==='stop')return endF();
  else if(k==='board'){const a=table2();return stageBoard(a,p=>`${p.txt} points, ${p.right} of ${F.n} right`,()=>{if(host){F={...F,phase:'review',final:a.map(p=>[p.id,p.rank,p.pts,p.right])};pushF()}})}
  else if(k==='new')F={...blankF(),want:F.want,len:F.len};
  if(['n','len','new'].includes(k))pushF();show()}
const fopts=(shown)=>`<div class="fo">${F.ord.map((o,i)=>`<div class="fb c${i} ${shown?o===0?'ok':'no':''}"><b>${LET[i]}</b><span>${esc(fq()[2+o])}</span>${shown?`<em>${F.cnt[o]}</em>`:''}</div>`).join('')}</div>`;
function flash(){const E=$('flash'),b=(f,t,c='',v='')=>`<button data-f="${f}" ${v!==''?`data-v="${v}"`:''} class="${c}">${t}</button>`,want=F.want||20,len=F.len||5,on=others().length;
  if(F.phase==='off'){const nm=I.players.filter(p=>p.pid&&phones().has(p.pid)).map(p=>`<span class="chip ${p.team}">${esc(p.name)}</span>`).join(' ');
    setHTML(E,`<div class="fset"><h2 class="big">Quick fire quiz</h2><p>Sounds, slang, food, music and childhood memories from ${FLASH.length} Nigerian questions. The faster the right answer, the more points.</p>
      <p><b>How many questions?</b></p><div class="row">${[10,20,30,40,50].map(n=>`<button data-f="n" data-v="${n}" aria-pressed="${n===want}">${n}</button>`).join('')}<span class="step">${b('n','−','',want-5)}<b>${want}</b>${b('n','+','',want+5)}</span></div>
      <p><b>Time to answer</b></p><div class="row">${[5,7,10].map(n=>`<button data-f="len" data-v="${n}" aria-pressed="${n===len}">${n} seconds</button>`).join('')}</div>
      <button data-f="start" class="pri" ${on&&host?'':'disabled'}>Start the quiz</button><p>${on?`${on} phone${on>1?'s':''} ready`:'Waiting for the first phone to join'}${PARTY.muted()?'. Sound is off, so sound questions are left out.':''}</p><div class="vs">${nm}</div></div><div class="joinbox" id="fjoin"></div>`);
    const j=$('fjoin');if(j&&!j.firstChild){const im=document.querySelector('.joinbox img');j.innerHTML='<div><h2>Join on your phone</h2><p>Scan the code, type your name and choose your team.</p></div>';if(im)j.prepend(im.cloneNode())}
    return}
  if(F.phase==='end'){const right=H.ans.reduce((n,A)=>n+Object.values(A).filter(x=>x.pts).length,0);return setHTML(E,`<div class="fq"><div class="big">That’s the last question!</div><p>${F.n} questions, ${right} right answers. Who was the fastest?</p><div class="row">${b('board','Reveal the leaderboard','pri')}</div></div>`)}
  if(F.phase==='review'){const nm=(k,x)=>`<span class="chip ${H.who[k]?.team||''}">${esc(H.who[k]?.name||'Player')}${x}</span>`,a=table2();
    return setHTML(E,`<div class="frev"><div class="row"><h2 class="big">Who got what right</h2>${b('board','Play the leaderboard again')}${b('new','New quiz','pri')}</div>
      <div class="fwrap"><table><thead><tr><th>Place</th><th>Player</th><th>Points</th><th>Right</th><th>Average speed</th></tr></thead><tbody>${a.map(p=>`<tr><td>${nth(p.rank)}</td><td><i class="dot ${p.team}"></i>${esc(p.name)}</td><td><b>${p.txt}</b></td><td>${p.right} of ${F.n}</td><td>${p.right?(p.ms/p.right/1000).toFixed(1)+' s':'–'}</td></tr>`).join('')}</tbody></table></div>
      ${H.set.map((q,i)=>{const A=Object.entries(H.ans[i]||{}),ok=A.filter(x=>x[1].pts).sort((x,y)=>y[1].pts-x[1].pts),no=A.filter(x=>!x[1].pts),z=FLASH[q],miss=a.filter(p=>!H.ans[i]?.[p.id]);
        return`<article class="fr"><h3>${i+1}. ${esc(z[1])}</h3><p class="fa">${esc(z[2])}</p><div class="vs">${ok.map(([k,x])=>nm(k,' +'+x.pts)).join('')||'<span>Nobody got it</span>'}</div>${no.length?`<p>Wrong: ${no.map(([k,x])=>`${esc(H.who[k].name)} (${esc(z[2+x.m])})`).join(', ')}</p>`:''}${miss.length?`<p>No answer: ${miss.map(p=>esc(p.name)).join(', ')}</p>`:''}</article>`}).join('')}</div>`)}
  const q=fq(),sh=F.phase==='show';
  setHTML(E,`<div class="fq"><p>${esc(q[0])}, question ${F.i+1} of ${F.n}${q[7]?'. Hard one!':''}</p><div class="big">${esc(q[1])}</div>
    ${F.phase==='read'?`<div class="fread"><i></i></div><p>${q[6]?'Listen carefully…':'Get your phone ready…'}</p>`:fopts(sh)}
    <p id="fst">${sh?`${F.cnt[0]} of ${F.count} got it right${F.best?`. Fastest: ${esc(F.best[0])}, ${(F.best[1]/1000).toFixed(1)} seconds`:''}`:''}</p>
    <div class="row">${sh?b('next',F.i+1<F.n?'Next question':'Finish','pri')+b('hold',F.hold?'Carry on':'Pause here'):q[6]?b('again','Play the sound again'):''}${b('stop','End the quiz')}</div></div>`);fdial()}
function fdial(){if(view()!=='solo'||I.tab!=='flash')return;if(F.phase==='ask'){const s=Math.max(0,Math.ceil((fEnd-Date.now())/1000)),e=$('fst');if(e)e.textContent=`${s} second${s===1?'':'s'} left, ${F.count} of ${Math.max(others().length,F.count)} answered`;if(host&&s!==fSay&&s>0){fSay=s;PARTY.play('tick')}}else if(F.phase==='wait'){const e=$('fst');if(e)e.textContent='Time’s up!'}}
setInterval(fdial,150);
/* phone side */
function gotF(){if(F.phase==='ask'&&fs.t!==F.t){fs={t:F.t,at:performance.now(),m:null,ms:0};setTimeout(show,F.len*1000+30)}}
function answerF(m){if(F.phase!=='ask'||fs.t!==F.t||fs.m!==null)return;const ms=Math.round(performance.now()-fs.at);if(ms>F.len*1000)return;fs.m=m;fs.ms=ms;const a={k:'fl',c:F.t,m,ms};send(a);
  setTimeout(()=>{if(F.t===a.c&&['ask','wait'].includes(F.phase))send(a)},500)}
function flashCard(){const box=(t,b='')=>`<div class="it"><h2>${t}</h2>${b}</div>`;
  if(F.phase==='off')return box('Quick fire quiz','<p>The next game starts soon. Keep this page open and be fast!</p>');
  if(F.phase==='end')return box('That’s the last question!','<p>Watch the big screen for the leaderboard.</p>');
  if(F.phase==='review'){const r=(F.final||[]).find(x=>x[0]===me.pid);return box(r?`You finished ${nth(r[1])} of ${F.final.length}`:'The leaderboard is up!',r?`<p>${r[2].toLocaleString('en')} points, ${r[3]} of ${F.n} right.</p>`:'<p>Look at the big screen.</p>')}
  if(!fq())return box('Your phone has an older version','<p>Refresh this page once to get the new questions.</p>');
  const q=fq(),top=`<div class="it"><p>Question ${F.i+1} of ${F.n}</p><h2>${esc(q[1])}</h2>${F.phase==='read'?`<p>${q[6]?'Listen to the big screen…':'Options coming…'}</p>`:''}</div>`;
  if(F.phase==='read')return top;
  if(F.phase==='show'){const g=F.got?.[me.pid];return box(g?`Correct! +${g}`:g===0?'Not this time':'No answer',`<p>${esc(q[1])}</p><p>Answer: <b>${esc(q[2])}</b></p>`)}
  const over=fs.t!==F.t||F.phase==='wait'||performance.now()-fs.at>F.len*1000;
  return top+(fs.t===F.t&&fs.m!==null?box('Answer locked in',`<p>${esc(q[2+fs.m])}, in ${(fs.ms/1000).toFixed(1)} seconds</p>`):over?box('Time’s up!'):`<div class="ftime"><i style="animation-duration:${F.len}s"></i></div><div class="fo">${F.ord.map((o,i)=>`<button class="fb c${i}" data-fa="${o}"><b>${LET[i]}</b><span>${esc(q[2+o])}</span></button>`).join('')}</div>`)}

/* ---------- whot: hands on phones, the call card and the market on the big screen ---------- */
const wOut=new Set;let wSent=null,wCall=null,wN=5;
const onWhot=()=>{const m=new Map;for(const p of peers){const q=p.presence||{};if(typeof q.pid==='string'&&TEAM[q.team])m.set(q.pid.slice(0,20),{id:q.pid.slice(0,20),name:String(q.name||'Player').slice(0,24),team:q.team})}return[...m.values()]};
const wTurn=()=>W.phase==='play'?W.pl[W.t]:null;
function noise(){if(W.phase==='end')PARTY.play('win');else if(W.big)PARTY.play('riff');else PARTY.play('tick')}
function hitW(pid,a){if(W.phase!=='play'||a.v!==W.v)return;if(a.m==='mk'?WHOT.draw(W,pid):WHOT.play(W,pid,String(a.m),a.s)){noise();pushW();show()}}
function clickW(d){const k=d.w;
  if(k==='n')wN=+d.v;else if(k==='out')wOut.has(d.v)?wOut.delete(d.v):wOut.add(d.v);
  else if(k==='deal'||k==='again'){const pl=onWhot().filter(p=>!wOut.has(p.id)).slice(0,12);if(pl.length<2){if(k==='again'){W=blankW();pushW()}return show()}W=WHOT.deal(pl,wN);PARTY.play('riff');pushW()}
  else if(k==='pick'){const p=wTurn();if(p&&WHOT.draw(W,p.id)){noise();pushW()}}
  else if(k==='kick'){if(WHOT.leave(W,d.v)){noise();pushW()}}
  else if(k==='stop'){W=blankW();pushW()}
  else if(k==='board'){const a=WHOT.rank(W),mx=Math.max(1,...a.map(p=>p.pts));return stageBoard(a.map(p=>({...p,w:100-p.pts/mx*88,txt:p.left?p.pts+' pts':'0'})),()=>'an empty hand',()=>{if(host&&W.phase!=='off'){W.phase='board';W.final=a.map(p=>[p.id,p.rank,p.left,p.pts]);pushW()}})}
  show()}
const need=(k,z)=>`<span class="need">${WHOT.shape(k,z)} ${WHOT.NAME[k]}</span>`;
function whot(){const E=$('whot'),b=(w,t,c='',v='',x='')=>`<button data-w="${w}" data-v="${esc(v)}" class="${c}" ${x}>${t}</button>`;
  if(W.phase==='off'){const on=onWhot(),n=on.filter(p=>!wOut.has(p.id)).length;
    setHTML(E,`<div class="fset"><h2 class="big">Whot</h2><p>Everyone holds their cards on their phone. Match the shape or the number of the middle card, or go to market. First to finish wins.</p>
      <p><b>Cards each</b></p><div class="row">${[4,5,6,7].map(x=>b('n',x,'',x,`aria-pressed="${x===wN}"`)).join('')}</div>
      <p><b>Who is playing?</b> Tap a name to leave them out. Up to 12 can play.</p><div class="row">${on.map(p=>b('out',esc(p.name),wOut.has(p.id)?'':p.team==='R'?'wr':'wg',p.id,`aria-pressed="${!wOut.has(p.id)}"`)).join('')||'<span>Waiting for phones to join</span>'}</div>
      ${b('deal','Deal the cards','pri','',n>1&&host?'':'disabled')}<p>${n<2?'You need at least two players.':n>12?'Only the first 12 will be dealt in.':n+' players ready'}</p>
      <ul class="rules"><li><b>1</b> Hold on: play again</li><li><b>2</b> Pick two, or defend with a 2</li><li><b>5</b> Pick three, or defend with a 5</li><li><b>8</b> Suspension: next player misses a turn</li><li><b>14</b> General market: everyone else picks one, then play again</li><li><b>20</b> Whot: call the shape you need</li></ul></div><div class="joinbox" id="wjoin"></div>`);
    const j=$('wjoin'),im=document.querySelector('.joinbox img');if(j&&!j.firstChild){j.innerHTML='<div><h2>Join on your phone</h2><p>Scan the code, type your name and choose your team.</p></div>';if(im)j.prepend(im.cloneNode())}return}
  const over=W.phase!=='play',t=wTurn(),win=W.pl.find(p=>p.id===W.win),mk=W.deck?W.deck.length:W.market,here=phones();
  setHTML(E,`<div class="wt"><div class="wseats">${W.pl.map((p,i)=>`<div class="ws ${p.team} ${!over&&i===W.t?'on':''}"><b>${esc(p.name)}</b><span class="wb">${WHOT.back}<i>${p.h.length}</i></span>${p.h.length===1&&!over?'<em>Last card!</em>':!here.has(p.id)&&!over?'<em>Phone away</em>':''}${over?'':b('kick','×','',p.id,`aria-label="Take ${esc(p.name)} out of the game"`)}</div>`).join('')}</div>
    <div class="wmid"><figure><div class="wstack">${WHOT.back}${WHOT.back}${WHOT.back}</div><figcaption>General market<br><b>${mk} cards</b></figcaption></figure>
      <figure><div class="wtop" data-v="${W.v}">${WHOT.face(WHOT.top(W))}</div><figcaption>${W.need?`Play ${need(W.need,30)}`:'Middle card'}</figcaption></figure></div>
    <div class="wsay"><div class="big">${over?`Check up! ${esc(win?.name||'')} wins`:W.big||`${esc(t.name)}’s turn`}</div><p>${esc(W.log)}${!over&&W.big?`. ${esc(t.name)} to play.`:''}</p></div>
    <div class="row">${over?b('board','Reveal the leaderboard','pri')+b('again','Deal again')+b('stop','Change players'):b('pick',W.pick?`Pick ${W.pick} for ${esc(t.name)}`:`Go to market for ${esc(t.name)}`)+b('stop','End this game')}</div></div>`)}
/* phone side */
const gotW=()=>{if(wSent!==null&&wSent!==W.v)wSent=null;if(wCall&&wTurn()?.id!==me.pid)wCall=null};
function tapW(k,v){const t=wTurn();if(!t||t.id!==me.pid||wSent===W.v)return;const go=a=>{const x=wSent=W.v;wCall=null;send({k:'wh',v:x,...a});setTimeout(()=>{if(wSent===x&&W.v===x){send({k:'wh',v:x,...a});setTimeout(()=>{if(wSent===x){wSent=null;show()}},4000)}},2500)};
  if(k==='mk')go({m:'mk'});else if(k==='no')wCall=null;else if(k==='call')go({m:'w20',s:v});else if(k==='card'&&WHOT.legal(W,v)){if(v==='w20')wCall=true;else go({m:v})}}
function whotCard(){const box=(t,b='')=>`<div class="it"><h2>${t}</h2>${b}</div>`;
  if(W.phase==='off')return box('Whot','<p>The host is getting ready to deal. Your cards will show here.</p>');
  const m=W.pl.find(p=>p.id===me.pid),t=wTurn(),nm=W.pl.find(p=>p.id===W.win)?.name;
  if(W.phase==='board'){const r=(W.final||[]).find(x=>x[0]===me.pid);return box(r?r[1]===1?'You won!':`You finished ${nth(r[1])} of ${W.final.length}`:'The leaderboard is up!',r&&r[2]?`<p>${r[2]} cards left, worth ${r[3]} points.</p>`:'<p>Look at the big screen.</p>')}
  if(W.phase==='end')return box(W.win===me.pid?'Check up! You win!':`${esc(nm)} has won`,'<p>Watch the big screen for the leaderboard.</p>');
  const top=`<div class="wnow">${WHOT.face(WHOT.top(W))}<div><b>${esc(W.big||'Middle card')}</b>${W.need?`<p>Play ${need(W.need,24)}</p>`:''}<p>${esc(W.log)}</p></div></div>`;
  if(!m)return box('A game is on',`${top}<p>You’ll be dealt in next time.</p>`);
  const mineT=t.id===me.pid,wait=wSent===W.v,live=mineT&&!wait,o=c=>'ctxsrw'.indexOf(c[0])*50+ +c.slice(1),hand=[...m.h].sort((a,b)=>o(a)-o(b)),can=hand.some(c=>WHOT.legal(W,c));
  return`<div class="it ${live?'go':''}"><h2>${wait?'Sending…':mineT?W.pick?`Pick ${W.pick}, or defend with a ${W.pk}`:'Your turn!':`${esc(t.name)}’s turn`}</h2>${top}</div>`
   +(wCall&&live?`<div class="it"><h2>Which shape do you need?</h2><div class="wcall">${['c','t','x','s','r'].map(k=>`<button data-wk="call" data-wv="${k}">${WHOT.shape(k,38)}<span>${WHOT.NAME[k]}</span></button>`).join('')}</div><button data-wk="no">Go back</button></div>`
    :`<div class="whand">${hand.map(c=>`<button data-wk="card" data-wv="${c}" ${live&&WHOT.legal(W,c)?'':'disabled'} class="${live&&!WHOT.legal(W,c)?'dim':''}">${WHOT.face(c)}</button>`).join('')}</div>${live?`<button class="${can?'':'pri'}" data-wk="mk">${W.pick?`Pick ${W.pick}`:'Go to market'}</button>`:''}`)
   +`<p class="wn">${hand.length===1?'Last card!':`You have ${hand.length} cards`}</p>`}

document.addEventListener('wipe',wipe);
document.addEventListener('view',e=>{if(stage()){if(ready)claim();}if(host&&e.detail!=='join'){whereNow(e.detail);pushI()}if(e.detail==='join')hello();show()});
document.addEventListener('net',e=>{netMsg=e.detail?'Phones can join':'Connection lost. Reconnecting…';show()});
connect();
}
