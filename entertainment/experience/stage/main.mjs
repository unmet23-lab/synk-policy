// Ten of me, in my own room: when the round goes on, and what stands written in the mirror.
import {page,signs,trouble} from './words.mjs'
import {mirror,prepare} from './shell.mjs'
import {Show} from './show.mjs'
import {Band} from './band.mjs'
import {PHRASE,LEARN,HUSH,DROP,UNISON,POSE,GONE,TEN,beats} from './plan.mjs'
import {film} from './film.mjs'

const band=new Band()
let held=0,slow=0
mirror({
  page,trouble,band,file:'열명의나',
  warm:gpu=>Show.warm(gpu),
  make:(gpu,w,h,size)=>new Show(gpu,w,h,size),
  open(){held=slow=0},
  see(m,picture,detect,age){
    const b=m.show.see(picture,detect)
    if(m.at==='find'){
      // Behind a desk nobody can step back. A person seen to the waist is welcome too.
      held=b?.whole&&b.top>0||b&&performance.now()-m.since>6000?held+1:0;if(held>12){held=0;slow=0;m.go('ready')}
    }else if(m.at==='ready'){
      slow=b?0:slow+1;if(slow>30){slow=held=0;m.go('find');return}
      held=b&&b.raised>.02?held+1:0;if(held>=3){held=0;band.wake();band.start();prepare();m.go('play')}
    }
    if(m.at==='play')m.show.step(band.beat-beats(age))
  },
  paint(m,{t,dt}){
    const {show,at}=m,beat=at==='play'?band.beat:-1
    show.roam=at!=='find';show.aim(dt);sign(m,beat)
    show.calm=at==='find'?.42:at==='ready'?.72:1;show.paint(beat,t)
    if(at!=='play')return false
    show.people.forEach(p=>band.place(p.part||0,show.across(p.lamp.x)));return beat>=GONE+.6
  },
  film:(m,{mark})=>film({show:m.show,band,mark}),
})
function sign(m,beat){
  const {show,at}=m,s=show.stage.sign,wait=(performance.now()-m.since)/1000;let lines=null,light=.94
  if(at==='find')lines=show.body&&wait>3&&!show.body.whole?signs.whole:m.touch?signs.stand:signs.back
  else if(at==='ready')lines=signs.arms
  else if(at==='play'){
    if(beat<LEARN)lines=beat%(PHRASE*2)<PHRASE?signs.dance:signs.aside
    else if(beat<HUSH)lines=[String(Math.min(TEN,show.copies.length+1))]
    else if(beat<DROP)light=0
    else if(beat<DROP+5)lines=signs.follow
    else if(beat>=UNISON&&beat<UNISON+4)lines=signs.all
    else if(beat>=POSE-8&&beat<POSE-4)lines=signs.pose
    else if(beat>=POSE-4&&beat<POSE)lines=[String(4-Math.floor(beat-POSE+4))]
    else light=0
  }else light=0
  if(lines)s.write(lines,m.portrait())
  s.light+=(light*(lines?1:0)-s.light)*.3
}
