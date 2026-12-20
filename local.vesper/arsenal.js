import {chassis,dynasty,identify,hull} from './shells.js'
const ns='local.vesper:'
const gun={cairn:'guardSplinter',pall:'furnace',needle:'needleGun',cantor:'chime',regent:'regentChime'}
const previous={cairn:ns+'splinter',regent:ns+'chime'}
const tint=0x49ff90,prism=0x42ff81

export function arsenal(api){
  let swap
  function equip(u){
    if(!dynasty(u))return
    const key=chassis(u)?.slice(ns.length)
    const heavy=hull(u)
    if(!heavy&&!gun[key])return
    if(!heavy){
      identify(u)
      // Dropnauts rolls a torch once per soldier and caches it on the actor.
      // Decline the kit before the night system builds its beam and light lists.
      // Clear the active flag too when restoring a previously lit soldier.
      u._torch=false
      u.torchOn=false
    }
    const name=ns+(heavy?(heavy==='barge'?'prism':heavy)+'Ray':gun[key])
    // An old save may still have the shared primary. Its variant has the
    // same magazine and model. Keep the rounds, reload and backup state.
    if(!heavy&&previous[key]&&u.weaponKey===previous[key]){
      const variant=api.getTable?.('WEAPONS')?.[name]
      if(!variant)return
      if(u.ammo?.key===u.weaponKey)u.ammo.key=name
      u.weaponKey=name
      if(!u.sidearm)u.w=variant
    }
    // Preserve a depleted primary magazine and the game's resupply state.
    // A dry Vesper uses the compact energy emitter as its backup weapon.
    if(!heavy&&u.alive&&u.weaponKey===name&&u.sidearm){
      const backup=api.getTable?.('WEAPONS')?.[ns+'needleGun']
      if(backup&&u.w!==backup){u.w=backup;u.burstLeft=backup.burst||1}
      return
    }
    if(u.weaponKey===name&&!u.sidearm&&u.w?.tracer===(heavy?prism:tint))return
    const w=api.getTable?.('WEAPONS')?.[name]
    if(!w)return
    // The game assigns a second, regional gun after constructing some
    // soldiers. Update the actual combat key, ammo, model and loot together.
    if(!heavy&&u.alive&&!u.dead&&swap&&typeof u.ensureAmmo==='function'){
      swap(u,name)
    }else{
      u.weaponKey=name
      u.w=w
      u.sidearm=false
      if(!heavy)u.ammo=null
    }
    u.burstLeft=w.burst||1
  }
  function bind(core){
    swap=core.a0w?.swapWeapon
    const templates=core.hN
    if(!templates?.raider?.setup)return
    // The same post-setup point Voraxis uses. Anonymous patrols acquire
    // their faction inside setup, so check again after the engine returns.
    for(const type of new Set(Object.values(templates))){
      const setup=type?.setup
      if(typeof setup!=='function')continue
      type.setup=function(u,g,...args){
        if(dynasty(u)&&u.ai&&!type.vehicle&&!type.drone)u.ai={...u.ai,arms:false,rpg:false}
        const result=setup.call(this,u,g,...args)
        // A native vehicle or drone starts as a soldier. The live map can
        // reveal that discarded body during the first fog pass after load.
        // Detach only the visual placeholder once replacement succeeded.
        const actual=u.replacement
        if(u.consumed&&actual?.mesh&&actual.mesh!==u.mesh&&dynasty(actual)&&
           (hull(actual)||actual.isDrone&&actual.kind?.startsWith(ns))){
          if(u.body)u.body.pool=null
          u.mesh?.removeFromParent?.()
        }
        equip(u.replacement??u)
        return result
      }
    }
  }
  const styled=new WeakSet()
  function effects(g){
    const fx=g.fx
    if(!fx?.tracer||styled.has(fx))return
    const draw=fx.tracer
    // Keep the engine's muzzle, obstruction and miss coordinates. Thicken
    // these two beams, increase their speed and lengthen the luminous tail.
    fx.tracer=function(x,y,z,a,b,c,color,...args){
      if(color!==tint&&color!==prism)return draw.call(this,x,y,z,a,b,c,color,...args)
      const big=color===prism
      const row=draw.call(this,x,y,z,a,b,c,color,big?2.55:1.72,big?.9:.76,big?335:300,true)
      this.flash?.(x,y,z,big?1.4:.64,color)
      this.flash?.(a,b,c,big?1.65:.38,color)
      return row
    }
    styled.add(fx)
  }
  function shot(u,target,hit,g){
    if(!u?.weaponKey?.startsWith?.(ns)||u.w?.tracer!==tint||!target?.pos||!g?.fx?.tracer)return
    const fx=g.fx,m=u.muzzle
    if(!m||!Number.isFinite(m.x+m.y+m.z))return
    // The engine normally samples 80% of rifle tracers. Fill the missing
    // confirmed hits only. Never draw a missed round through cover.
    const r=fx.lastTracer,i=3*r,tr=fx.tr
    const native=tr&&r>=0&&fx.lastTracerSeq===fx.seq&&tr.t[r]===0&&
      Math.hypot(tr.a[i]-m.x,tr.a[i+1]-m.y,tr.a[i+2]-m.z)<.45
    if(native)fx.styleLastTracer?.(1.85,.76,1,true)
    else if(hit){
      const p=target.pos
      fx.tracer(m.x,m.y,m.z,p.x,(p.y||0)+(target.isDrone?target.alt||4:1),p.z,tint)
    }else fx.flash?.(m.x,m.y,m.z,.55,tint)
  }
  return {bind,equip,effects,shot}
}
