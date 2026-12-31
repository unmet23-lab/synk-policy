// A squat can shorten both leg segments and the torso in the same
// proportion. Only a step also changes the location or spacing of the feet.
// Keep the reference in the last confirmed stance, including after a step
// closer. The initial vertical proportions stay fixed when a player turns.
export function resetEstimate(base){
  if(!base)return
  base.retreat=0
  base.measure=null
}
export function updateStance(base,legs,torso,shin,ground,stance){
  // Use a short running estimate for distance only. Motion still reads
  // the unsmoothed joints so that the action follows the camera.
  if(base.measure){
    const previous=base.measure
    legs+=(previous.legs-legs)*.38
    torso+=(previous.torso-torso)*.38
    shin+=(previous.shin-shin)*.38
    ground+=(previous.ground-ground)*.38
    stance+=(previous.stance-stance)*.38
  }
  base.measure={legs,torso,shin,ground,stance}
  const scale=legs/base.legs
  const upright=base.shin>.03&&Math.max(Math.abs(shin/base.shin-scale),
    Math.abs(torso/base.torso-scale))<.04*scale
  const change=legs/base.standing-1
  if(!upright||Math.abs(change)<.008){
    if(upright){
      // Average the shoe locations while the person stands. A single
      // noisy screen row must not become the new floor for the next squat.
      base.ground+=(ground-base.ground)*.4
      base.stance+=(stance-base.stance)*.4
    }
    base.retreat=0
    return upright
  }
  // Ignore ankle jitter. Near a floor-level camera a step hardly changes
  // screen height, but the feet move apart or together in the picture.
  const moved=change>0||base.ground-ground>Math.max(.0015,-.021*change)*base.standing||
    base.stance>.03&&stance<base.stance*(1-Math.max(.045,-.48*change))
  if(!moved){
    base.retreat=0
    return false
  }
  // Do not learn a shorter stance from one or two frames of a release.
  if(change<0){
    base.retreat=Math.abs(scale-base.previous)<.03?base.retreat+1:1
    base.previous=scale
    if(base.retreat<3)return false
  }
  base.standing=legs
  base.ground=ground
  base.stance=stance
  base.retreat=0
  return true
}
