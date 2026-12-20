// Form a moving screen with existing infantry. The engine still chooses
// targets, handles hits and dodges, and moves every soldier along a nav path.
import {chassis} from './shells.js'
const ns='local.vesper:',priest=ns+'cantor',tag='mod:'+ns+'screen'
const priority=[ns+'cairn',ns+'pall',ns+'needle',ns+'regent']
const modes=new Set(['assault','overwatch','suppress','flank','escort','guard'])
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const active=u=>u?.alive&&!u.dead&&!u.downed&&!u.indoors&&!u.extracted&&!u.boarded&&u.pos
function ready(u,g){
  const ai=u.ai
  return active(u)&&!u.calm&&!u.neutral&&!u.fled&&!u.mounted&&!u.isVehicle&&!u.civilian&&
    !u.law&&!ai?.fixed&&!ai?.def&&!ai?.loot&&modes.has(ai?.mode)&&
    (ai.mode!=='guard'||u.target||u.team?.contact?.target?.alive)&&
    !(u.pinned>g.time||u.frozen>g.time||u.panicRun>g.time||u.forceProne>g.time)&&
    (!u.order||u.order.type==='move')&&typeof u.setPath==='function'&&typeof u.hostileBrain==='function'
}
function stop(u){
  if(u.order?.[tag]){
    u.order=null
    u.path=null
  }
}
// Use the game's stationary guard behaviour just for a movement decision.
// Restore the real mode before the next frame or any save. This leaves the
// normal combat tick, stance, focus fire and path following in the engine.
function station(u,g){
  const base=u.hostileBrain,own=Object.hasOwn(u,'hostileBrain')
  const plan={g,base,own,until:0,wait:0,back:0}
  plan.steer=function(dt,game){
    if(game!==g||game.time>plan.until||!ready(this,game))return base.call(this,dt,game)
    const ai=this.ai,mode=ai.mode,home=ai.home
    ai.mode='guard'
    if(home)ai.home=null
    try{return base.call(this,dt,game)}
    finally{
      if(ai.mode==='guard')ai.mode=mode
      if(home)ai.home=home
    }
  }
  u.hostileBrain=plan.steer
  return plan
}
function move(u,plan,x,z,dt){
  const {g}=plan,n=g.nav
  plan.until=g.time+.8
  plan.wait-=dt
  const delta=Math.hypot(x-u.pos.x,z-u.pos.z)
  if(delta<1.65){
    stop(u)
    if(!u.order||u.order.type==='move')u.path=null
    return
  }
  if(plan.wait>0)return
  if(u.order?.[tag]&&u.path?.length&&Math.hypot(plan.x-x,plan.z-z)<2.4)return
  const cell=n.nearestFree(x,z,4)
  plan.wait=.85
  if(!cell){stop(u);return}
  const a=n.minX+cell[0]+.5,b=n.minZ+cell[1]+.5
  if(!Number.isFinite(a+b)||Math.hypot(x-a,z-b)>5){stop(u);return}
  const route=n.findPath(u.pos.x,u.pos.z,a,b)
  if(!route||route.length<2){stop(u);return}
  u.setPath(route)
  u.order={type:'move',x:a,z:b,[tag]:true}
  plan.x=x;plan.z=z
}
function threat(g,c,escorts){
  let p,best=Infinity
  // Native acquired targets include threats on a flank. Do not give the
  // formation knowledge of hidden players or set a shooting target.
  for(const u of [c,...escorts]){
    const t=u.target
    if(!active(t))continue
    const d=distance(c.pos,t.pos)
    if(d<best){best=d;p=t.pos}
  }
  return p??g.assaultGoal?.(c)
}
export function formation(){
  const plans=new Map()
  function release(u){
    const p=plans.get(u)
    if(!p)return
    stop(u)
    if(u.hostileBrain===p.steer){
      if(p.own)u.hostileBrain=p.base
      else delete u.hostileBrain
    }
    plans.delete(u)
  }
  function remove(u){
    release(u)
    for(const [guard,p] of plans)if(p.leader===u)release(guard)
  }
  function reset(){for(const u of plans.keys())release(u)}
  function duty(u){
    const p=plans.get(u)
    if(p)return p.leader===u?'Rear guard · '+p.count+' escort'+(p.count===1?'':'s'):'Shielding Cantor'
  }
  function update(g,line,dt){
    if(!g.nav?.findPath||!g.nav.nearestFree||!Number.isFinite(g.time)||g.extracting){reset();return}
    const mobile=line.filter(u=>ready(u,g))
    const groups=mobile.filter(u=>u.role===priest).map(c=>({c,escorts:[]}))
    const pool=mobile.filter(u=>priority.includes(chassis(u)))
    // Give each Cantor a first guard before assigning anyone a second.
    // Prefer the existing pair to avoid swapping positions every tick.
    for(let pass=0;pass<2;pass++)for(const {c,escorts} of groups){
      let best=Infinity,index=-1
      for(const [i,u] of pool.entries()){
        const d=distance(c.pos,u.pos)
        if(d>36)continue
        const score=d+priority.indexOf(chassis(u))*8-(plans.get(u)?.leader===c?18:0)
        if(score<best){best=score;index=i}
      }
      if(index!==-1)escorts.push(...pool.splice(index,1))
    }
    const used=new Set()
    function assign(u,c,count){
      let p=plans.get(u)
      if(p&&p.g!==g){release(u);p=null}
      if(!p){p=station(u,g);plans.set(u,p)}
      p.leader=c;p.count=count
      used.add(u)
      return p
    }
    for(const {c,escorts} of groups){
      if(!escorts.length)continue
      const goal=threat(g,c,escorts)
      if(!goal)continue
      const d=distance(c.pos,goal)
      if(!Number.isFinite(d)||d<.01)continue
      const dx=(goal.x-c.pos.x)/d,dz=(goal.z-c.pos.z)/d
      const forward=u=>(u.pos.x-c.pos.x)*dx+(u.pos.z-c.pos.z)*dz
      const depth=Math.min(...escorts.map(forward))
      const p=assign(c,c,escorts.length)
      const los=g.nav.los?.(c.pos.x,c.pos.z,goal.x,goal.z)!==false
      // Keep at least eight metres behind the screen while advancing.
      // A close attack prompts one short retreat, then a stand and fight.
      p.back=Math.max(0,p.back-dt)
      if(d<24&&p.back<=0){
        p.fall={x:c.pos.x-dx*6,z:c.pos.z-dz*6}
        p.back=9
      }
      const advance=Math.max(0,Math.min(7,depth-8,d-(los?41:24)))
      if(p.back>5&&p.fall)move(c,p,p.fall.x,p.fall.z,dt)
      else move(c,p,c.pos.x+dx*advance,c.pos.z+dz*advance,dt)
      const front=Math.max(1,Math.min(d*.58,12+Math.min(4,Math.max(0,d-42))))
      // Preserve left/right order while turning to face a flanker.
      const side=u=>(u.pos.z-c.pos.z)*dx-(u.pos.x-c.pos.x)*dz
      escorts.sort((a,b)=>side(a)-side(b))
      for(const [i,u] of escorts.entries()){
        const offset=escorts.length===1?0:(i?1:-1)*Math.min(3.8,front*.45)
        move(u,assign(u,c,0),c.pos.x+dx*front-dz*offset,c.pos.z+dz*front+dx*offset,dt)
      }
    }
    for(const u of plans.keys())if(!used.has(u))release(u)
    // An old move marker can survive a live reload. Clear only our orders.
    for(const u of line)if(!used.has(u)&&u.order?.[tag])stop(u)
  }
  return {duty,update,remove,reset}
}
