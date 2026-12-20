// Positional callouts like the bundled Christmas example. Presentation only.
// No combat random numbers, persistent state, or changes to the player's voices.
import {chassis} from './shells.js'
const ns='local.vesper:'
const attacks={cairn:'mark',pall:'fire',needle:'flank',regent:'crown',cantor:'ranks',barge:'armor'}
export function radio(api){
  let pending,delay,elapsed,last,until=0,caption
  const recent=new Map()
  function reset(){
    pending=null;delay=0;elapsed=0;last=''
    recent.clear()
  }
  reset()
  function offer(key,u,priority){
    if(!u?.pos||(!u.mesh?.visible&&priority!==3)||(pending&&pending.priority>=priority))return
    if(elapsed-(recent.get(key)??-Infinity)<(priority<2?26:12))return
    pending={key,u,priority,expires:elapsed+(priority>2?9:4)}
  }
  function shot(u){
    const type=u.isVehicle?'barge':chassis(u)?.slice(ns.length)
    if(!attacks[type])return
    offer(last===attacks[type]?'lock':attacks[type],u,0)
  }
  function update(dt,line,duty){
    delay-=dt;elapsed+=dt
    if(pending&&(pending.expires<elapsed||pending.key!=='lost'&&!pending.u.alive))pending=null
    for(const u of line){
      if(!u.mesh?.visible)continue
      if(u.role===ns+'cantor'&&duty(u)&&u.target&&last!=='hold')offer('hold',u,2)
      else if(u.target&&!recent.size)offer('wake',u,1)
    }
    if(!pending||delay>0||!api.playSound)return
    const now=performance.now()
    if(now<until)return // no overlapping speech at accelerated speeds
    const {key,u,priority}=pending
    if(!u.mesh?.visible&&key!=='lost')return
    pending=null
    if(caption?.(key,u)!==false)api.playSound(ns+'voice_'+key,{x:u.pos.x,z:u.pos.z,vol:.95})
    recent.set(key,elapsed)
    last=key
    delay=priority>1?6:8
    until=now+3450
  }
  function rebuilt(u){
    offer(last==='rise'||elapsed-(recent.get('rise')??-Infinity)<12?'repeat':'rise',u,3)
  }
  function broken(u){
    pending=null
    offer('lost',u,4)
  }
  return {reset,shot,update,rebuilt,broken,captions(fn){caption=fn}}
}
