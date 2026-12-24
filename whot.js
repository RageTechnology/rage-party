// Whot, Nigerian rules. Pure functions on a plain state, so the rules can be tested without a page.
// Cards are a shape letter and a number: c circle, t triangle, x cross, s square, r star; w20 is the wild card.
{
const SUIT={c:[1,2,3,4,5,7,8,10,11,12,13,14],t:[1,2,3,4,5,7,8,10,11,12,13,14],x:[1,2,3,5,7,10,11,13,14],s:[1,2,3,5,7,10,11,13,14],r:[1,2,3,4,5,7,8]};
const NAME={c:'circle',t:'triangle',x:'cross',s:'square',r:'star',w:'Whot'},num=c=>+c.slice(1),sh=c=>c[0];
const rnd=n=>{const a=new Uint32Array(1),m=Math.floor(2**32/n)*n;do crypto.getRandomValues(a);while(a[0]>=m);return a[0]%n};
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const one=()=>[...Object.entries(SUIT).flatMap(([k,v])=>v.map(n=>k+n)),...Array(5).fill('w20')];
const top=w=>w.pile.at(-1),up=w=>w.pl[w.t];
function deal(pl,n){const decks=Math.max(1,Math.ceil((pl.length*n+24)/54)),deck=mix(Array.from({length:decks},one).flat());
  const w={v:1,phase:'play',pl:pl.map(p=>({...p,h:deck.splice(0,n)})),t:rnd(pl.length),pile:[],deck,need:null,pick:0,pk:0,log:'',big:'',win:null};
  // open with a plain card, so nobody is punished before the first turn
  w.pile.push(deck.splice(deck.findIndex(c=>[3,4,7,10,11,12,13].includes(num(c))),1)[0]);w.log=`${up(w).name} plays first`;return w}
const legal=(w,c)=>w.pick?num(c)===w.pk:sh(c)==='w'||(w.need?sh(c)===w.need:sh(c)===sh(top(w))||num(c)===num(top(w)));
const step=(w,k=1)=>{w.t=(w.t+k)%w.pl.length};
function take(w,p,n){let k=0;while(k<n){if(!w.deck.length){if(w.pile.length<2)break;w.deck=mix(w.pile.splice(0,w.pile.length-1))}p.h.push(w.deck.pop());k++}return k}
function play(w,id,c,call){const p=up(w);if(w.phase!=='play'||p.id!==id||!p.h.includes(c)||!legal(w,c)||sh(c)==='w'&&!SUIT[call])return false;
  p.h.splice(p.h.indexOf(c),1);w.pile.push(c);w.need=null;w.v++;const n=num(c);w.big='';
  if(!p.h.length){w.phase='end';w.win=p.id;w.pick=0;w.big='Check up!';w.log=`${p.name} has finished!`;return true}
  if(n===1){w.big='Hold on!';w.log=`${p.name} plays again`}
  else if(n===2||n===5){w.pick+=n===2?2:3;w.pk=n;step(w);w.big=`Pick ${w.pick}!`;w.log=`${up(w).name} must pick ${w.pick}, or defend with another ${n}`}
  else if(n===8){const s=w.pl[(w.t+1)%w.pl.length];step(w,2);w.big='Suspension!';w.log=`${s.name} misses a turn`}
  else if(n===14){w.pl.forEach(q=>{if(q!==p)take(w,q,1)});w.big='General market!';w.log=`Everyone else picks one. ${p.name} plays again`}
  else if(n===20){w.need=call;step(w);w.big=`I need ${NAME[call]}!`;w.log=`${p.name} called ${NAME[call]}`}
  else{step(w);w.log=`${p.name} played ${NAME[sh(c)]} ${n}`}
  if(p.h.length===1){w.log+=`. ${p.name}: last card!`;w.last=p.id}else w.last=null;return true}
function draw(w,id){const p=up(w);if(w.phase!=='play'||p.id!==id)return false;const k=take(w,p,w.pick||1);w.log=`${p.name} went to market and picked ${k}`;w.big='';w.last=null;w.pick=w.pk=0;w.v++;step(w);return true}
function leave(w,id){const i=w.pl.findIndex(p=>p.id===id);if(i<0||w.phase!=='play')return false;const[p]=w.pl.splice(i,1);w.deck=mix([...w.deck,...p.h]);if(i<w.t)w.t--;else if(i===w.t){w.pick=w.pk=0}w.t%=w.pl.length;w.log=`${p.name} left the game`;w.big='';w.v++;
  if(w.pl.length===1){w.phase='end';w.win=w.pl[0].id}return true}
// another window took over: it knows every hand and the size of the market, so deal it a fresh market of the same size
function rebuild(w){const out=[...w.pl.flatMap(p=>p.h),top(w)],a=Array.from({length:Math.ceil((out.length+w.market)/54)+1},one).flat();out.forEach(c=>a.splice(a.indexOf(c),1));return mix(a).slice(0,w.market)}
// stars count double, as on the real score sheet
const pts=h=>h.reduce((a,c)=>a+num(c)*(sh(c)==='r'?2:1),0);
const rank=w=>{const a=w.pl.map(p=>({id:p.id,name:p.name,team:p.team,left:p.h.length,pts:p.id===w.win?0:pts(p.h)})).sort((x,y)=>(y.id===w.win)-(x.id===w.win)||x.pts-y.pts);return a.map(p=>({...p,rank:p.id===w.win?1:1+a.filter(q=>q.id===w.win||q.pts<p.pts).length}))};
/* drawing */
const RED='#b30d16',P={c:'<circle r="13"/>',t:'<path d="M0-14L14.500 11.500H-14.500Z"/>',x:'<path d="M-5-14H5V-5H14V5H5V14H-5V5H-14V-5H-5Z"/>',s:'<path d="M-12-12H12V12H-12Z"/>',r:'<path d="M0-15.500L4-5.200L15-4.800L6.400 2L9.500 12.700L0 6.500L-9.500 12.700L-6.400 2L-15-4.800L-4-5.200Z"/>'};
const shape=(k,z=32)=>`<svg viewBox="-17 -17 34 34" width="${z}" height="${z}" fill="currentColor" aria-hidden="true">${P[k]}</svg>`;
const corner=(c)=>`<g transform="translate(10 15)" fill="${RED}"><text text-anchor="middle" font-size="13" font-weight="700" font-family="Barlow,Arial">${num(c)}</text>${sh(c)==='w'?'':`<g transform="translate(0 8.500) scale(.27)">${P[sh(c)]}</g>`}</g>`;
const face=c=>`<svg class="wc" viewBox="0 0 64 94" role="img" aria-label="${sh(c)==='w'?'Whot 20':NAME[sh(c)]+' '+num(c)}"><rect x="1" y="1" width="62" height="92" rx="7" fill="#fffdf8" stroke="#0a0f1c" stroke-width="1.2"/>${sh(c)==='w'?`<g fill="${RED}"><rect x="8" y="28" width="48" height="38" rx="5"/><text x="32" y="53" text-anchor="middle" font-size="17" font-weight="700" font-family="Barlow,Arial" fill="#fff">Whot</text></g>`:`<g transform="translate(32 47) scale(1.18)" fill="${RED}">${P[sh(c)]}</g>`}${corner(c)}<g transform="rotate(180 32 47)">${corner(c)}</g></svg>`;
const back='<svg class="wc" viewBox="0 0 64 94" aria-hidden="true"><rect x="1" y="1" width="62" height="92" rx="7" fill="#b30d16" stroke="#fff" stroke-width="2"/><rect x="7" y="7" width="50" height="80" rx="4" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/><g fill="#fff" opacity=".9"><circle cx="32" cy="24" r="6"/><path d="M32 38l8 13H24z"/><path d="M25 59h14v14H25z"/></g></svg>';
window.WHOT={rebuild,deal,legal,play,draw,leave,rank,face,back,shape,NAME,one,top,up};
}
