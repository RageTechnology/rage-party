// Live link for the self-hosted copy: no accounts. Messages travel over free public MQTT relays.
// All relays are used at once, so the party carries on if some are down. Two of them use port 443, which strict Wi-Fi allows.
// It offers the same three calls games.js uses inside claude.ai: db (master writes, phones read), room (phones ask), user.
{
const BROKERS=window.BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt','wss://public:public@public.cloud.shiftr.io:443'];
const m=location.hash.match(/^#join-([a-z0-9]{8})$/),player=location.hash.startsWith('#join'),AB='abcdefghjkmnpqrstuvwxyz23456789';
const rand=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>AB[b%AB.length]).join('');
let code=m?.[1];if(!player){try{code=localStorage.getItem('rage-room')}catch{}if(!code){code=rand(8);try{localStorage.setItem('rage-room',code)}catch{}}}
const base='rage-party-26/'+code,me=rand(12),cls=[],docs={},subs=[],ph=[],peers={};
let lead=false,mine=null,up=false,open,asked=0;const ready=new Promise(f=>open=f);
const say=(t,o)=>{const s=JSON.stringify({...o,from:me});cls.forEach(c=>c.connected&&c.publish(base+'/'+t,s,{qos:1}))};
const live=()=>cls.some(c=>c.connected);
const snap=()=>({docs:Object.entries(docs).map(([id,v])=>({id,data:()=>v}))}),tell=()=>subs.forEach(f=>f(snap()));
const list=()=>[...(mine?[{peer:me,presence:mine}]:[]),...Object.entries(peers).map(([peer,p])=>({peer,presence:p.d}))],crowd=()=>ph.forEach(f=>f({peers:list()}));
const idx=()=>say('i',{ids:Object.fromEntries(Object.entries(docs).map(([k,v])=>[k,v.r]))});
let due=null;const all=()=>{due??=setTimeout(()=>{due=null;sendAll()},300)};
const sendAll=()=>{Object.entries(docs).forEach(([id,v])=>say('s',{id,v}));idx()};
function put(id,v){lead=true;if(v){docs[id]={...v,r:Math.max(Date.now(),(docs[id]?.r||0)+1)};say('s',{id,v:docs[id]})}else{delete docs[id];idx()}setTimeout(tell)}
function hear(topic,raw){let o;try{o=JSON.parse(raw)}catch{return}if(!o||o.from===me)return;const k=topic.slice(base.length+1);
  if(k==='s'&&o.id&&typeof o.v?.j==='string'){if(docs[o.id]?.r>=o.v.r)return;if(!player)lead=false;docs[o.id]=o.v;tell()}
  else if(k==='i'&&o.ids&&!lead){let gone=false,miss=false;for(const id in docs)if(!(id in o.ids)){delete docs[id];gone=true}
    for(const id in o.ids)if(!(docs[id]?.r>=o.ids[id]))miss=true;if(gone)tell();if(miss&&Date.now()-asked>1500){asked=Date.now();say('h',{})}}
  else if(k==='h'&&lead)all();
  else if(k==='p'&&!player&&o.d&&typeof o.d==='object'){const old=peers[o.from];if(old&&o.n<old.n)return;peers[o.from]={d:o.d,n:o.n,t:Date.now()};if(!old||old.n!==o.n)crowd()}}
let pn=0;const hello=()=>{if(player&&mine)say('p',{d:mine,n:pn})};
function mark(){const v=live();if(v)open();if(v!==up){up=v;document.dispatchEvent(new CustomEvent('net',{detail:v}))}}
if(code&&window.mqtt&&location.protocol!=='file:')for(const u of BROKERS){const c=mqtt.connect(u,{clientId:'rage-'+me,reconnectPeriod:2500,connectTimeout:9000,keepalive:30,clean:true});cls.push(c);
  c.on('connect',()=>{c.subscribe(player?[base+'/s',base+'/i']:[base+'/s',base+'/i',base+'/h',base+'/p'],{qos:1},()=>{mark();if(player){say('h',{});hello()}else if(lead)all()})});
  c.on('message',(t,b)=>hear(t,b.toString()));c.on('close',mark);c.on('error',()=>{})}
setInterval(()=>{if(player)hello();else{if(lead)idx();const t=Date.now()-45000;let cut=false;for(const k in peers)if(peers[k].t<t){delete peers[k];cut=true}if(cut)crowd()}},8000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&player){say('h',{});hello()}});
const db={doc:p=>({set:async v=>put(p.split('/')[1],v),delete:async()=>put(p.split('/')[1],null)}),collection:()=>({get:async()=>snap(),onSnapshot:f=>{subs.push(f);setTimeout(()=>f(snap()))}})};
const room={presence:async o=>{mine={...mine,...o};pn=Date.now();hello()},onPeers:f=>{ph.push(f);setTimeout(crowd)}};
window.HOSTED=true;
window.claude={use:n=>n==='user'?Promise.resolve({isOwner:async()=>!player}):ready.then(()=>({db,room})[n]||null)};
// the join box: a QR code for wherever this copy is hosted
const url=location.href.split('#')[0]+'#join-'+code,off=location.protocol==='file:';let src='';if(!off){const q=qrcode(0,'M');q.addData(url);q.make();src=q.createDataURL(8,24)}
document.querySelectorAll('.joinbox').forEach(box=>{const p=box.querySelector('p');
  if(off){box.querySelector('img').remove();p.textContent='Phones can’t reach this copy yet. Put the folder online first, then open its web link.'}
  else{box.querySelector('img').src=src;p.textContent='Scan the code, type your name and choose your team. No account needed.'}});
}
