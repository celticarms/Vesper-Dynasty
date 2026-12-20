// DRONES supplies the actual flying bodies. In this build the enemy drone
// catalogue and its initial d_* soldier slots are created before mods load.
// Only install our own namespaced slots when both native hooks are available.
const ns='local.vesper:'
const frames=[
  {key:'wisp',kind:ns+'raiderWisp',role:'spotter',fallback:'runner',shell:'needle',gun:'needleGun',threat:2.4,unlock:2},
  {key:'razor',kind:ns+'raiderRazor',role:'gunship',fallback:'heavy',shell:'cairn',gun:'splinter',threat:4.2,unlock:4}
]
const slot=f=>ns+f.key+'Slot'
const installed=new WeakSet()

export function flightRole(u){
  if(!u?.isDrone||u.consumed||u.side!=='hostile')return null
  const frame=frames.find(f=>u.kind===f.kind||u.enemyKind===ns+f.key)
  return frame?slot(frame):null
}

// Native drones use metal impact FX but skip the infantry unitHit event.
// Play feedback only when this specific frame has actually lost hull.
function feedback(api,u){
  const damage=u.damage
  if(typeof damage!=='function'||!api.playSound)return
  let last=-Infinity,index=0
  u.damage=function(...args){
    const hp=this.hp,result=damage.apply(this,args)
    if(this.hp<hp&&(this.dead||this.t-last>=.095)){
      last=this.t
      const sound=ns+(this.dead?'death':'hit')+(1+index++%3)
      api.playSound(sound,{x:this.pos.x,z:this.pos.z})
    }
    return result
  }
}

function prepare(api,u,f){
  if(flightRole(u)!==slot(f))return
  u.role=slot(f)
  u.droneRole=f.role
  u.weaponKey=u.def.weapon
  feedback(api,u)
  // Native live-save reconciliation removes discarded enemy replacements
  // through removeFrom. A drone's own remove also unregisters it from drones.
  if(!u.removeFrom&&typeof u.remove==='function')u.removeFrom=function(g){
    if(!this.removed)this.remove(g)
  }
  const brain=u.brain
  if(typeof brain!=='function')return
  let scan=0
  u.brain=function(drone,dt,g){
    // The built-in drone search omits faction. Use the engine's full search
    // for local feuds, retaining its line-of-sight and fog checks.
    if(!drone.calm&&!drone.order&&g.feuds?.get(drone.faction)?.size&&(scan-=dt)<=0){
      scan=.4
      const target=g.findTarget?.(drone,drone.w.range)
      if(target?.alive&&target!==drone&&!drone.fogHides?.(target,g))drone.target=target
    }
    brain.call(this,drone,dt,g)
    const target=drone.target
    if(f.role!=='gunship'||!target?.alive||drone.calm||drone.order||drone.ai?.mode==='guard')return
    // Strike along the approach bearing in long, narrow passes. Native
    // flight still controls acceleration, banking, aim and altitude.
    const p=target.pos,a=Math.atan2(p.z-drone.home.z,p.x-drone.home.x)
    const phase=drone.t*.78,run=24*Math.sin(phase),bank=6*Math.cos(phase)
    drone.dest={x:p.x+Math.cos(a)*run-Math.sin(a)*bank,z:p.z+Math.sin(a)*run+Math.cos(a)*bank}
  }
}

export function installFlight(api,core){
  const catalogue=core?.EP
  if(installed.has(catalogue))return true
  if(!catalogue?.quad?.props?.body||!Object.isExtensible(catalogue)||
    typeof core.EN!=='function'||typeof core.fy?.spawnDrone!=='function'||
    !api?.getTable||!api.patchTable)return false
  const types=api.getTable('ARCHETYPES'),drones=api.getTable('DRONES'),guns=api.getTable('WEAPONS')
  if(!types?.raider?.setup||!drones||!guns)return false
  const add={},entries={}
  for(const f of frames){
    const key=ns+f.key,d=drones[f.kind]
    if(catalogue[key]||types[slot(f)]||core.EN(key)!==f.kind||d?.prop!==key+'Model'||
      !guns[d.weapon]||!guns[ns+f.gun])return false
    const {threat,unlock,role,fallback}=f
    const {name:label,bbox,hp,armour,alt,speed,weapon}=d
    entries[key]={label,props:{body:d.prop},bbox,hp,armour,alt,speed,weapon,role,fallback,threat,unlock}
    add[slot(f)]={label,drone:key,threat,unlock,maxHp:hp,weapon:ns+f.gun,outfit:ns+f.shell,
      bodyLike:fallback,mode:'assault',kit:'vest',fearless:true}
  }
  try{
    api.patchTable({table:'ARCHETYPES',add})
    if(frames.some(f=>typeof types[slot(f)]?.setup!=='function'))return false
    Object.assign(catalogue,entries)
    for(const f of frames){
      const type=types[slot(f)],setup=type.setup
      type.setup=function(u,g,...args){
        const result=setup.call(this,u,g,...args)
        prepare(api,u.replacement,f)
        return result
      }
    }
    installed.add(catalogue)
    return true
  }catch(error){
    api.warn?.('Vesper flight unavailable. '+error.message)
    return false
  }
}
