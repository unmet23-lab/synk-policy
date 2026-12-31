// 헤드셋판의 소리. 바람은 골짜기에서, 숨과 콧노래는 친구의 얼굴에서, 털 스치는 소리는 손끝에서 난다.
let ac,out,noise,running=[],bells=[]
const V=(o,x,y,z)=>{const t=ac.currentTime;o.positionX.setTargetAtTime(x,t,.05);o.positionY.setTargetAtTime(y,t,.05);o.positionZ.setTargetAtTime(z,t,.05)}
const place=(d=6)=>{const p=new PannerNode(ac,{panningModel:'HRTF',distanceModel:'inverse',refDistance:d,rolloffFactor:.7});p.connect(out);return p}
export class Air{
  start(){
    ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume();if(this.face)return
    out=new DynamicsCompressorNode(ac,{threshold:-16,ratio:3});out.connect(ac.destination);const n=ac.sampleRate*4;if(!noise){noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);let b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b=.985*b+.015*w;d[i]=w*.3+b*4}}
    this.face=place(7);const loop=(type,f,q,to)=>{const s=new AudioBufferSourceNode(ac,{buffer:noise,loop:true}),k=new BiquadFilterNode(ac,{type,frequency:f,Q:q}),g=new GainNode(ac,{gain:0});s.connect(k).connect(g).connect(to);s.start(0,Math.random()*3);running.push(s);return {g,k}}
    this.wind=[[-60,20,-40],[70,14,30]].map(p=>{const o=place(40);V(o,...p);return loop('bandpass',360,.5,o)});this.breath=loop('lowpass',300,.6,this.face);this.move=loop('lowpass',70,1.,this.face)
  }
  // 울리던 것과 울리기로 한 것을 모두 거둔다. 다음 손님이 앞사람의 종소리를 듣지 않는다
  stop(){bells.forEach(clearTimeout);running.forEach(s=>s.stop());bells=[];running=[];out?.disconnect();this.face=null;ac?.suspend()}
  update(cam,face,{rush,veil,state,time}){
    if(!this.face)return
    const m=cam.matrixWorld.elements,l=ac.listener,t=ac.currentTime,set=(a,v)=>a?.setTargetAtTime?.(v,t,.02)
    set(l.positionX,m[12]);set(l.positionY,m[13]);set(l.positionZ,m[14]);set(l.forwardX,-m[8]);set(l.forwardY,-m[9]);set(l.forwardZ,-m[10]);set(l.upX,m[4]);set(l.upY,m[5]);set(l.upZ,m[6]);V(this.face,face.x,face.y,face.z+3)
    // 들숨과 날숨. 날숨이 얼굴로 온다
    const b=Math.sin(time*.9),o=Math.max(0,-b);this.breath.g.gain.setTargetAtTime(.10+.42*o*o,t,.15);this.breath.k.frequency.setTargetAtTime(220+520*o,t,.2)
    this.move.g.gain.setTargetAtTime(state==='rise'||state==='carry'?.75:Math.min(.6,rush*1.6),t,.3);this.wind.forEach((w,i)=>{w.g.gain.setTargetAtTime(.16+.10*Math.sin(time*(.31+i*.12)+i*2)+veil*.18,t,.4);w.k.frequency.setTargetAtTime(330+130*Math.sin(time*.23+i),t,.5)})
  }
  hum(f,len,v=.30){const t=ac.currentTime,g=new GainNode(ac,{gain:0}),k=new BiquadFilterNode(ac,{type:'lowpass',frequency:320,Q:1.4});g.gain.linearRampToValueAtTime(v,t+.35);g.gain.setValueAtTime(v,t+len-.5);g.gain.linearRampToValueAtTime(0,t+len);for(const [m,a] of [[1,.7],[2,.35],[3,.16],[.5,.4]]){const o=new OscillatorNode(ac,{type:'triangle',frequency:f*m}),q=new GainNode(ac,{gain:a});o.frequency.linearRampToValueAtTime(f*m*1.16,t+len*.45);o.frequency.linearRampToValueAtTime(f*m*.94,t+len);o.connect(q).connect(k);o.start(t);o.stop(t+len+.1)}k.connect(g).connect(this.face)}
  bell(f=880,v=.09){const t=ac.currentTime,p=place(3);V(p,this.face.positionX.value,this.face.positionY.value+6,this.face.positionZ.value-2);for(const [m,a,d] of [[1,1,3.2],[2.76,.5,1.9],[5.4,.24,1.],[8.9,.1,.4]]){const o=new OscillatorNode(ac,{frequency:f*m}),g=new GainNode(ac,{gain:0});g.gain.linearRampToValueAtTime(v*a,t+.004);g.gain.exponentialRampToValueAtTime(.0003,t+d);o.connect(g).connect(p);o.start(t);o.stop(t+d+.1)}}
  brush(v,side){if(!this.face)return;const t=ac.currentTime,s=new AudioBufferSourceNode(ac,{buffer:noise}),k=new BiquadFilterNode(ac,{type:'bandpass',frequency:2600,Q:.6}),g=new GainNode(ac,{gain:0}),p=new StereoPannerNode(ac,{pan:side*.6});g.gain.linearRampToValueAtTime(.05*v,t+.01);g.gain.exponentialRampToValueAtTime(.0003,t+.09);s.connect(k).connect(g).connect(p).connect(out);s.start(t,Math.random()*3,.12)}
  cue(e){if(!this.face)return;if(e==='wake')this.hum(62,2.6);if(e==='play')this.hum(78,1.5,.24);if(e==='carry')this.hum(70,2.2,.34);if(e==='topL'||e==='topR')this.hum(e==='topL'?92:104,.9,.2);if(e==='roof')bells=[0,320,640].map((d,i)=>setTimeout(()=>this.bell([880,1175,1320][i]),d))}
}
