// The desktop game renames private exports between releases. Translate
// them only in Vesper's view of the module, preserving the live objects.
export function bindings(m){
  // Steam 27749666 kept the previous renderer, ships and actor types.
  // Territory refresh, drone names and equipment moved together. Match
  // the entire layout before exposing any mutable tables to the mod.
  if(m.DO?.wildDog && typeof m.hE?.prototype?.update==='function' &&
     typeof m.jb?.raider?.setup==='function' && m.AB?.corvette && m.AB.lander?.ai==='descend' &&
     typeof m.TP==='function' && typeof m.n3==='function' && typeof m.eE==='function' &&
     typeof m.hy==='function' && typeof m.r==='function' && typeof m.ab8?.swapWeapon==='function' &&
     m.Jz?.quad?.props?.body && typeof m.g7?.spawnDrone==='function' &&
     typeof m.Jx==='function' && m.Jx('local.vesper:razor')==='local.vesper:raiderRazor')return {
    ...m,hN:m.jb,VK:m.AB,OJ:m.TP,RW:m.Xv,qe:m.sj,qf:m.sk,a0w:m.ab8,a0y:m.aba,oM:m.qO,
    EP:m.Jz,EN:m.Jx,fy:m.g7,lr:m.n3,e1:m.eE,o8:m.hy,g:m.r,a0X:m.abA,a0_:m.abD,v7:m.sX,E2:m.IC,
    rendererBuild:27744807
  }
  // Steam 27744807. The renderer changed together with the game module.
  // Use the matching pair of assets and leave the game's exports intact.
  if(m.DO?.wildDog && typeof m.hE?.prototype?.update==='function' &&
     typeof m.jb?.raider?.setup==='function' && m.AB?.corvette && m.AB.lander?.ai==='descend' &&
     typeof m.TL==='function' && typeof m.n3==='function' && typeof m.eE==='function' &&
     typeof m.hy==='function' && typeof m.r==='function' && typeof m.ab4?.swapWeapon==='function' &&
     m.Jv?.quad?.props?.body && typeof m.g7?.spawnDrone==='function' &&
     typeof m.Jt==='function' && m.Jt('local.vesper:razor')==='local.vesper:raiderRazor')return {
    ...m,hN:m.jb,VK:m.AB,OJ:m.TL,RW:m.Xr,qe:m.sj,qf:m.sk,a0w:m.ab4,a0y:m.ab6,oM:m.qO,
    EP:m.Jv,EN:m.Jt,fy:m.g7,lr:m.n3,e1:m.eE,o8:m.hy,g:m.r,a0X:m.abw,a0_:m.abz,v7:m.sX,E2:m.Iy,
    rendererBuild:27744807
  }
  // Steam 27638004. Settings and the opposing-unit check moved too.
  // Check the drone name conversion before writing any flight slots.
  if(m.AU?.wildDog && typeof m.i5?.prototype?.update==='function' &&
     typeof m.i6?.raider?.setup==='function' && m.XH?.corvette && m.XH.lander?.ai==='descend' &&
     typeof m.Ql==='function' && typeof m.lS==='function' && typeof m.e5==='function' &&
     typeof m.oB==='function' && typeof m.r==='function' && typeof m.a2I?.swapWeapon==='function' &&
     m.Go?.quad?.props?.body && typeof m.fE?.spawnDrone==='function' &&
     typeof m.Gm==='function' && m.Gm('local.vesper:razor')==='local.vesper:raiderRazor')return {
    ...m,hN:m.i6,VK:m.XH,OJ:m.Ql,RW:m.TK,qe:m.qM,qf:m.qN,a0w:m.a2I,a0y:m.a2K,oM:m.pi,
    EP:m.Go,EN:m.Gm,fy:m.fE,lr:m.lS,e1:m.e5,o8:m.oB,g:m.r,a0X:m.a37,a0_:m.a3a,v7:m.rn,E2:m.Fz
  }
  // Steam 27560714. In particular, lw is now a wave predicate, not the
  // operation that starts a feud. Check the combat and ship tables first.
  if(m.zI?.wildDog && typeof m.hS?.prototype?.update==='function' &&
     typeof m.hT?.raider?.setup==='function' && m.W3?.corvette && m.W3.lander?.ai==='descend' &&
     typeof m.O$==='function' && typeof m.ly==='function' && typeof m.oe==='function' &&
     typeof m.a0S?.swapWeapon==='function' && m.F5?.quad?.props?.body && typeof m.F3==='function')return {
    ...m,hN:m.hT,VK:m.W3,OJ:m.O$,RW:m.Sf,qe:m.ql,qf:m.qm,a0w:m.a0S,a0y:m.a0U,oM:m.oT,
    EP:m.F5,EN:m.F3,fy:m.fA,lr:m.ly,o8:m.oe,a0X:m.a1h,a0_:m.a1k,v7:m.vm,E2:m.Ei
  }
  // The 0734 and 1918 builds share this layout.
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
const known=['boot-BXxf1g9f.js','boot-CV1g4MUk.js','boot-CrqmEBoS.js','boot-edMHXMsK.js','boot-Bz8EROwG.js','boot-6XlmGVVQ.js','boot-C3iwc6_q.js']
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
