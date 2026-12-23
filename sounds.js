// Everyday Nigerian sounds, made in the browser with simple oscillators and noise. No recordings.
{
let C,out;const now=()=>C.currentTime;
function wake(){try{C??=new AudioContext();C.resume()}catch{}}
function gain(v,t,len,atk=.005){const g=C.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+atk);g.gain.setValueAtTime(v,Math.max(t+atk,t+len*.6));g.gain.linearRampToValueAtTime(.0001,t+len);g.connect(out);return g}
function osc(f,at,len,v=.2,type='sine',to,atk){const t=now()+at,o=C.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.linearRampToValueAtTime(to,t+len);o.connect(gain(v,t,len,atk));o.start(t);o.stop(t+len+.05);return o}
function noise(at,len,v=.2,type='lowpass',f=1000,q=1,atk){const t=now()+at,n=Math.ceil(C.sampleRate*len),b=C.createBuffer(1,n,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=C.createBufferSource(),w=C.createBiquadFilter();s.buffer=b;w.type=type;w.frequency.value=f;w.Q.value=q;s.connect(w).connect(gain(v,t,len,atk));s.start(t);return w}
const times=(n,f)=>{for(let i=0;i<n;i++)f(i)};
const K={
gen(){times(3,i=>{noise(i*.55,.28,.4,'bandpass',500,1);times(4,j=>osc(70,i*.55+j*.07,.05,.3,'sawtooth',55))});let t=1.7;times(62,i=>{const g=i<14?.075-.0022*i:.044;osc(82,t,.034,.32,'sawtooth',52);noise(t,.03,.16,'bandpass',900,1);t+=g})},
danfo(){[[0,.13],[.2,.13],[.4,.13],[.6,.9],[1.9,.13],[2.1,.13],[2.3,1.1]].forEach(([a,l])=>[420,530].forEach(f=>osc(f,a,l,.14,'sawtooth')))},
icecream(){times(5,i=>{osc(430,i*.62,.2,.25,'sawtooth',330);osc(300,i*.62+.21,.16,.16,'sawtooth',250)})},
bell(){times(9,i=>[[1180,.2],[2370,.12],[3150,.09],[4420,.05]].forEach(([f,v])=>{const t=now()+i*.3,o=C.createOscillator(),g=C.createGain();o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+.7);o.connect(g).connect(out);o.start(t);o.stop(t+.75)}))},
mosquito(){let t=0;times(9,i=>{const v=.03+.13*Math.abs(Math.sin(i*.8)),f=620+60*Math.sin(i*1.7);osc(f,t,.5,v,'sawtooth',620+60*Math.sin((i+1)*1.7),.15);t+=.4})},
pound(){times(6,i=>{osc(115,i*.62,.24,.8,'sine',45);noise(i*.62,.07,.4,'lowpass',420);if(i%2)osc(260,i*.62+.31,.06,.12,'triangle',190)})},
zinc(){noise(0,4,.17,'highpass',2600,.6,.5);times(150,()=>{const a=Math.random()*3.8;osc(1500+Math.random()*2600,a,.03,.05+Math.random()*.09,'triangle')})},
cock(){[[0,.2,520,640],[.26,.18,700,760],[.5,.3,800,980],[.82,1.15,980,480]].forEach(([a,l,f,g])=>{osc(f,a,l,.22,'sawtooth',g,.03);osc(f*2,a,l,.08,'sawtooth',g*2,.03)});[[2.4,.2,520,640],[2.66,.18,700,760],[2.9,.3,800,980],[3.22,1.1,980,470]].forEach(([a,l,f,g])=>osc(f,a,l,.2,'sawtooth',g,.03))},
whistle(){[[0,.35],[.5,1.3]].forEach(([a,l])=>times(Math.round(l/.034),i=>osc(i%2?2750:3050,a+i*.034,.036,.16,'square')))},
modem(){[941,1336,697,1209,770,1477,852].forEach((f,i)=>osc(f,i*.1,.08,.12));osc(2100,.9,.6,.13);osc(1300,1.55,.35,.12);osc(980,1.9,.3,.11,'square');times(10,i=>osc(600+Math.random()*1800,2.2+i*.06,.06,.1,'square'));noise(2.8,1.3,.22,'bandpass',1700,.7);osc(1750,2.8,1.3,.06,'square')},
ups(){times(6,i=>osc(2350,i*.62,.24,.16,'square'))},
sweep(){times(8,i=>noise(i*.48,.34,i%2?.22:.32,'bandpass',i%2?3300:4300,.8,.12))},
clap(){const b=[0,.3,.6,.75,.9,1.2,1.5,1.65,1.8,2.1,2.4,2.55,2.7,3];b.forEach(t=>{noise(t,.05,.7,'bandpass',1400,1.2,.001);noise(t+.012,.04,.4,'bandpass',2300,1.2,.001)})},
fry(){noise(0,3.8,.12,'highpass',4200,.7,.35);times(110,()=>noise(Math.random()*3.7,.018,.12+Math.random()*.35,'bandpass',2500+Math.random()*4500,3,.001))},
bars(){osc(1000,0,3.4,.16)}
};
// brings every sound to about the same loud level
const LV={gen:2.1,danfo:3.1,icecream:3.4,bell:1.9,mosquito:5.2,pound:.95,zinc:1.7,cock:3.1,whistle:5,modem:3.5,ups:5,sweep:2.7,clap:1.8,fry:2.1,bars:4.6};
window.SND={wake,stop(){if(out)try{out.gain.linearRampToValueAtTime(0,now()+.05)}catch{}},play(k){if(PARTY.muted()||!K[k])return;wake();if(!C)return;this.stop();out=C.createGain();out.gain.value=.9*(LV[k]||1);out.connect(C.destination);K[k]()},names:Object.keys(K)};
}
