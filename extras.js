// Dice roller and full reset, both opened from the footer.
{
const $=i=>document.getElementById(i),box=$('dicebox');let n=2,busy=false,turns=0;
const AT={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]}; // how far to turn the cube to bring each face forward
const roll=()=>{const a=new Uint8Array(1);do crypto.getRandomValues(a);while(a[0]>=252);return a[0]%6+1};
const build=()=>{$('cubes').innerHTML=Array.from({length:n},()=>`<div class="cube"><div>${[1,2,3,4,5,6].map(v=>`<i class="f${v}">${ENG.G.ludo.face(v,40)}</i>`).join('')}</div></div>`).join('');document.querySelectorAll('#dn button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===n))};
function go(){if(busy)return;busy=true;$('droll').disabled=true;$('dsum').textContent='';turns++;const v=Array.from({length:n},roll),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  document.querySelectorAll('#cubes .cube').forEach((c,i)=>{c.classList.remove('hop');void c.offsetWidth;c.classList.add('hop');c.style.animationDelay=i*.08+'s';
    const[x,y]=AT[v[i]],s=turns%2?1:-1;c.firstElementChild.style.transform=`rotateX(${x+turns*720}deg) rotateY(${y+s*turns*360*(i+1)}deg)`});
  let k=0;const t=setInterval(()=>{PARTY.play('tick');if(++k>7)clearInterval(t)},130);
  setTimeout(()=>{busy=false;$('droll').disabled=false;const s=v.reduce((a,b)=>a+b,0);$('dsum').textContent=n===1?s:v.join(' + ')+' = '+s;if(v.every(x=>x===6))PARTY.play('win')},calm?200:1450)}
$('dicebtn').onclick=()=>{if(!box.open){turns=0;build();box.showModal()}setTimeout(go,60)};
$('dn').onclick=e=>{const b=e.target.closest('button');if(b&&!busy){n=+b.dataset.n;turns=0;build();setTimeout(go,60)}};
$('droll').onclick=go;$('dclose').onclick=()=>box.close();
$('wipebtn').onclick=()=>$('wipebox').showModal();$('wipeno').onclick=()=>$('wipebox').close();
$('wipego').onclick=e=>{e.preventDefault();$('wipebox').close();PARTY.reset();document.dispatchEvent(new CustomEvent('wipe'));PARTY.show('home')};
}
