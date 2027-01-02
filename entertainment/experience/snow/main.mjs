// My own floor turns into a mountain: when the ride goes on, and what stands in the sky.
import {page,signs,cue,trouble} from './words.mjs'
import {mirror,prepare} from './ten/shell.mjs'
import {Show} from './show.mjs'
import {Sound} from './sound.mjs'
import {gather,hang} from './art.mjs'
import {GONE,beats,pace} from './course.mjs'
import {film} from './film.mjs'

const band=new Sound(),small=matchMedia('(pointer:coarse)').matches
// rising: a push that may still turn out to be somebody getting up. walked: when they last walked.
let art,photos,held=0,slow=0,rising=false,walked=0
// Somebody who only stands there is taken along after a while, though not on the way back from the camera.
const PATIENCE=16,STILL=3
// Behind a desk nobody can step back. Then a cloud carries what the camera sees. A phone is
// carried around first and put down somewhere: it has to stand still before that is believed. And
// whoever keeps it in the hand gets a ride as well, in the end.
const seated=(m,moves,wait)=>m.touch?wait>8&&moves.steady>2.5||wait>24:wait>4&&moves.steady>.3||wait>8
mirror({
  page,trouble,band,file:'눈길',eases:true,
  load:async()=>{if(!art)photos??=await gather(document.baseURI,small)},
  async warm(gpu){if(!art){art=hang(gpu,photos);photos=null;gpu.keep()}await Show.warm(gpu,art)},
  lost(){art=photos=null},
  make:(gpu,w,h,size)=>new Show(gpu,w,h,size,art),
  open(){held=slow=walked=0;rising=false},
  see(m,picture,detect,age){
    const {show}=m,{moves}=show,now=performance.now()/1000,t=now-age,b=show.look(picture,detect,t,m.at==='play'?band.beat-beats(age):-1)
    if(m.at==='find'){
      held=b&&!moves.walking&&(b.whole&&b.top>0||seated(m,moves,now-m.since/1000))?held+1:0;if(held>10){held=slow=0;show.settle();m.go('ready')}
    }else if(m.at==='ready'){
      // Out of sight, or on the way back after all: then it is not yet the time to bend the knees.
      const p=b&&moves.pop(m.since/1000),meant=p?moves.meant(p):0;rising=!!p&&!meant;if(moves.walking)walked=now
      slow=b?0:slow+1;if(slow>30||meant<0||show.scene.desk&&moves.away>m.since/1000){slow=held=0;rising=false;m.go('find');return}
      if(b&&(meant>0||now-m.since/1000>PATIENCE&&now-walked>STILL)){band.wake();const s=band.start();show.begin(now+s-band.ctx.currentTime+band.lag);prepare();m.go('play')}
    }
  },
  paint(m,{t,dt}){
    const {show,at}=m,beat=at==='play'?band.beat:-1,wait=t-m.since/1000;let words=null
    if(at==='find')words=wait<.8?null:show.body&&wait>3&&!show.body.whole?signs.whole:m.touch?signs.stand:signs.back
    else if(at==='ready')words=rising||show.moves.now.bend>.55?signs.rise:show.scene.desk?signs.low:signs.bend
    else words=cue(beat,show.state)
    show.scene.points=show.tier.points*m.ease;show.paint({beat,t,dt,words,light:.94,asked:at!=='find'});if(at!=='find'||show.hears)band.follow(beat,show.state,pace(beat),show.news)
    if(!show.hears){show.hears=true;band.open(show.scene.things)}
    return at==='play'&&beat>=GONE
  },
  film:(m,{mark,portrait})=>film({show:m.show,band,mark,portrait}),
})
