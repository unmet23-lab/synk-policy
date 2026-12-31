// 소리는 모두 난 자리에서 난다(카메라가 귀). 닿는 순간에는 낮은 울림과 진동이 함께 온다.
let ac,out,noise,streams={},wind,low,side=1
// 거울로 볼 때는 화면이 좌우로 뒤집히므로 소리도 뒤집는다
export const mirror=on=>{side=on?-1:1}
const place=p=>{const n=new PannerNode(ac,{panningModel:'HRTF',distanceModel:'inverse',refDistance:1.1,rolloffFactor:.9,positionX:p[0]*side,positionY:p[1],positionZ:p[2]});n.connect(out);return n}
const env=(g,t,a,peak,d)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0004,t+a+d)}
export function start(){
  if(ac)return ac.resume()
  ac=new (window.AudioContext||window.webkitAudioContext)();out=new DynamicsCompressorNode(ac,{threshold:-14,ratio:3});out.connect(ac.destination)
  const n=ac.sampleRate*3;noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);let b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b=.985*b+.015*w;d[i]=w*.35+b*4}
  const loop=(type,f,q,p)=>{const s=new AudioBufferSourceNode(ac,{buffer:noise,loop:true,loopStart:Math.random()}),k=new BiquadFilterNode(ac,{type,frequency:f,Q:q}),g=new GainNode(ac,{gain:0}),o=place(p);s.connect(k).connect(g).connect(o);s.start(0,Math.random()*2);return {g,o,k}}
  for(const s of ['L','R'])streams[s]=[loop('bandpass',1900,.6,[0,0,-2]),loop('bandpass',620,.9,[0,0,-2])]
  wind=loop('lowpass',420,.4,[0,.6,-2]);low=loop('lowpass',95,.8,[0,-1,-2]);ac.resume()
}
const put=(o,p)=>{const t=ac.currentTime;for(const [k,i] of [['positionX',0],['positionY',1],['positionZ',2]])o[k].setTargetAtTime(i?p[i]:p[0]*side,t,.04)}
export function ambient(b,grow,foot,t){
  if(!ac)return
  const T=ac.currentTime,k=b?grow:0
  for(const s of ['L','R']){const v=b&&b.arms[s].vis>.35&&foot[s]?Math.max(0,k-.5)*2:0;streams[s].forEach((q,i)=>{q.g.gain.setTargetAtTime(v*(i?.17:.10),T,.2);if(foot[s])put(q.o,foot[s])})}
  wind.g.gain.setTargetAtTime(k*(.075+.035*Math.sin(t*.0006)),T,.4);if(b)put(wind.o,b.crown)
  low.g.gain.setTargetAtTime(grow>0&&grow<.9?.55*Math.sin(Math.PI*Math.min(1,grow/.9)):0,T,.15);if(b)put(low.o,[b.hips[0],b.floor,b.hips[2]])
}
function thud(p,k=1){const t=ac.currentTime,o=new OscillatorNode(ac,{type:'triangle',frequency:92}),g=new GainNode(ac),q=place(p);o.frequency.exponentialRampToValueAtTime(38,t+.22);env(g,t,.006,.75*k,.34);o.connect(g).connect(q);o.start(t);o.stop(t+.45);puff(p,.10*k,520,.07)}
function puff(p,v,f,d,type='lowpass',to){const t=ac.currentTime,s=new AudioBufferSourceNode(ac,{buffer:noise}),k=new BiquadFilterNode(ac,{type,frequency:f,Q:.7}),g=new GainNode(ac);if(to)k.frequency.exponentialRampToValueAtTime(to,t+d);env(g,t,.008,v,d);s.connect(k).connect(g).connect(place(p));s.start(t,Math.random()*2,d+.1)}
// 정자 처마의 풍경
function bell(p,f=1180,v=.10){const t=ac.currentTime,q=place(p);for(const [m,a,d] of [[1,1,2.8],[2.76,.5,1.7],[5.4,.26,.9],[8.93,.12,.4]]){const o=new OscillatorNode(ac,{frequency:f*m}),g=new GainNode(ac);env(g,t,.002,v*a,d);o.connect(g).connect(q);o.start(t);o.stop(t+d+.1)}}
export const hello=()=>{if(ac)thud([0,-.3,-1],.5)}
const shake=v=>{try{navigator.vibrate?.(v)}catch{}}
let last=0
export function step(p,k){if(!ac||performance.now()-last<90)return;last=performance.now();puff(p,.13*k,900,.05);shake(4)}
export function play(name,p){
  if(name==='land')shake([18]);else if(name==='head'||name==='across')shake([30,40,16]);else if(name==='caught')shake([45,30,45]);else if(name==='cloud')shake([70]);else if(name==='hop')shake(8)
  if(!ac||!p)return
  if(name==='hop'||name==='leap')puff(p,.10,500,.16,'bandpass',name==='leap'?2200:1300)
  if(name==='land')thud(p,.55)
  if(name==='head'){thud(p,.9);bell(p,1180);setTimeout(()=>ac&&bell(p,1480,.05),260)}
  if(name==='across')thud(p,1)
  if(name==='caught'){thud(p,1.25);bell(p,880,.07)}
  if(name==='splash')puff(p,.26,1500,.32,'bandpass',500)
  if(name==='cloud')puff(p,.30,900,.7,'lowpass',120)
  if(name==='fall')puff(p,.09,700,.6,'bandpass',220)
  if(name==='summit')[0,170,340].forEach((d,i)=>setTimeout(()=>ac&&bell(p,[1180,1480,1770][i],.08),d))
  if(name==='open')bell(p,1480,.035)
}
