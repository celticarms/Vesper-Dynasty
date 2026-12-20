// Enemy space classes are private to the tested Dropnauts desktop build.
// Their props use the normal asset registry, with the bow facing +X.
import {dressFleet} from './models.js'
const owner='local.vesper:dynasty'
export const fleetProps=[
  {id:'local.vesper:nightspire',name:'Nightspire',bbox:[124,44,84]},
  {id:'local.vesper:wing',name:'Razor',bbox:[23,5,18]},
  {id:'local.vesper:descent',name:'Descent Gate',bbox:[13,4.2,9]}
]
const [ship,wing,gate]=fleetProps
const hull=({id,name,bbox})=>({name,prop:id,bbox:[...bbox]})
let installed=false

export function installFleet(core){
  const ships=core?.VK
  if(!ships?.corvette||ships.lander?.ai!=='descend'||!Object.isExtensible(ships))return false
  // A single tomb ship fights at corvette range. The two Razors are the
  // entire escort, with no launch timer or replenishment during combat.
  ships[ship.id]={...hull(ship),hp:825,speed:40,turn:.28,capital:true,
    ai:'standoff',pref:545,evasion:.045,gun:{range:795,dmg:10,rof:1,acc:.45,guns:2},
    salvage:62,bounty:78,rep:3}
  ships[wing.id]={...hull(wing),hp:80,speed:177,turn:1.9,small:true,
    ai:'strafe',evasion:.30,gun:{range:520,dmg:5,rof:.52,acc:.41,guns:1},
    salvage:8,bounty:10,rep:1}
  ships[gate.id]={...ships.lander,...hull(gate),troops:[3,5]}
  installed=true
  return true
}

// Call from the Dynasty branch of canEncounter. Native space.start has
// already decided how many dropships, if any, are bound for the surface.
export function configureFleet(options){
  if(!installed||!options||(options.faction&&options.faction!==owner))return
  options.fleet=[[ship.id,1],[wing.id,2]]
}

export function dressLanders(c){
  const battle=c?.encounter
  if(!installed||battle?.faction!==owner)return
  for(const foe of battle.foes||[]){
    // Only the native lander spawn supplies an exit waypoint. Preserve
    // that route, flight progress, HP and ID even across save and reload.
    if(foe.cls==='lander'&&foe.faction===owner&&foe.exit)foe.cls=gate.id
  }
}

// The ship view draws all tracers in one instanced batch. Reuse its
// geometry, direction, timing and per-instance colour buffer. Only enemy
// gunfire has this orange tint. Player fire and missiles keep their colours.
export function fleetView(){
  const bound=new WeakSet()
  return {update(dt,view){
    if(view.campaign?.encounter?.faction!==owner)return
    for(const layer of view.ext||[]){
      dressFleet(layer,view.t)
      if(!(layer.ships instanceof Map)||bound.has(layer)||typeof layer.seg!=='function'||
          !layer.col?.isColor||!layer.dash?.isInstancedMesh)continue
      const seg=layer.seg,jade=layer.col.clone().setHex(0x42ff81)
      layer.seg=function(slot,width,color,fade){
        if(view.campaign?.encounter?.faction===owner&&color?.getHex?.()===0xffa070)
          return seg.call(this,slot,width*1.55,jade,fade)
        return seg.call(this,slot,width,color,fade)
      }
      bound.add(layer)
    }
  }}
}
