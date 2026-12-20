import {dynasty,chassis} from './shells.js'

const machine=u=>dynasty(u)&&!!chassis(u)
const cries=new Set(['grunt','death','scream','groan'])

// The desktop build plays positional body sounds separately from its
// spoken dialogue. A cry has coordinates but no soldier ID. Check the
// exact source, including bodies that have left the enemy list.
export function damageAudio(api){
  const mixers=new WeakSet(),killed=new WeakSet(),last=new WeakMap()
  let strike=0,collapse=0
  function attach(g){
    const s=g?.sound
    if(!s?.cry||mixers.has(s))return
    mixers.add(s)
    function metal(x,z){
      const match=u=>u?.pos?.x===x&&u.pos.z===z&&machine(u)
      if(g.enemies?.some(match)||g.corpses?.some(match)||g.units?.some(match))return true
      const bodies=globalThis.__sys?.get?.('fx')?.bodies
      if(bodies instanceof Map)for(const u of bodies.keys())if(match(u))return true
      return false
    }
    const filters={
      cry:(kind,x,z,hostile)=>hostile&&cries.has(kind)&&metal(x,z),
      impact:(kind,x,z)=>kind==='flesh'&&metal(x,z),
      screamLayer:metal,fleshLayer:metal
    }
    for(const [key,skip] of Object.entries(filters)){
      const base=s[key]
      if(typeof base!=='function')continue
      s[key]=function(...args){
        if(skip(...args))return false
        return base.apply(this,args)
      }
    }
  }
  function play(u,kind,index){
    if(u.pos)api.playSound?.('local.vesper:'+kind+(1+index%3),{x:u.pos.x,z:u.pos.z})
  }
  function hit(u,amount,from,g,info){
    if(!machine(u)||!(amount>0)||info?.zone==='bleed')return
    attach(g)
    if(u.hp<=0||u.dead||killed.has(u))return
    const now=performance.now()
    if(now-(last.get(u)??-Infinity)<95)return
    last.set(u,now)
    play(u,'hit',strike++)
  }
  api.on('unitHit',hit)
  api.on('unitMortal',(u,from,g)=>{
    if(!machine(u))return
    attach(g)
    play(u,'hit',strike++)
  })
  api.on('unitKilled',(u,from,g)=>{
    if(!machine(u)||killed.has(u))return
    attach(g);killed.add(u)
    play(u,'death',collapse++)
  })

  function bind(core){
    const talk=core.a0X?.default
    if(talk?.name!=='barks'||typeof talk.init!=='function')return
    // This version dispatches listeners with the current callback list
    // as receiver. Match ONLY the callbacks declared by the native voice
    // system. Preserve all damage, kill credit, FX and other subscribers.
    const init=Function.prototype.toString.call(talk.init)
    for(const event of ['unitHit','unitKilled','unitDowned','barkHostile']){
      const checked=new WeakSet()
      api.on(event,function(){
        if(!Array.isArray(this)||checked.has(this)||Object.isFrozen(this))return
        checked.add(this)
        const i=this.findIndex(fn=>typeof fn==='function'&&
          init.includes('("'+event+'",'+Function.prototype.toString.call(fn)+')'))
        if(i===-1)return
        const base=this[i]
        this[i]=function vesperVoiceFilter(...args){
          if(event==='unitHit'||event==='barkHostile'){
            if(machine(args[event==='unitHit'?0:1]))return
          }else{
            const [victim,killer,g]=args
            if(machine(killer))args[1]=null
            // Leave friendly kill acknowledgements intact. Do not let
            // another machine shout a human "man down" over the shutdown.
            if(machine(victim)&&g?.enemies)args[2]=Object.create(g,{
              enemies:{value:g.enemies.filter(u=>!machine(u))}
            })
          }
          return base.apply(this,args)
        }
      })
    }
  }
  return {attach,bind}
}
