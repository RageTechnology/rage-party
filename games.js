// Team games. The master screen owns every game: phones only send requests (through room presence),
// the master checks them against the rules and writes the result to db, which phones read.
{
const $=i=>document.getElementById(i),{G,other,TEAM}=ENG,KEY='rage-games-1',ME='rage-player-1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>(b%36).toString(36)).join('');
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const mine=rid(),blank=()=>({round:1,score:{R:0,G:0},quiz:null,deb:{topic:'',yes:'R',used:[]},host:'',at:0});
let S=blank(),T={},db=null,room=null,host=false,peers=[],focus=null,sel=null,ready=false,seen={},ans={},netMsg='Connecting phones…';
const view=()=>document.body.dataset.v;

/* ---------- sync ---------- */
const queue={},busy={};
async function flush(id){if(busy[id]||!(id in queue)||!db)return;busy[id]=true;const j=queue[id];delete queue[id];
  try{const d=db.doc('live/'+id);await(j===null?d.delete():d.set({j,at:Date.now()}));if(netMsg.startsWith('Phones can’t'))net()}
  catch(e){if(!(id in queue))queue[id]=j;netMsg='Phones can’t see updates right now. Retrying…';show();setTimeout(()=>{busy[id]=false;flush(id)},2500);return}
  busy[id]=false;flush(id)}
function push(id,obj){keep(KEY,{S,T});if(db){queue[id]=obj?JSON.stringify(obj):null;flush(id)}}
const pushS=()=>{S.at=Date.now();push('state',S)},pushT=t=>push('t-'+t.id,t);
function claim(){if(host||view()!=='games')return;host=true;S.host=mine;pushS();Object.values(T).forEach(pushT);readPeers();show()}
function absorb(docs){const t={};let s=null;for(const d of docs){let v;try{v=JSON.parse(d.data().j)}catch{continue}if(!v)continue;if(d.id==='state')s=v;else if(d.id.startsWith('t-')&&G[v.type])t[v.id]=v}
  if(host){if(s&&s.host!==mine&&s.at>S.at){host=false;stopQuiz()}else return}
  if(s)S={...blank(),...s};T=t;show()}
function net(){netMsg=room&&db?'Phones can join':'Phones can’t connect here. Play on this screen.'}

async function connect(){
  const old=load(KEY);if(old?.S){S={...blank(),...old.S,host:''};T=old.T||{}}
  show();
  const use=n=>{try{return window.claude?.use?Promise.resolve(window.claude.use(n)).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}};
  use('user').then(async u=>{let own=true;try{own=u?await u.isOwner():true}catch{}if(own===false&&view()!=='join')PARTY.show('join')});
  use('room').then(r=>{room=r;net();if(r){r.onPeers(c=>{peers=c.peers;host?readPeers():0;show()},()=>{room=null;net();show()});hello()}show()});
  const go=()=>{if(!ready){ready=true;claim();show()}},timer=setTimeout(go,10000);
  use('db').then(async d=>{db=d;net();
    if(d){try{const q=await d.collection('live').get();
        if(host){Object.keys(T).forEach(i=>pushT(T[i]));q.docs.forEach(x=>{if(x.id!=='state'&&!T[x.id.slice(2)])push(x.id,null)});pushS()}
        else{let s=null;q.docs.forEach(x=>{if(x.id==='state')try{s=JSON.parse(x.data().j)}catch{}});if(view()==='join'||s&&s.at>=S.at)absorb(q.docs)}
      }catch{}
      d.collection('live').onSnapshot(q=>absorb(q.docs),()=>{db=null;net();show()})}
    clearTimeout(timer);go();show()});
}

/* ---------- master: what players asked for ---------- */
function readPeers(){if(!host)return;for(const p of peers){const q=p.presence||{},a=q.a;if(typeof q.pid!=='string'||!TEAM[q.team]||!a||!(a.n>(seen[q.pid]||0)))continue;seen[q.pid]=a.n;
  const who={pid:q.pid.slice(0,20),name:String(q.name||'Player').slice(0,24)},t=T[a.t];
  if(a.k==='sit'&&t&&t.status!=='done'&&!t.seats[q.team]&&!Object.values(T).some(x=>x.status!=='done'&&x.seats[q.team]?.pid===who.pid)){t.seats[q.team]=who;begin(t)}
  else if(a.k==='up'&&t&&t.status!=='done'&&t.seats[q.team]?.pid===who.pid){t.seats[q.team]=null;t.v++;pushT(t)}
  else if(a.k==='mv'&&t&&a.v===t.v&&t.seats[q.team]?.pid===who.pid)act(t,q.team,String(a.m));
  else if(a.k==='ans'&&S.quiz?.phase==='ask'&&a.q===S.quiz.id+S.quiz.i&&a.m>=0&&a.m<4)ans[who.pid]={team:q.team,m:+a.m}}}
function begin(t){t.v++;if(t.seats.R&&t.seats.G&&t.status==='open')t.status='play';pushT(t);show()}
function act(t,team,m){const g=G[t.type];if(t.status!=='play'||g.turn(t.st)!==team||!g.moves(t.st).includes(m))return;
  t.st=g.apply(t.st,m);t.v++;PARTY.play('tick');const o=g.over(t.st);if(o)finish(t,o.w,o.why);else pushT(t);show()}
function finish(t,w,why){if(t.status==='done')return;t.status='done';t.v++;t.res={w,why};if(w)S.score[w]+=3;else{S.score.R++;S.score.G++}pushT(t);pushS();PARTY.play('win');show()}
function open(type){const t={id:rid(),type,status:'open',v:1,n:Date.now(),seats:{R:null,G:null},st:G[type].init(crypto.getRandomValues(new Uint8Array(1))[0]%2?'R':'G')};T[t.id]=t;focus=t.id;sel=null;pushT(t);show()}

/* ---------- quiz ---------- */
let qt,left=0;const stopQuiz=()=>clearInterval(qt);
function ask(i){const q=S.quiz;q.i=i;q.phase='ask';ans={};left=20;pushS();stopQuiz();show();qt=setInterval(()=>{if(--left<=0)reveal();else show()},1000)}
function newQuiz(){const a=[...QUIZ.keys()];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}S.quiz={id:rid(),qs:a.slice(0,10),i:0,phase:'ask',pts:{R:0,G:0},hit:null};focus='quiz';ask(0)}
function reveal(){stopQuiz();const q=S.quiz,right=QUIZ[q.qs[q.i]][2],h={R:[0,0],G:[0,0]};for(const a of Object.values(ans)){h[a.team][1]++;if(a.m===right)h[a.team][0]++}
  q.hit=h;q.phase='show';const r=h.R[1]?h.R[0]/h.R[1]:0,g=h.G[1]?h.G[0]/h.G[1]:0;if(r&&r>=g)q.pts.R++;if(g&&g>=r)q.pts.G++;pushS();PARTY.play('win');show()}
function endQuiz(){const q=S.quiz,{R,G:g}=q.pts;q.phase='end';if(R>g)S.score.R+=3;else if(g>R)S.score.G+=3;else{S.score.R++;S.score.G++}pushS();PARTY.play('win');show()}

/* ---------- drawing ---------- */
const chip=(t,n)=>`<span class="chip ${t}">${esc(n)}</span>`;
const result=t=>t.res.w?`${TEAM[t.res.w]} wins`:'It’s a draw';
const status=t=>t.status==='done'?`${result(t)}. ${t.res.why}`:t.status==='open'?'Waiting for players':`${t.seats[G[t.type].turn(t.st)]?.name||TEAM[G[t.type].turn(t.st)]+' team'} to play`;
const setHTML=(e,h)=>{if(e._h!==h){e._h=h;e.innerHTML=h}};
function show(){const v=view();if(v==='games')master();else if(v==='join')player()}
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
   +Object.entries(G).map(([k,g])=>`<article class="gc"><h2>${g.name}</h2><p>${g.rule}</p><button data-new="${k}">Start ${g.name.toLowerCase()}</button></article>`).join('')
   +`<article class="gc"><h2>Naija quiz</h2><p>10 questions. Everyone answers on their phone and the team with the better score takes the point.</p><button data-new="quiz">${S.quiz&&S.quiz.phase!=='end'?'Continue the quiz':'Start the quiz'}</button></article>`+list.filter(t=>t.status==='done').map(row).join(''));
  const t=T[focus],on=focus==='quiz'&&S.quiz||t;if(!on)focus=null;$('focus').hidden=!on;document.querySelector('.lobby').hidden=!!on;document.querySelector('.lobby').style.display=on?'none':'';
  if(on)setHTML($('focus'),t?table(t):quiz());
  const d=S.deb;$('dh').textContent=d.topic?'The motion':'Round 2';$('dt').textContent=d.topic||'Draw a topic to start the debate';
  setHTML($('ds'),d.topic?chip(d.yes,TEAM[d.yes]+' argues for')+chip(other(d.yes),TEAM[other(d.yes)]+' argues against'):'');$('dswap').disabled=!d.topic;
}
function table(t){const g=G[t.type],turn=g.turn(t.st),live=host&&t.status==='play'&&t.seats[turn]?.local,o={live,sel:live?(g.force?.(t.st)??sel):null,me:t.seats.R?.local&&!t.seats.G?.local?'R':t.seats.G?.local&&!t.seats.R?.local?'G':null};
  const seat=k=>`<div class="seat ${k} ${t.status==='play'&&turn===k?'on':''}"><span>${esc(t.seats[k]?.name||TEAM[k]+' seat is open')}</span>${t.status==='done'?'':t.seats[k]?`<button data-free="${k}">Free seat</button>`:`<button data-local="${k}">Play here</button>`}</div>`;
  return`<div class="stage" style="--ar:${t.type==='ayo'?2.6:t.type==='four'?1.15:t.type==='ludo'?.86:1}">${g.svg(t.st,o)}</div><div class="panel"><h2>${g.name}</h2>${seat('R')}${seat('G')}<p class="say">${esc(status(t))}${t.status==='play'&&g.note(t.st)?'. '+esc(g.note(t.st)):''}</p><p>${g.rule}</p>
  ${t.status==='done'?`<button data-again="${t.type}">Play again</button><button data-del="1">Clear this match</button>`:`<div class="row"><button class="wr" data-end="R">Red wins</button><button data-end="D">Draw</button><button class="wg" data-end="G">Green wins</button></div><p>Use these only to end a match early.</p><button data-del="1">Cancel match</button>`}<button data-back="1">Back to all games</button></div>`}
function quiz(){const q=S.quiz,[t,op,ok]=QUIZ[q.qs[q.i]],n=Object.keys(ans).length;
  if(q.phase==='end')return`<div class="quiz"><div class="big">${q.pts.R===q.pts.G?'The quiz is a draw':(q.pts.R>q.pts.G?'Red':'Green')+' wins the quiz'}</div><div class="sides">${chip('R','Red '+q.pts.R)}${chip('G','Green '+q.pts.G)}</div><div class="row"><button class="pri" data-q="new">New quiz</button><button data-back="1">Back to all games</button></div></div>`;
  const h=q.hit;return`<div class="quiz"><p>Question ${q.i+1} of ${q.qs.length}</p><div class="big">${esc(t)}</div><div class="opts">${op.map((x,i)=>`<div class="opt ${q.phase==='show'?i===ok?'ok':'no':''}">${'ABCD'[i]}. ${esc(x)}</div>`).join('')}</div>
  <p>${q.phase==='ask'?`${left} seconds left, ${n} answer${n===1?'':'s'} in`:`Red ${h.R[0]} of ${h.R[1]} right, Green ${h.G[0]} of ${h.G[1]} right`}</p><div class="sides">${chip('R','Red '+q.pts.R)}${chip('G','Green '+q.pts.G)}</div>
  <div class="row">${q.phase==='ask'?'<button class="pri" data-q="show">Show the answer</button>':`<button class="wr" data-q="R">Point to Red</button><button class="wg" data-q="G">Point to Green</button><button class="pri" data-q="next">${q.i+1<q.qs.length?'Next question':'Finish the quiz'}</button>`}<button data-back="1">Back to all games</button></div></div>`}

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
    delete d.a;b.textContent='Reset games';stopQuiz();halt();tl=len;clock();Object.keys(T).forEach(i=>push('t-'+i,null));T={};focus=null;S={...blank(),host:mine};pushS()}
  else if(d.round){S.round=+d.round;pushS()}
  else if(d.new==='quiz'){if(S.quiz&&S.quiz.phase!=='end'){focus='quiz';if(S.quiz.phase==='ask'&&!left)return ask(S.quiz.i)}else return newQuiz()}
  else if(d.new||d.again)return open(d.new||d.again);
  else if(d.q){const q=S.quiz;if(d.q==='show')reveal();else if(d.q==='new')newQuiz();else if(d.q==='next')q.i+1<q.qs.length?ask(q.i+1):endQuiz();else{q.pts[d.q]++;pushS()}}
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
let me=load(ME),sent=null,closed=new Set,picked=null;
if(!me?.pid)me={pid:rid(),name:'',team:''};
function hello(a){if(room&&me.team&&view()==='join')room.presence({pid:me.pid,name:me.name,team:me.team,...(a?{a}:{})}).catch(()=>{sent=null;$('jm').textContent='That did not send. Try again.';show()})}
const send=a=>{hello({n:Date.now(),...a})};
$('jf').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();const n=$('jn').value.trim();if(!n){$('jm').textContent='Type your name first.';$('jn').focus();return}me={...me,name:n,team:b.value};keep(ME,me);hello();show()});
$('jf').onsubmit=e=>e.preventDefault();
function player(){
  if(!$('jn').value&&me.name&&document.activeElement!==$('jn'))$('jn').value=me.name;
  $('jf').hidden=!!me.team;$('pl').hidden=!me.team;if(!me.team)return;
  const my=Object.values(T).sort((a,b)=>b.n-a.n).find(t=>t.seats[me.team]?.pid===me.pid&&!closed.has(t.id)),q=S.quiz;let h=`<div class="me ${me.team}"><span>${esc(me.name)}, ${TEAM[me.team]} team</span><button data-k="team">Change</button></div>`;
  if(!db||!room)h+=`<div class="it"><h2>${ready?'Not connected':'Connecting…'}</h2>${ready?'<p>Check your internet, then scan the code on the big screen again.</p>':''}</div>`;
  else{if(S.round===2)h+=`<div class="it"><h2>${S.deb.topic?esc(S.deb.topic):'Debate time'}</h2><p>${S.deb.topic?`Your team argues <b>${S.deb.yes===me.team?'for':'against'}</b> this.`:'Look at the big screen for the topic.'}</p></div>`;
   if(q&&q.phase!=='end'&&S.round===1){const k=q.id+q.i,[x,op,ok]=QUIZ[q.qs[q.i]];h+=`<div class="it"><h2>${esc(x)}</h2>${q.phase==='show'?`<p>${picked?.k===k?picked.m===ok?'You got it!':'Not this time.':'No answer sent.'} The answer is ${esc(op[ok])}.</p>`:''}</div>`+(q.phase==='ask'?op.map((o,i)=>`<button class="opt" data-ans="${i}" aria-pressed="${picked?.k===k&&picked.m===i}">${'ABCD'[i]}. ${esc(o)}</button>`).join(''):'')}
   if(my){const g=G[my.type],turn=g.turn(my.st),live=my.status==='play'&&turn===me.team&&sent!==my.id+my.v;
    h+=`<div class="it"><h2>${g.name}</h2><p class="say">${my.status==='done'?esc(status(my)):my.status==='open'?'Waiting for the other team':sent===my.id+my.v?'Sending your move…':turn===me.team?'Your turn':'Waiting for '+esc(my.seats[turn]?.name||TEAM[turn])}${my.status==='play'&&g.note(my.st)?'. '+esc(g.note(my.st)):''}</p>${g.svg(my.st,{live,sel:live?(g.force?.(my.st)??sel):null,me:me.team})}<p>${g.rule}</p><button data-k="${my.status==='done'?'close':'up'}" data-t="${my.id}">${my.status==='done'?'Back to games':'Leave this seat'}</button></div>`}
   else{const l=Object.values(T).filter(t=>t.status!=='done').sort((a,b)=>b.n-a.n);
    h+=l.map(t=>`<div class="it"><h2>${G[t.type].name}</h2><div class="vs">${['R','G'].map(k=>chip(k,t.seats[k]?.name||'Open seat')).join('')}</div>${t.seats[me.team]?'<p>Your team’s seat is taken.</p>':`<button class="w${me.team.toLowerCase()}" data-k="sit" data-t="${t.id}">Play for ${TEAM[me.team]}</button>`}</div>`).join('')||(S.round===1&&!(q&&q.phase!=='end')?'<div class="it"><h2>You’re in!</h2><p>Games show up here when the host starts one.</p></div>':'')}}
  setHTML($('pl'),h)}
$('pl').addEventListener('click',e=>{const b=e.target.closest('button,[data-c]');if(!b)return;const d=b.dataset;
  if(d.k==='team'){me.team='';keep(ME,me)}
  else if(d.k==='close')closed.add(d.t);
  else if(d.k==='sit'||d.k==='up'){sel=null;send({k:d.k,t:d.t})}
  else if(d.ans!=null){const q=S.quiz;picked={k:q.id+q.i,m:+d.ans};send({k:'ans',q:picked.k,m:picked.m})}
  else if(d.c!=null){const t=Object.values(T).sort((a,b)=>b.n-a.n).find(t=>t.seats[me.team]?.pid===me.pid&&!closed.has(t.id));
    if(t&&t.status==='play'&&G[t.type].turn(t.st)===me.team&&sent!==t.id+t.v)tap(t,me.team,d.c,m=>{const k=sent=t.id+t.v;send({k:'mv',t:t.id,v:t.v,m});setTimeout(()=>{if(sent===k){sent=null;show()}},6000);show()})}
  show()});

document.addEventListener('view',e=>{if(e.detail==='games'&&ready)claim();if(e.detail==='join')hello();show()});
document.addEventListener('net',e=>{netMsg=e.detail?'Phones can join':'Connection lost. Reconnecting…';show()});
connect();
}
