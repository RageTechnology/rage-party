// Rules and drawings for each board game. States are plain JSON; teams are 'R' and 'G'.
// Each game: init(first), turn(s), moves(s) -> strings, apply(s,m) -> new s, over(s) -> null | {w,why}, svg(s,o).
// o = {me: team at the bottom, sel: chosen square, live: show what can be played}
{
const other=t=>t==='R'?'G':'R',TEAM={R:'Red',G:'Green'},COL={R:'#cf1019',G:'#12824a'};
const L='#e4e7ec',D='#46526b',HI='#f2b92c';
const copy=s=>JSON.parse(JSON.stringify(s));
const die=()=>{const a=new Uint8Array(1);do crypto.getRandomValues(a);while(a[0]>=252);return a[0]%6+1};
const wrap=(w,h,b)=>`<svg class="bd" viewBox="0 0 ${w} ${h}" style="aspect-ratio:${w}/${h}">${b}</svg>`;
// Green discs carry an inner ring so the teams differ by shape as well as colour.
const disc=(x,y,r,t,extra='')=>`<g pointer-events="none"><circle cx="${x}" cy="${y+r*.1}" r="${r}" fill="#0a0f1c" opacity=".5"/><circle cx="${x}" cy="${y}" r="${r}" fill="${COL[t]}" stroke="#fff" stroke-width="${r*.12}"/>${t==='G'?`<circle cx="${x}" cy="${y}" r="${r*.55}" fill="none" stroke="#fff" stroke-width="${r*.13}"/>`:''}${extra}</g>`;
const targets=(ms,sel)=>new Set(ms.filter(m=>m.startsWith(sel+'-')).map(m=>m.split('-')[1]));

/* ---------- chess: rules by chess.js ---------- */
const P={p:'<circle cx="22.5" cy="14" r="6"/><path d="M17 20h11l-2 5 4 11H15l4-11z"/>',r:'<path d="M12 7h5v4h3V7h5v4h3V7h5v9l-4 3v17H16V19l-4-3z"/>',
n:'<path d="M13 36c0-10 9-12 9-18l-8 5-4-4 8-9 1-5 4 4c9 2 12 11 9 27z"/>',b:'<circle cx="22.5" cy="6" r="2.6"/><path d="M22.5 9c8 6 9 13 4 18l3 9h-14l3-9c-5-5-4-12 4-18z"/>',
q:'<path d="M8 11l7 9 1-13 6.500 12L29 7l1 13 7-9-5 25H13z"/><circle cx="8" cy="10" r="2.2"/><circle cx="37" cy="10" r="2.2"/><circle cx="16" cy="6.500" r="2.2"/><circle cx="29" cy="6.500" r="2.2"/>',
k:'<path d="M21 3h3v3h3v3h-3v4h-3V9h-3V6h3zM11 17c5-5 9-3 11.500 1 2.500-4 6.500-6 11.500-1 3 6-2 10-4 19H15c-2-9-7-13-4-19z"/>'};
const chess={name:'Chess',rule:'Standard chess. A pawn that reaches the end becomes a queen.',
 init:f=>({fen:new Chess().fen(),w:f,last:''}),
 turn:s=>s.fen.split(' ')[1]==='w'?s.w:other(s.w),
 moves:s=>[...new Set(new Chess(s.fen).moves({verbose:true}).map(m=>m.from+'-'+m.to))],
 apply(s,m){const c=new Chess(s.fen),[from,to]=m.split('-');c.move({from,to,promotion:'q'});return{...s,fen:c.fen(),last:m}},
 over(s){const c=new Chess(s.fen);return c.in_checkmate()?{w:other(this.turn(s)),why:'Checkmate'}:c.in_stalemate()?{w:null,why:'Stalemate'}:c.in_draw()?{w:null,why:'Drawn position'}:null},
 note(s){return new Chess(s.fen).in_check()?'Check!':''},
 svg(s,o){const c=new Chess(s.fen),b=c.board(),flip=o.me&&o.me!==s.w,go=o.live&&o.sel?targets(this.moves(s),o.sel):new Set;let h='';
  for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=flip?7-f:f,y=flip?7-r:r,q='abcdefgh'[f]+(8-r),p=b[r][f],on=o.sel===q||s.last.split('-').includes(q);
   h+=`<rect data-c="${q}" x="${x}" y="${y}" width="1" height="1" fill="${(r+f)%2?D:L}"/>`;
   if(on)h+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${HI}" opacity="${o.sel===q?.75:.35}" pointer-events="none"/>`;
   if(p){const t=p.color==='w'?s.w:other(s.w);h+=`<g transform="translate(${x+.03} ${y+.03}) scale(.0209)" fill="${COL[t]}" stroke="#fff" stroke-width="1.7" stroke-linejoin="round" pointer-events="none">${P[p.type]}<path d="M10 36h25v5H10z"/></g>`}
   if(go.has(q))h+=`<circle cx="${x+.5}" cy="${y+.5}" r="${p?.44:.16}" fill="${p?'none':HI}" stroke="${HI}" stroke-width=".09" pointer-events="none"/>`}
  return wrap(8,8,h)}};

/* ---------- draughts: 10 x 10, flying kings, capture is compulsory ---------- */
const DIR=[[-1,-1],[-1,1],[1,-1],[1,1]],up=p=>p.toUpperCase();
const inb=(r,c)=>r>=0&&c>=0&&r<10&&c<10;
function hops(b,i){const p=b[i],t=up(p),king=p===t,r=i/10|0,c=i%10,out=[];
 for(const[dr,dc]of DIR){let k=1;if(king)while(inb(r+dr*k,c+dc*k)&&!b[(r+dr*k)*10+c+dc*k])k++;
  const a=r+dr*k,e=c+dc*k;if(!inb(a,e)||!b[a*10+e]||up(b[a*10+e])===t)continue;
  for(let j=1;inb(a+dr*j,e+dc*j)&&!b[(a+dr*j)*10+e+dc*j];j++){out.push([(a+dr*j)*10+e+dc*j,a*10+e]);if(!king)break}}
 return out}
function steps(b,i){const p=b[i],t=up(p),king=p===t,r=i/10|0,c=i%10,out=[];
 for(const[dr,dc]of DIR){if(!king&&dr!==(t==='R'?-1:1))continue;
  for(let k=1;inb(r+dr*k,c+dc*k)&&!b[(r+dr*k)*10+c+dc*k];k++){out.push((r+dr*k)*10+c+dc*k);if(!king)break}}
 return out}
const draughts={name:'Draughts',rule:'10 by 10 board. You must capture when you can, men capture backwards too, and kings fly.',
 init:f=>({b:Array.from({length:100},(_,i)=>{const r=i/10|0;return(r+i%10)%2===0?'':r<4?'g':r>5?'r':''}),t:f,c:null,n:0,last:''}),
 turn:s=>s.t,
 moves(s){const mine=s.c!==null?[s.c]:s.b.flatMap((p,i)=>p&&up(p)===s.t?[i]:[]);
  const cap=mine.flatMap(i=>hops(s.b,i).map(h=>i+'-'+h[0]));return cap.length||s.c!==null?cap:mine.flatMap(i=>steps(s.b,i).map(j=>i+'-'+j))},
 apply(s0,m){const s=copy(s0),[a,z]=m.split('-').map(Number),h=hops(s.b,a).find(x=>x[0]===z),p=s.b[a];
  s.b[z]=p;s.b[a]='';s.last=m;if(h)s.b[h[1]]='';s.n=h||p!==up(p)?0:s.n+1;
  if(h&&hops(s.b,z).length){s.c=z;return s}
  s.c=null;const r=z/10|0;if(p==='r'&&r===0||p==='g'&&r===9)s.b[z]=up(p);s.t=other(s.t);return s},
 over(s){return!this.moves(s).length?{w:other(s.t),why:s.b.some(p=>p&&up(p)===s.t)?'No moves left':'All pieces captured'}:s.n>=50?{w:null,why:'50 moves without a capture'}:null},
 force:s=>s.c===null?null:String(s.c),
 note(s){return s.c!==null?'Keep jumping!':hopsAny(s)?'Capture is compulsory':''},
 svg(s,o){const flip=o.me==='G',ms=o.live?this.moves(s):[],go=o.sel?targets(ms,o.sel):new Set,can=new Set(ms.map(m=>m.split('-')[0]));let h=`<rect width="10" height="10" fill="${L}"/>`;
  s.b.forEach((p,i)=>{const r=i/10|0,c=i%10;if((r+c)%2===0)return;const x=flip?9-c:c,y=flip?9-r:r,k=String(i);
   h+=`<rect data-c="${i}" x="${x}" y="${y}" width="1" height="1" fill="${D}"/>`;
   if(o.sel===k||s.last.split('-').includes(k))h+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${HI}" opacity="${o.sel===k?.8:.35}" pointer-events="none"/>`;
   if(p)h+=disc(x+.5,y+.5,.38,up(p),p===up(p)?`<path transform="translate(${x+.5} ${y+.5})" d="M-.24.15L-.27-.13L-.12 0L0-.2L.12 0L.27-.13L.24.15Z" fill="${HI}" stroke="#0a0f1c" stroke-width=".03"/>`:'');
   if(p&&can.has(k)&&!o.sel)h+=`<circle cx="${x+.5}" cy="${y+.5}" r=".45" fill="none" stroke="${HI}" stroke-width=".06" pointer-events="none"/>`;
   if(go.has(k))h+=`<circle cx="${x+.5}" cy="${y+.5}" r=".16" fill="${HI}" pointer-events="none"/>`});
  return wrap(10,10,h)}};
const hopsAny=s=>s.b.some((p,i)=>p&&up(p)===s.t&&hops(s.b,i).length);

/* ---------- ludo: two teams, one die ---------- */
const run=(r,c,dr,dc,n)=>Array.from({length:n},(_,i)=>[r+dr*i,c+dc*i]);
const TR=[...run(6,1,0,1,5),...run(5,6,-1,0,6),[0,7],...run(0,8,1,0,6),...run(6,9,0,1,6),[7,14],...run(8,14,0,-1,6),...run(9,8,1,0,6),[14,7],...run(14,6,-1,0,6),...run(8,5,0,-1,6),[7,0],[6,0]];
const SAFE=[0,8,13,21,26,34,39,47],OFF={R:0,G:26},abs=(t,p)=>(p+OFF[t])%52,YARD={R:[[2,2],[2,4],[4,2],[4,4]],G:[[11,11],[11,13],[13,11],[13,13]]};
const where=(t,p,i)=>p<0?YARD[t][i].map(v=>v-.5):p<=50?TR[abs(t,p)]:t==='R'?[7,p-50]:[7,64-p];
const PIP={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const ludo={name:'Ludo',rule:'Roll a 6 to bring a piece out, and a 6 rolls again. Land on a rival to send it home. First team with 2 pieces home wins.',
 init:f=>({t:f,d:null,show:6,R:[-1,-1,-1,-1],G:[-1,-1,-1,-1],msg:''}),turn:s=>s.t,
 can:(s,d)=>[0,1,2,3].filter(i=>{const p=s[s.t][i];return p<0?d===6:p<56&&p+d<=56}).map(String),
 moves(s){return s.d===null?['roll']:this.can(s,s.d)},
 apply(s0,m,roll){const s=copy(s0),t=s.t;
  if(m==='roll'){s.d=s.show=roll||die();s.msg=`${TEAM[t]} rolled ${s.d}`;if(!this.can(s,s.d).length){s.msg+=', no move';s.d=null;s.t=other(t)}return s}
  const i=+m,d=s.d,o=other(t);s[t][i]=s[t][i]<0?0:s[t][i]+d;const p=s[t][i];s.msg='';
  if(p===56)s.msg=`${TEAM[t]} got a piece home`;
  else if(p<=50&&!SAFE.includes(abs(t,p)))s[o]=s[o].map(q=>q>=0&&q<=50&&abs(o,q)===abs(t,p)?(s.msg=`${TEAM[t]} sent a ${TEAM[o]} piece home!`,-1):q);
  s.d=null;if(d!==6)s.t=o;return s},
 over:s=>{for(const t of['R','G'])if(s[t].filter(p=>p===56).length>=2)return{w:t,why:'Two pieces home'};return null},
 note:s=>s.msg,
 svg(s,o){let h='<rect width="15" height="15" fill="#f6f7f9"/>';const box=(x,y,f)=>`<rect x="${x}" y="${y}" width="6" height="6" fill="${f}"/>`;
  h+=box(0,0,COL.R)+box(9,9,COL.G)+box(9,0,'#c3c9d2')+box(0,9,'#c3c9d2');
  for(const[x,y]of[[0,0],[9,9]])h+=`<rect x="${x+1}" y="${y+1}" width="4" height="4" rx=".5" fill="#fff"/>`;
  for(const[x,y]of[[12,3],[3,12]])h+=`<path transform="translate(${x} ${y})" d="M0-2.100L1.200-.6H.7L1.700.9H-1.700L-.7-.6H-1.200ZM-.3.9H.3V1.700H-.3Z" fill="#8d97a6"/>`;
  TR.forEach(([r,c],i)=>{h+=`<rect x="${c}" y="${r}" width="1" height="1" fill="${i===0?COL.R:i===26?COL.G:'#fff'}" stroke="#8d97a6" stroke-width=".05"/>`;
   if(SAFE.includes(i)&&i%26)h+=`<path transform="translate(${c+.5} ${r+.52}) scale(.36)" d="M0-1L.29-.31L1-.25L.45.2L.62.95L0 .55L-.62.95L-.45.2L-1-.25L-.29-.31Z" fill="#c3c9d2"/>`});
  for(let k=1;k<6;k++)h+=`<rect x="${k}" y="7" width="1" height="1" fill="${COL.R}" stroke="#fff" stroke-width=".05"/><rect x="${14-k}" y="7" width="1" height="1" fill="${COL.G}" stroke="#fff" stroke-width=".05"/>`;
  h+=`<path d="M6 6h3L7.500 7.500zM6 9h3L7.500 7.500z" fill="#c3c9d2"/><path d="M6 6v3l1.500-1.500z" fill="${COL.R}"/><path d="M9 6v3L7.500 7.500z" fill="${COL.G}"/>`;
  const ms=o.live&&s.d!==null?this.moves(s):[],at={};
  for(const t of['R','G'])s[t].forEach((p,i)=>{const[r,c]=where(t,p,i),k=p<0?t+i:r+','+c;(at[k]??=[]).push([t,i,r,c])});
  for(const g of Object.values(at))g.forEach(([t,i,r,c],j)=>{const n=g.length,x=c+.5+(n>1?(j%2?.2:-.2):0),y=r+.5+(n>2?(j>1?.2:-.2):0),on=t===s.t&&ms.includes(String(i));
   h+=disc(x,y,n>1?.27:.38,t)+(on?`<circle cx="${x}" cy="${y}" r=".5" fill="none" stroke="${HI}" stroke-width=".14" pointer-events="none"/><circle data-c="${i}" cx="${x}" cy="${y}" r=".62" fill="transparent"/>`:'')});
  return wrap(15,15,h)+this.dice(s,o)},
 dice(s,o){const r=o.live&&s.d===null,pip=PIP[s.show].map(i=>`<circle cx="${10+i%3*10}" cy="${10+(i/3|0)*10}" r="3.6" fill="#0a0f1c"/>`).join('');
  return`<div class="dice"><svg viewBox="0 0 40 40" width="52" height="52"><rect x="1" y="1" width="38" height="38" rx="8" fill="#fff" stroke="${COL[s.t]}" stroke-width="3"/>${pip}</svg>${r?`<button data-c="roll" class="pri">Roll the die</button>`:o.live?'<b>Tap a ringed piece</b>':''}</div>`}};

/* ---------- ayo: 12 pits, capture twos and threes ---------- */
const side=t=>t==='R'?[0,1,2,3,4,5]:[6,7,8,9,10,11],sum=(s,t)=>side(t).reduce((a,i)=>a+s.p[i],0);
function sow(s0,i){const s=copy(s0),t=s.t,foe=side(other(t));let n=s.p[i],j=i;s.p[i]=0;while(n){j=(j+1)%12;if(j===i)continue;s.p[j]++;n--}
 const got=[];for(let k=j;foe.includes(k)&&(s.p[k]===2||s.p[k]===3);k=(k+11)%12)got.push(k);
 const g=got.reduce((a,k)=>a+s.p[k],0);if(g&&g<sum(s,other(t))){got.forEach(k=>s.p[k]=0);s[t]+=g;s.msg=`${TEAM[t]} captured ${g}`}else s.msg='';
 s.last=i;s.n++;s.t=other(t);return s}
const ayo={name:'Ayo',rule:'Pick a pit and sow its seeds one by one. End on a rival pit to make it 2 or 3 and you capture them. Most seeds wins.',
 init:f=>({p:Array(12).fill(4),t:f,R:0,G:0,n:0,last:null,msg:''}),turn:s=>s.t,
 moves(s){const m=side(s.t).filter(i=>s.p[i]);return(sum(s,other(s.t))?m:m.filter(i=>sum(sow(s,i),other(s.t)))).map(String)},
 apply:(s,m)=>sow(s,+m),
 over(s){let r=s.R,g=s.G;if(r<=24&&g<=24){if(this.moves(s).length&&s.n<200)return null;r+=sum(s,'R');g+=sum(s,'G')}return{w:r>g?'R':g>r?'G':null,why:`Red ${r}, Green ${g}`}},
 note:s=>s.msg,
 svg(s,o){const bot=o.me||'R',top=other(bot),ms=o.live?this.moves(s):[];let h=`<rect width="14" height="5.4" rx="1.3" fill="#7a4a26"/><rect x=".15" y=".15" width="13.7" height="5.1" rx="1.15" fill="#96602f"/>`;
  const pit=(i,x,y,t)=>{const n=s.p[i],can=ms.includes(String(i));let k=`<circle ${can?`data-c="${i}"`:''} cx="${x}" cy="${y}" r=".84" fill="#5b3418" stroke="${can?HI:s.last===i?'#fff':COL[t]}" stroke-width=".12"/>`;
   for(let q=0;q<Math.min(n,14);q++){const a=q*2.4,d=.15*Math.sqrt(q)*1.15;k+=`<circle cx="${x+Math.cos(a)*d}" cy="${y+Math.sin(a)*d}" r=".12" fill="#dfe3d0" stroke="#5b3418" stroke-width=".02" pointer-events="none"/>`}return k};
  const num=(x,y,v,z=.55)=>`<text x="${x}" y="${y}" font-size="${z}" font-weight="700" text-anchor="middle" fill="#fff" font-family="Barlow,Arial" pointer-events="none">${v}</text>`;
  side(bot).forEach((i,k)=>{h+=pit(i,2.500+k*1.8,3.900,bot)+num(2.500+k*1.8,2.950,s.p[i])});
  side(top).forEach((i,k)=>{h+=pit(i,11.500-k*1.8,1.500,top)+num(11.500-k*1.8,.55,s.p[i],.5)});
  h+=[[top,.85],[bot,13.150]].map(([t,x])=>`<rect x="${x-.55}" y="1.2" width="1.1" height="3" rx=".5" fill="${COL[t]}" stroke="#fff" stroke-width=".06"/>`+num(x,2.950,s[t],.8)).join('');
  return wrap(14,5.4,h)}};

/* ---------- four in a row ---------- */
function line(b){for(let r=0;r<6;r++)for(let c=0;c<7;c++){const t=b[r*7+c];if(t)for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){const q=[0,1,2,3].map(k=>[r+dr*k,c+dc*k]);if(q.every(([a,e])=>a<6&&e>=0&&e<7&&b[a*7+e]===t))return{t,q}}}return null}
const four={name:'Four in a row',rule:'Drop discs into the columns. First to line up four in any direction wins.',
 init:f=>({b:Array(42).fill(''),t:f,last:null}),turn:s=>s.t,
 moves:s=>line(s.b)?[]:[0,1,2,3,4,5,6].filter(c=>!s.b[c]).map(String),
 apply(s0,m){const s=copy(s0);let r=5;while(s.b[r*7+ +m])r--;s.b[s.last=r*7+ +m]=s.t;s.t=other(s.t);return s},
 over(s){const l=line(s.b);return l?{w:l.t,why:'Four in a row'}:s.b.every(Boolean)?{w:null,why:'Board is full'}:null},
 note:()=>'',
 svg(s,o){const l=line(s.b);let h='<rect width="7" height="6" rx=".3" fill="#46526b"/>';
  s.b.forEach((t,i)=>{const x=i%7+.5,y=(i/7|0)+.5;h+=t?disc(x,y,.39,t):`<circle cx="${x}" cy="${y}" r=".4" fill="#0a0f1c"/>`;if(i===s.last||l?.q.some(([a,e])=>a*7+e===i))h+=`<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="${HI}" stroke-width=".08"/>`});
  if(o.live)for(const c of this.moves(s))h+=`<rect class="col" data-c="${c}" x="${c}" y="0" width="1" height="6"/>`;
  return wrap(7,6,h)}};

window.ENG={G:{chess,draughts,ludo,ayo,four},other,TEAM,COL};
}
