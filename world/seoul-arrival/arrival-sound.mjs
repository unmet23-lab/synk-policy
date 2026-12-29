// 서울행 소리 엔진 — 배경 고리, 곡 필터, 효과음 버퍼, 펠트 합성, 말소리 억양.
import {L} from './strings.mjs?v=86d905e43acb';
import {AUD,$} from './arrival-runtime.mjs?v=17c7c0a8c250';
/* ══ 소리 ══ 곡 · 배경 소리는 오디오 요소 → 필터 → 버스, 짧은 소리는 미리 푼 버퍼, 단추 · 말소리는 WORLD 펠트 합성(world-sound.mjs와 같은 식) */
const SND=(()=>{
  let ctx=null,master,musicBus,ambBus,sfxBus,voBus,on=true;
  try{on=localStorage.getItem('synk.world.seoul.sound')!=='off';}catch{}
  const tracks={},bufs={},loops={},asked=new Set(),fails={};
  // 짧은 소리는 풀어 둔다. 첫 장면에 쓰는 셋만 미리, 나머지는 시작한 뒤에(warmAll)
  function load(k){
    if(bufs[k]||asked.has(k)||!ctx||!AUD[k]||(fails[k]||0)>=3)return;
    asked.add(k);
    fetch(AUD[k]).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(a=>ctx.decodeAudioData(a)).then(b=>{
      fails[k]=0;bufs[k]=b;
      const w=loops[k]?.want;
      if(w){delete loops[k];ambient(k,w.vol,w.fade);}
    }).catch(()=>{
      asked.delete(k);
      if(!loops[k]?.want){delete fails[k];return;}
      const n=fails[k]=(fails[k]||0)+1;
      if(n<3)setTimeout(()=>{if(loops[k]?.want)load(k);},400*n);
    });
  }
  function warmAll(){ensure();for(const k of Object.keys(AUD))if(/^(sfx|pix|amb)_/.test(k))load(k);}
  // 페이지를 열 때 미리 만든다(멈춘 AudioContext로도 풀기는 된다) — 첫 장면의 방 소리가 버퍼를 기다리다 빠지지 않게
  function ensure(){
    if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
    ctx=new AC({latencyHint:'interactive'});master=ctx.createGain();master.gain.value=on?1:0;master.connect(ctx.destination);
    musicBus=ctx.createGain();ambBus=ctx.createGain();sfxBus=ctx.createGain();musicBus.gain.value=.78;ambBus.gain.value=1;sfxBus.gain.value=.9;
    voBus=ctx.createGain();voBus.gain.value=1;
    [musicBus,ambBus,sfxBus,voBus].forEach(b=>b.connect(master));
    for(const k of ['amb_room','amb_clock','pix_whoosh_short'])load(k);
    track('bgm_anthem');
    return ctx;
  }
  // 첫 탭 안에서 곡 요소를 모두 한 번 깨운다(아이폰은 요소마다 제스처 안의 play가 한 번 필요했다)
  let woke=false;
  function unlock(){const c=ensure();if(c&&c.state!=='running')c.resume().catch(()=>{});try{navigator.audioSession&&(navigator.audioSession.type='playback');}catch{}
    if(woke)return;woke=true;for(const n of ['bgm_anthem','bgm_journey','bgm_campus']){const t=track(n);if(t&&t.el.paused){t.el.play().then(()=>{if(!t.want)t.el.pause();}).catch(()=>{});}}}
  function track(name){
    if(tracks[name])return tracks[name];const c=ctx;if(!c||!AUD[name])return null;
    const el=new Audio(AUD[name]);el.preload=name==='bgm_anthem'?'auto':'metadata';el.loop=/campus|journey/.test(name);
    const src=c.createMediaElementSource(el),hp=c.createBiquadFilter(),lp=c.createBiquadFilter(),g=c.createGain();
    hp.type='highpass';hp.frequency.value=20;lp.type='lowpass';lp.frequency.value=20000;g.gain.value=0;
    src.connect(hp);hp.connect(lp);lp.connect(g);g.connect(musicBus);
    return tracks[name]={el,hp,lp,g,want:false,timer:0};
  }
  const ramp=(p,v,dur)=>{const t=ctx.currentTime;p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.linearRampToValueAtTime(v,t+Math.max(.02,dur));};
  // 배경 소리는 푼 버퍼를 고리로 — MP3 요소 loop는 바퀴마다 이음새가 남는다. 파일 앞뒤 0.1초는 고리의 끝 · 처음을 덧댄 것이라(qa/소리다듬기.py PAD) 건너 돈다
  const AMB_PAD=.1;
  function ambient(name,vol,fade){
    const c=ensure();if(!c)return;let L=loops[name];
    if(!L||L.want){
      if(!bufs[name]){loops[name]={want:{vol,fade}};load(name);return;}
      const s=c.createBufferSource(),g=c.createGain();s.buffer=bufs[name];s.loop=true;s.loopStart=AMB_PAD;s.loopEnd=s.buffer.duration-AMB_PAD;g.gain.value=0;s.connect(g);g.connect(ambBus);s.start(0,AMB_PAD);L=loops[name]={s,g};
    }
    clearTimeout(L.timer);ramp(L.g.gain,vol,fade);
  }
  function play(name,{at=null,vol=1,fade=.6,bus='music'}={}){
    if(bus==='amb'){ambient(name,vol,fade);return null;}
    const t=track(name);if(!t)return null;t.want=true;clearTimeout(t.timer);
    if(at!=null){try{t.el.currentTime=at;}catch{}}
    t.el.play().catch(()=>{});ramp(t.g.gain,vol,fade);return t.el;
  }
  function level(name,vol,dur=.8){const t=tracks[name];if(t&&ctx)ramp(t.g.gain,vol,dur);}
  function stop(name,dur=1){
    if(!asked.has(name))delete fails[name];
    if(!ctx)return;const L=loops[name];
    if(L&&(L.want||L.pending)){clearTimeout(L.pending);delete loops[name];return;}
    if(L){ramp(L.g.gain,0,dur);clearTimeout(L.timer);L.timer=setTimeout(()=>{try{L.s.stop();}catch{}delete loops[name];},dur*1000+100);return;}
    const t=tracks[name];if(!t)return;t.want=false;ramp(t.g.gain,0,dur);clearTimeout(t.timer);t.timer=setTimeout(()=>{if(!t.want)t.el.pause();},dur*1000+100);
  }
  // from=true면 먹먹한 상태에서 시작해 열린다(앞 램프를 지우지 않고 값부터 놓는다 —
  function muffle(name,yes,dur=1.2,{from=null}={}){const t=tracks[name];if(!t||!ctx)return;const now=ctx.currentTime;
    for(const [p,v,v0] of [[t.lp.frequency,yes?950:20000,yes?20000:950],[t.hp.frequency,yes?420:20,yes?20:420]]){p.cancelScheduledValues(now);p.setValueAtTime(from?v0:p.value,now);p.exponentialRampToValueAtTime(v,now+dur);}}
  function sfx(name,vol=1,when=0){const c=ensure();if(!c||!bufs[name])return;const s=c.createBufferSource(),g=c.createGain();s.buffer=bufs[name];g.gain.value=vol;s.connect(g);g.connect(sfxBus);s.start(c.currentTime+when);}
  /* ── 목소리 줄(이름 쓰기 · 서하 응원, name-coach.mjs): 미리 풀어 두고 한 번에 한 줄만, 도는 동안 곡을 낮춘다. 아직 안 풀렸으면 그 줄은 건너뛴다(늦게 나오는 응원은 엇박) ── */
  const vo={};let voNow=null;
  function voWarm(url){const c=ensure();if(!c||vo[url])return;vo[url]=fetch(url).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(a=>c.decodeAudioData(a)).then(b=>{vo[url]=b;return b;}).catch(()=>{delete vo[url];return null;});}
  function hush(){if(!voNow||!ctx)return;const {s,g}=voNow;voNow=null;try{g.gain.setTargetAtTime(0,ctx.currentTime,.03);s.stop(ctx.currentTime+.15);}catch{}ramp(musicBus.gain,.78,.5);}
  function speak(url,{vol=1}={}){const c=ensure();if(!on||!c||c.state!=='running')return null;const b=vo[url];if(!(b instanceof AudioBuffer)){voWarm(url);return null;}
    hush();const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=vol;s.connect(g);g.connect(voBus);s.start();ramp(musicBus.gain,.4,.18);
    const me={s,g};voNow=me;s.onended=()=>{if(voNow===me){voNow=null;ramp(musicBus.gain,.78,.6);}};return b.duration;}
  function toggle(){on=!on;try{localStorage.setItem('synk.world.seoul.sound',on?'on':'off');}catch{}if(!on)hush();if(ctx)ramp(master.gain,on?1:0,.25);return on;}
  /* ── 펠트 합성(world-sound.mjs FELT · storyVoice와 같은 식) ── */
  let nb=null;function noise(){if(!nb){const n=Math.floor(ctx.sampleRate*.6);nb=ctx.createBuffer(1,n,ctx.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;}const s=ctx.createBufferSource();s.buffer=nb;return s;}
  const vary=a=>1+(Math.random()*2-1)*a;
  function env(g,t,pk,a,d){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(pk,.0002),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);}
  function tone(dest,{type='sine',f,f2=0,glide=.04,t,peak,att=.004,dec=.08}){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+glide);env(g,t,peak,att,dec);o.connect(g);g.connect(dest);o.start(t);o.stop(t+att+dec+.03);}
  function burst(dest,{t,peak,att=.001,dec=.03,filters=[]}){const s=noise(),g=ctx.createGain();let n=s;for(const [ty,f,q=.7,f2=0,du=0] of filters){const fl=ctx.createBiquadFilter();fl.type=ty;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+du);fl.Q.value=q;n.connect(fl);n=fl;}n.connect(g);g.connect(dest);env(g,t,peak,att,dec);s.start(t,Math.random()*.3);s.stop(t+att+dec+.03);}
  function marimba(d,t,f,v=1){tone(d,{f,t,peak:.1*v,att:.002,dec:.42});tone(d,{f:f*3.99,t,peak:.025*v,att:.001,dec:.06});burst(d,{t,peak:.18*v,att:.0008,dec:.007,filters:[['bandpass',2200,1]]});}
  function bell(d,t,f,v=1){tone(d,{f,t,peak:.05*v,att:.002,dec:.7});tone(d,{f:f*1.0023,t,peak:.03*v,att:.002,dec:.6});tone(d,{f:f*2,t,peak:.012*v,att:.001,dec:.18});}
  const FELT={
    tap(d,t){burst(d,{t,peak:.55*vary(.12),att:.0015,dec:.038,filters:[['bandpass',1150*vary(.08),.9],['lowpass',2800]]});tone(d,{f:175*vary(.05),f2:118,glide:.05,t,peak:.085,att:.002,dec:.06});},
    select(d,t){FELT.tap(d,t);marimba(d,t+.02,659.25*vary(.02),.55);},
    page(d,t){burst(d,{t,peak:.42,att:.05,dec:.16,filters:[['bandpass',620*vary(.06),.8,2600,.17],['highpass',300]]});burst(d,{t:t+.14,peak:.3,att:.002,dec:.05,filters:[['bandpass',900,.9],['lowpass',2200]]});tone(d,{f:132,f2:92,glide:.07,t:t+.14,peak:.08,att:.003,dec:.07});},
    open(d,t){burst(d,{t,peak:.5,att:.012,dec:.1,filters:[['lowpass',1000,.7,1800,.08]]});tone(d,{f:220,f2:330,glide:.09,t,peak:.05,att:.01,dec:.1});},
    ok(d,t){marimba(d,t,523.25);marimba(d,t+.09,783.99);},
    done(d,t){[1046.5,1318.5,1568,2093].forEach((f,i)=>bell(d,t+i*.085,f,i===3?1.1:1));},
    reward(d,t){[523.25,659.25,783.99].forEach((f,i)=>marimba(d,t+i*.1,f,.9));bell(d,t+.3,1568,1.2);},
    // 기내 방송 차임: 높은 음 → 낮은 음, 길게 울림
    chime(d,t){[[784,0],[622.25,.62]].forEach(([f,o])=>{tone(d,{f,t:t+o,peak:.09,att:.004,dec:1.6});tone(d,{f:f*2,t:t+o,peak:.02,att:.003,dec:.6});tone(d,{f:f*3.01,t:t+o,peak:.008,att:.002,dec:.25});});},
    // 셔터: 짧은 철컥 두 번
    shutter(d,t){burst(d,{t,peak:.6,att:.0006,dec:.012,filters:[['highpass',1800]]});burst(d,{t:t+.07,peak:.5,att:.0006,dec:.02,filters:[['bandpass',1400,1.2]]});tone(d,{f:180,f2:90,glide:.05,t:t+.07,peak:.06,att:.002,dec:.05});},
    // 심장 한 번: 낮은 두 박
    heart(d,t){[[0,1],[.18,.7]].forEach(([o,v])=>{tone(d,{f:62,f2:40,glide:.12,t:t+o,peak:.45*v,att:.006,dec:.22});burst(d,{t:t+o,peak:.12*v,att:.002,dec:.03,filters:[['lowpass',300]]});});},
    // 연필 사각 · 휴대폰 진동 두 번 · 도장 쾅
    pencil(d,t){burst(d,{t,peak:.22*vary(.25),att:.002,dec:.035,filters:[['highpass',2400,.7],['bandpass',4200*vary(.12),1.1]]});},
    beep(d,t){tone(d,{f:2093,t,peak:.11,att:.002,dec:.11});tone(d,{type:'square',f:2093,t,peak:.016,att:.002,dec:.08});burst(d,{t:t+.17,peak:.22,att:.003,dec:.05,filters:[['bandpass',900,.9],['lowpass',2400]]});tone(d,{f:140,f2:90,glide:.06,t:t+.17,peak:.06,att:.003,dec:.07});},
    buzz(d,t){[0,.24].forEach(o=>{const lo=ctx.createBiquadFilter();lo.type='lowpass';lo.frequency.value=380;lo.connect(d);tone(lo,{type:'sawtooth',f:150,t:t+o,peak:.3,att:.01,dec:.17});});},
    stamp(d,t){tone(d,{f:95,f2:48,glide:.09,t,peak:.7,att:.002,dec:.16});burst(d,{t,peak:.5,att:.001,dec:.05,filters:[['lowpass',1600]]});burst(d,{t:t+.012,peak:.25,att:.001,dec:.02,filters:[['bandpass',2600,1.2]]});},
    focus(d,t){[0,.085].forEach(o=>tone(d,{f:2100,t:t+o,peak:.05,att:.001,dec:.05}));},
    // 카드 프린터: 모터가 한 번 밀 때마다 낮은 웅 + 롤러 사각, 다 나오면 딸깍
    feed(d,t){const lo=ctx.createBiquadFilter();lo.type='lowpass';lo.frequency.value=650;lo.connect(d);tone(lo,{type:'sawtooth',f:88*vary(.03),f2:104,glide:.22,t,peak:.2,att:.025,dec:.22});burst(d,{t,peak:.14,att:.04,dec:.2,filters:[['bandpass',1700*vary(.1),.8],['highpass',900]]});},
    eject(d,t){burst(d,{t,peak:.5,att:.001,dec:.022,filters:[['bandpass',2600,1.4]]});tone(d,{f:240,f2:150,glide:.05,t,peak:.08,att:.002,dec:.06});burst(d,{t:t+.03,peak:.2,att:.03,dec:.16,filters:[['bandpass',900,.7,2400,.15]]});},
    // 이름 쓰기: 획을 하나 끝낼 때마다 한 음씩 올라가는 마림바(5음 음계) · 순서나 방향이 어긋나면 낮게 두 음(꾸중이 아니라 「어?」)
    step(d,t,k=0){const P=[523.25,587.33,659.25,783.99,880],n=Math.max(0,k|0);marimba(d,t,P[n%5]*(n>=5?2:1),.6);},
    nudge(d,t){marimba(d,t,392,.42);marimba(d,t+.12,329.63,.38);},
    tick(d,t){tone(d,{f:1480*vary(.02),t,peak:.04,att:.001,dec:.03});burst(d,{t,peak:.2,att:.0008,dec:.008,filters:[['bandpass',3000,1.2]]});}
  };
  const LEVEL={step:.42,nudge:.4,pencil:.35,buzz:.5,stamp:.85,tap:.25,select:.3,page:.21,open:.44,ok:.4,done:.39,reward:.45,chime:.5,shutter:.6,heart:.9,tick:.32,focus:.32,feed:.5,eject:.5};
  function felt(name,arg){const c=ensure();if(!c||c.state!=='running'||!FELT[name])return;const o=c.createGain();o.gain.value=LEVEL[name]||.3;o.connect(sfxBus);FELT[name](o,c.currentTime+.005,arg);}
  /* ── 말소리 ── 글자의 모음으로 높이, 문장 끝 부호로 억양. 서하는 밝은 사인, 지호는 낮은 삼각파. 해설은 키보드 딸깍 */
  const JUNG=[2,3,2,3,0,3,0,3,-1,2,3,-1,-1,-3,0,3,-3,-3,-2,-2,5];
  const VOICE={officer:{base:208,type:'triangle',from:.97,glide:.03,att:.004,dec:.075,peak:.042,lp:1500,jit:10},seoha:{base:440,type:'sine',from:1.08,glide:.025,att:.003,dec:.065,peak:.034,lp:2300,harm:.22,jit:30},jiho:{base:262,type:'triangle',from:.94,glide:.03,att:.004,dec:.07,peak:.042,lp:1600,jit:18}};
  function hangul(ch){const c=ch&&ch.codePointAt(0);if(!(c>=0xAC00&&c<=0xD7A3))return null;const i=c-0xAC00;return {jung:Math.floor((i%588)/28),jong:i%28};}
  function contour(chars){const n=chars.length,semi=new Array(n).fill(0),loud=new Array(n).fill(1);let s=0;
    for(let k=0;k<n;k++){const ch=chars[k];if(!'.!?…'.includes(ch)&&k!==n-1)continue;const sy=[];for(let j=s;j<=k;j++)if(hangul(chars[j]))sy.push(j);
      const tail=st=>sy.slice(-st.length).forEach((j,q,l)=>{semi[j]+=st[q+st.length-l.length];});
      if(ch==='?')tail([2,4,7]);else if(ch==='!'){for(const j of sy){semi[j]+=1;loud[j]=1.15;}tail([2]);}else if(ch==='.')tail([-1,-2,-3]);else if(ch==='…')tail([-1,-2]);s=k+1;}
    return {semi,loud};}
  // 해설 · 기내 방송은 소리 없이 글만 나타난다(감성 해설 위의 딸깍은 거슬린다 —. 말소리는 서하 · 지호만.
  function voice(who,text){const chars=Array.from(text),{semi,loud}=contour(chars);
    return k=>{if(!VOICE[who])return;const h=hangul(chars[k]);if(!h||!ctx||ctx.state!=='running')return;const t=ctx.currentTime+.004;
      const p=VOICE[who],sm=semi[k]+JUNG[h.jung]+(p.jit?(Math.random()*2-1)*p.jit/100:0),f=p.base*Math.pow(2,sm/12),closed=h.jong>0,dec=p.dec*(closed?.72:1),pk=p.peak*loud[k]*(closed?.9:1);
      const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=p.lp;low.connect(sfxBus);
      tone(low,{type:p.type,f:f*p.from,f2:p.from!==1?f:0,glide:p.glide,t,peak:pk,att:p.att,dec});
      if(p.harm)tone(low,{type:'sine',f:f*2*p.from,f2:p.from!==1?f*2:0,glide:p.glide,t,peak:pk*p.harm,att:p.att,dec:dec*.6});};}
  return {voWarm,speak,hush,ensure,unlock,warmAll,stopAll(d=.6){for(const k of Object.keys(loops))stop(k,d);for(const k of Object.keys(tracks))stop(k,d);},play,level,stop,muffle,sfx,felt,voice,toggle,get on(){return on;},get ctx(){return ctx;},tracks,loops};
})();
function syncSndBtn(){
  const btn=$('#sndBtn');if(!btn)return;
  const on=SND.on,label=on?'소리 끄기':'소리 켜기';
  btn.dataset.lAria=label;btn.setAttribute('aria-label',L(label));
  const w=$('#sndWave'),o=$('#sndOff');
  if(w)w.style.display=on?'':'none';
  if(o)o.style.display=on?'none':'';
}
SND.ensure();
syncSndBtn();
$('#sndBtn').onclick=e=>{e.stopPropagation();SND.toggle();syncSndBtn();};
// 다시 들어온 뒤의 첫 누름(로그인 복귀 등)에서도 소리를 깨운다
document.addEventListener('pointerdown',e=>{SND.unlock();if(e.target.closest('button,.opt')&&!e.target.closest('.spot'))SND.felt('tap');},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')SND.unlock();});
export {SND,syncSndBtn};
