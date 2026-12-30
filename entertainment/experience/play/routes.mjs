// Identical fragments work on a static host and during an in-page replay.
const player='/entertainment/experience/play/'
export const routes=Object.freeze({
  ocean:'/calm/?room=whale',stage:player+'#stage',climb:player+'#climb',
  harbor:player+'#harbor',river:player+'#river'
})
export const web=globalThis.document?.documentElement.dataset.edition==='web'
