// Identical fragments work on a static host and during an in-page replay.
// The whale is a room in Calm and the boss has a page of his own, so their addresses carry none.
const player='/entertainment/experience/play/'
export const routes=Object.freeze({
  ocean:'/calm/?room=whale',stage:player+'#stage',climb:player+'#climb',
  harbor:'/entertainment/experience/boss/',river:player+'#river'
})
export const web=globalThis.document?.documentElement.dataset.edition==='web'
// The language home pages link to the bare player. Calm and QR links use #works.
export const collectionHashes=Object.freeze(['','#works'])

// Preserve the visitor's language without sending them back to arbitrary referrers.
// The hash is absent from document.referrer, so target the actual list explicitly.
export function galleryFor(referrer,origin){
  if(!referrer||!origin)return null
  const source=referrer.split(/[?#]/)[0]
  for(const base of ['/entertainment/','/en/entertainment/']){
    if(source===origin+base)return base+'#experience'
    const detail=base+'experience/'
    if(source===origin+detail)return detail+'#open'
  }
  return null
}
