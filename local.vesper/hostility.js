// Ordinary extra factions do not join the six-power war automatically.
// Use the same war records as Voraxis. Only pairs involving Vesper change.
const owner='local.vesper:dynasty'
const pair=(a,b)=>a<b?a+'|'+b:b+'|'+a
const zero={enumerable:true,configurable:true,get:()=>0,set(){}}
const forces=(c,id)=>c.systems.some(s=>s.owner===id)||c.war.armies?.some(a=>a.key===id)

export function hostility(){
  let war,feud
  const protectedPairs=new WeakSet()
  function bind(core){
    war=Object.values(core).find(m=>typeof m?.joinWar==='function'&&typeof m?.worldHolder==='function')
    if(typeof core.lr==='function'&&typeof core.e1==='function'&&typeof core.o8==='function')feud=core.lr
    return !!(war&&feud)
  }
  function campaign(c){
    const w=c?.war
    if(!war||!Array.isArray(w?.members)||!w.rel||!c.factions||!c.systems?.length)return
    const f=c.factions[owner]??={log:[],tributes:0}
    Object.assign(f,{rep:-100,war:true,forever:true,stance:'war',pact:false,
      ally:false,vassal:null,nap:0,ceasefire:0})
    if(!w.members.includes(owner)){
      const rel=Object.fromEntries(w.members.map(id=>[id,'war']))
      war.joinWar(c,owner,{armies:true,rel})
    }
    for(const id of w.members){
      if(id===owner)continue
      const r=w.rel[pair(id,owner)]
      // Voraxis may already own this pair. Newly loaded saves have plain
      // JSON fields, so install the guard again after restoration.
      if(!r||protectedPairs.has(r)||Object.getOwnPropertyDescriptor(r,'st')?.get)continue
      if(!Object.isExtensible(r))continue
      Object.defineProperties(r,{
        st:{configurable:true,enumerable:true,get(){
          return forces(c,id)&&forces(c,owner)?'war':'hostile'
        },set(){}},
        wt:zero,truce:zero
      })
      protectedPairs.add(r)
    }
    const list=c.treaties?.list
    if(Array.isArray(list))for(let i=list.length-1;i>=0;i--){
      if(list[i]?.a===owner||list[i]?.b===owner)list.splice(i,1)
    }
  }
  function tactical(g){
    if(!feud||!g?.site||!g.enemies?.some(u=>u.alive&&u.faction===owner))return
    // The native feud operation is symmetric, invalidates target caches,
    // and respects the engine's restrictions on protected encounters.
    for(const u of g.enemies){
      const other=u.faction
      if(!other||other===owner||!u.alive||u.civilian||u.neutral||u.side!=='hostile')continue
      if(!g.feuds?.get(owner)?.has(other))feud(g,owner,other)
    }
  }
  return {bind,campaign,tactical}
}
