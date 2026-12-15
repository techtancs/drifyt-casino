/* Sound and visual effects. Everything is synthesized with Web Audio / canvas: no asset files. */
const FX=(()=>{
let ctx=null,master=null,on=true,lastTick=0;
try{on=localStorage.getItem('rug_snd')!=='0'}catch(e){}
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function ac(create){if(!ctx){if(!create)return null;const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();master=ctx.createGain();master.gain.value=.45;master.connect(ctx.destination)}
if(ctx.state==='suspended'&&create)ctx.resume();return ctx.state==='running'?ctx:null}
function tone(f,t,d,type,v,f2){const c=ac();if(!c||!on||document.hidden)return;const o=c.createOscillator(),g=c.createGain(),t0=c.currentTime+t;
o.type=type||'sine';o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+d);
g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v||.15,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+d);
o.connect(g);g.connect(master);o.start(t0);o.stop(t0+d+.03)}
function noise(t,d,v,f0,f1){const c=ac();if(!c||!on||document.hidden)return;const n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);
for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain(),t0=c.currentTime+t;
s.buffer=b;fl.type='lowpass';fl.frequency.setValueAtTime(f0,t0);fl.frequency.exponentialRampToValueAtTime(f1,t0+d);
g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);s.connect(fl);fl.connect(g);g.connect(master);s.start(t0)}
const semi=(f,n)=>f*Math.pow(2,n/12);
/* visual layer */
let cv=null,cx=null,parts=[],raf=0;
function layer(){if(cv)return;cv=document.createElement('canvas');cv.id='fx';document.body.appendChild(cv);cx=cv.getContext('2d')}
function loop(){const d=devicePixelRatio||1;if(cv.width!==innerWidth*d||cv.height!==innerHeight*d){cv.width=innerWidth*d;cv.height=innerHeight*d}
cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,innerWidth,innerHeight);
parts=parts.filter(p=>p.life>0&&p.y<innerHeight+30);
for(const p of parts){p.vy+=.22;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;p.life--;cx.save();cx.globalAlpha=Math.min(1,p.life/25);cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;
if(p.coin){cx.beginPath();cx.arc(0,0,p.s,0,7);cx.fill();cx.fillStyle='rgba(0,0,0,.25)';cx.beginPath();cx.arc(0,0,p.s*.55,0,7);cx.fill()}else cx.fillRect(-p.s,-p.s/2,p.s*2,p.s);cx.restore()}
if(parts.length)raf=requestAnimationFrame(loop);else{raf=0;cx.clearRect(0,0,innerWidth,innerHeight)}}
const API={
get on(){return on},
toggle(){on=!on;try{localStorage.setItem('rug_snd',on?'1':'0')}catch(e){}if(on){ac(true);API.click()}return on},
unlock(){ac(true)},
click(){tone(880,0,.035,'square',.035)},
error(){tone(180,0,.12,'square',.07)},
buy(){tone(988,0,.08,'square',.1);tone(1319,.07,.2,'square',.1)},
tick(p){const now=performance.now();if(now-lastTick<110)return;lastTick=now;tone(Math.min(1800,Math.max(140,300*Math.pow(2,Math.log2(Math.max(p,.3))*.7))),0,.05,'triangle',.05)},
start(){tone(300,0,.3,'triangle',.1,900);noise(0,.25,.05,3000,500)},
count(n){tone(n<=1?1200:800,0,.09,'square',.07)},
win(quiet){[523,659,784,1047].forEach((f,i)=>tone(f,i*.07,.22,'sine',quiet?.08:.16));if(!quiet){tone(2093,.28,.3,'sine',.05);API.confetti(60)}},
tickSoft(){tone(1500,0,.018,'square',.02)},
lose(){tone(240,0,.3,'sawtooth',.09,110)},
reveal(){tone(520,0,.1,'triangle',.1)},
gem(n){const f=semi(660,Math.min(n,18));tone(f,0,.16,'sine',.16);tone(f*2,0,.1,'sine',.05)},
rug(){noise(0,.7,.35,4000,80);tone(420,0,.7,'sawtooth',.2,38);tone(55,0,.7,'sine',.35,30)},
boom(){noise(0,.45,.3,2500,90);tone(90,0,.4,'sine',.3,35)},
milestone(l){const base=[0,4,7,12,16,19][Math.min(l,5)];for(let i=0;i<=Math.min(l+1,4);i++)tone(semi(587,base+i*3),i*.06,.2,'triangle',.11)},
confetti(n,el){if(calm)return;layer();const host=el||document.querySelector('.stage')||document.querySelector('.hero'),r=host&&host.getBoundingClientRect(),
x=r?r.left+r.width/2:innerWidth/2,y=r?r.top+Math.min(r.height/2,300):innerHeight/2,cols=['#22c55e','#f2b33d','#38bdf8','#fbbf24','#ffffff'];
for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,sp=3+Math.random()*7;parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-5,r:Math.random()*6,vr:(Math.random()-.5)*.4,s:3+Math.random()*4,c:cols[i%cols.length],coin:i%3===0,life:70+Math.random()*50})}
if(!raf)raf=requestAnimationFrame(loop)},
shake(el){if(calm||!el)return;el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake');setTimeout(()=>el.classList.remove('shake'),550)},
flash(c){if(calm)return;const d=document.createElement('div');d.className='flash';d.style.background=c;document.body.appendChild(d);setTimeout(()=>d.remove(),600)},
pop(t,c,host){if(calm||!host)return;const e=document.createElement('div');e.className='popx';e.textContent=t;e.style.color=c||'#fff';host.appendChild(e);setTimeout(()=>e.remove(),1200)},
bump(el,up){if(calm||!el)return;el.classList.remove('bu','bd');void el.offsetWidth;el.classList.add(up?'bu':'bd')}
};
return API})();
['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>FX.unlock(),true));
