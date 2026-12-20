// Private desktop exports. The 0734 and 1918 builds share this layout,
// even though the boot filename changed. Keep the previous layout too.
export function bindings(m){
  if(m.zH?.wildDog && typeof m.hP?.prototype?.update==='function' &&
     typeof m.hQ?.raider?.setup==='function' && m.W2?.corvette)return {
    ...m,hN:m.hQ,VK:m.W2,OJ:m.O_,RW:m.Se,qe:m.qk,qf:m.ql,a0w:m.a0R,a0y:m.a0T,oM:m.oS,
    EP:m.F4,EN:m.F2,fy:m.fA,lr:m.lw,o8:m.od,a0X:m.a1g,a0_:m.a1j,v7:m.vl,E2:m.Eh
  }
  if(m.zs?.wildDog && typeof m.hM?.prototype?.update==='function' &&
     typeof m.hN?.raider?.setup==='function' && m.VK?.corvette)return m
  throw Error('Unrecognised desktop exports')
}
// Resource history can be empty when the game starts from a warm cache.
// Prefer the game's own module URL so that we share its live tables.
const known=['boot-Bz8EROwG.js','boot-6XlmGVVQ.js','boot-C3iwc6_q.js']
export async function desktop(load=url=>import(url)){
  const base=new URL('./assets/',document.baseURI).href
  const candidates=new Set()
  function add(url){
    if(url?.startsWith(base)&&/^boot-[\w-]+\.js(?:\?.*)?$/.test(url.slice(base.length)))candidates.add(url)
  }
  for(const el of document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]'))add(el.href||el.src)
  for(const entry of globalThis.performance?.getEntriesByType?.('resource')??[])add(entry.name)
  for(const file of known)candidates.add(base+file)
  for(const url of candidates){
    let mod
    try{mod=await load(url)}catch{continue}
    // Once a module loads, never mix its tables with another build.
    return bindings(mod)
  }
  throw Error('Cannot load the Dropnauts boot module from '+base)
}
