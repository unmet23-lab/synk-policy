// Fetches the photographs and hands them to the graphics chip.
export const sheets=['cut','air','grain','gear'],peaks=['moak','jiri','seorak','halla','crater']
const spots=['cut','air','gear']
// small: for phones, which show less of each photograph and have less room to keep it.
export async function gather(base,small=false){
  const url=n=>new URL('art/'+n,base).href,got={}
  await Promise.all([...sheets,...peaks].map(async n=>{const r=await fetch(url(n+'.webp'));if(!r.ok)throw Error('load '+n);const less=small&&{air:1024,moak:1600,jiri:1600,seorak:1600,halla:1600,crater:1600}[n];got[n]=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',...(less?{resizeWidth:less,resizeQuality:'high'}:{})})}))
  const at=Object.fromEntries(await Promise.all(spots.map(async n=>{const r=await fetch(url(n+'.json'));if(!r.ok)throw Error('load '+n);return [n,await r.json()]})))
  return {got,at}
}
export function hang(gpu,{got,at}){
  const gl=gpu.gl,sharp=gl.getExtension('EXT_texture_filter_anisotropic'),art={at}
  for(const [n,image] of Object.entries(got)){
    const t=art[n]=gpu.texture(image.width,image.height,{mips:true});gpu.upload(t,image);gpu.mips(t)
    if(n==='grain'){gl.bindTexture(gl.TEXTURE_2D,t.id);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);if(sharp)gl.texParameterf(gl.TEXTURE_2D,sharp.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))}
    image.close?.()
  }
  return art
}
