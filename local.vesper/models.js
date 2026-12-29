// Presentation only. Keep native actor roots for fog, height, animation,
// wrecks and targeting. No renderer objects go into campaign or save data.
import {chassis,dynasty,hull} from './shells.js'
import {flightRole} from './flight.js'
import {driveMesh,driveMaterial,driveBurn} from './drives.js'
const ns='local.vesper:'
const files={
  needle:'Needle',cairn:'Cairn-Guard',regent:'Hollow-Regent',cantor:'Cantor',pall:'Pallbearer',
  needleGunModel:'Needle-Driver',splinterModel:'Splinter-Array',furnaceModel:'Star-Furnace',chimeModel:'Death-Chime',
  obelisk:'Tomb-Obelisk',skimmer:'Vesper-Skimmer',barge:'Prism-Barge',wispModel:'Wisp',razorModel:'Razor-Atmospheric',
  nightspire:'Nightspire',wing:'Razor-Orbital',descent:'Descent-Gate'
}
const templates=new Map(),fitted=new WeakMap()
const weaponFor={needle:'needleGunModel',cairn:'splinterModel',pall:'furnaceModel',regent:'chimeModel',cantor:'chimeModel'}
const cellSize={obelisk:.29,skimmer:.24,barge:.24,wispModel:.105,razorModel:.22,nightspire:5,wing:.98,descent:.63}
const guns=new Set(Object.values(weaponFor))
// Scale only the additive halo. Keep the bright surfaces, the glow radius
// and the native projectile effects independent of these adjustments.
export function haloScale(key,part,node){
  if(guns.has(key)||part==='weapon')return .80
  if(!weaponFor[key])return .75 // hulls, drones and ships
  // A multi-material Blender mesh puts its original name on the parent.
  for(let p=node;p;p=p.parent){
    const name=p.userData?.name||p.name||''
    if(name.startsWith('Eye sockets')||name.startsWith('Rib cage'))return .85
  }
  return 1
}
function materials(T){
  const alloy=new T.t({vertexColors:true})
  // A little reflected light keeps silver legible in deep shade. The four
  // emission colours in the GLB stay luminous even on a night deployment.
  alloy.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.14;')
  }
  const core=new T.w({vertexColors:true,toneMapped:false})
  // The game doesn't bloom emissive props. Depth-tested soft particles
  // follow the luminous surfaces, without any fullscreen render pass.
  const aura=new T.ac({
    uniforms:{screen:{value:globalThis.innerHeight||900}},
    transparent:true,blending:2,depthTest:true,depthWrite:false,toneMapped:false,
    vertexShader:[
      'attribute float radius; attribute float strength; uniform float screen; varying float power;',
      'void main(){',
      'vec4 v=modelViewMatrix*vec4(position,1.);',
      'float r=radius*length(modelViewMatrix[0].xyz); v.z+=r*.18;',
      'gl_Position=projectionMatrix*v; power=strength;',
      'gl_PointSize=clamp(r*abs(projectionMatrix[1][1])*screen/max(.001,gl_Position.w),2.,160.);',
      '}'
    ].join('\n'),
    fragmentShader:[
      'varying float power;',
      'void main(){vec2 uv=2.*gl_PointCoord-1.;float d=dot(uv,uv);',
      'float a=max(0.,.46*exp(-5.*d)+.32*exp(-27.*d)-.004)*power;',
      'gl_FragColor=vec4(.012,1.,.22,a);}'
    ].join('\n')
  })
  return {alloy,core,aura,drive:driveMaterial(T)}
}
function joint(o,key){
  for(let p=o;p;p=p.parent){
    const n=p.userData.name||p.name||''
    if(n.startsWith('Femur.L'))return ['legL',p]
    if(n.startsWith('Femur.R'))return ['legR',p]
    if(n.includes('turret yaw'))return ['turret',p]
    if(n.includes('Rotor'))return ['rotor',p]
    if(n.startsWith('Wrist.R'))return ['weapon',p]
    if(key!=='cantor'&&n.startsWith('Ulna.L'))return ['forearm',p]
    if(key!=='cantor'&&n.startsWith('Humerus.L'))return ['arm',p]
  }
  return ['frame',null]
}
function geometry(T,p,attributes){
  const g=new T.e()
  g.setAttribute('position',new T.F(p,3))
  for(const [name,values,size] of attributes)g.setAttribute(name,new T.F(values,size))
  g.computeBoundingSphere()
  return g
}
// Bake placement transforms only once. Each moving part gets one indexed
// batch per material family and at most one shared point cloud.
function bake(T,mat,key,scene){
  const groups=new Map(),step=cellSize[key]||.088,root=new T.J(),sockets={}
  root.name=ns+key
  scene.updateMatrixWorld(true)
  // The separate gun exports fit directly on the right wrist. Preserve the
  // embedded copy if a standalone file is missing or cannot be parsed.
  const model=templates.get(weaponFor[key])
  let grip,held
  if(model)scene.traverse(o=>{if(o.userData.name?.includes('grip mount'))grip=o})
  if(grip){
    held=model.clone()
    held.applyMatrix4(grip.matrixWorld)
    for(const point of ['fore','muzzle','grip'])
      sockets[point]=new T.V().fromArray(model.userData[point]).applyMatrix4(grip.matrixWorld)
    grip.removeFromParent()
  }
  scene.traverse(o=>{
    if(o.userData.socket)sockets[o.userData.socket]=o.getWorldPosition(new T.V())
    if(!o.isMesh)return
    const [name,parent]=joint(o,key)
    if(!groups.has(name))groups.set(name,{origin:parent?.getWorldPosition(new T.V())||new T.V(),points:new Map()})
    const group=groups.get(name),m=o.material,energy=m.emissive?.g*m.emissiveIntensity||0
    const strength=energy?Math.min(1,energy/7)*.43*haloScale(key,name,o):0
    const family=energy?'core':'alloy'
    const b=group[family]??={pos:[],norm:[],rgb:[],idx:[]}
    const geo=o.geometry.clone().applyMatrix4(o.matrixWorld),a=geo.attributes
    if(!a.normal)geo.computeVertexNormals()
    const offset=b.pos.length/3,c=m.color
    const rgb=energy?[Math.max(m.emissive.r*2,energy>5 ? .12 : .018),1,Math.min(1,m.emissive.b*1.8+.06)]:[c.r,c.g,c.b]
    for(let i=0;i<a.position.count;i++){
      const x=a.position.getX(i)-group.origin.x,y=a.position.getY(i)-group.origin.y,z=a.position.getZ(i)-group.origin.z
      b.pos.push(x,y,z)
      b.norm.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i))
      b.rgb.push(...rgb)
      if(energy){
        const cell=[x,y,z].map(v=>Math.floor(v/step)).join(',')
        const point=group.points.get(cell)
        if(!point||energy>point.energy)group.points.set(cell,{x,y,z,energy,strength})
      }
    }
    if(geo.index)for(const i of geo.index.array)b.idx.push(offset+i)
    else for(let i=0;i<a.position.count;i++)b.idx.push(offset+i)
    geo.dispose()
  })
  for(const [name,b] of groups){
    const part=new T.J()
    part.name=name
    part.position.copy(b.origin)
    root.add(part)
    for(const family of ['alloy','core']){
      const batch=b[family]
      if(!batch)continue
      const g=geometry(T,batch.pos,[['normal',batch.norm,3],['color',batch.rgb,3]])
      g.setIndex(batch.idx)
      const mesh=new T.v(g,mat[family])
      mesh.castShadow=mesh.receiveShadow=family==='alloy'
      part.add(mesh)
    }
    if(b.points.size){
      const pos=[],r=[],power=[]
      for(const p of b.points.values()){
        pos.push(p.x,p.y,p.z)
        r.push(step*(p.energy>5?2.35:1.8))
        power.push(p.strength)
      }
      const g=geometry(T,pos,[['radius',r,1],['strength',power,1]])
      const halo=new T.ax(g,mat.aura)
      halo.name='jade'
      part.add(halo)
    }
  }
  if(!groups.size)throw Error('Empty Blender export')
  const exhaust=driveMesh(T,key)
  if(exhaust){
    const mesh=new T.v(exhaust,mat.drive)
    mesh.name='drive'
    mesh.visible=false
    root.add(mesh)
  }
  for(const [point,v] of Object.entries(sockets))root.userData[point]=v.toArray()
  const gun=groups.get('weapon')
  if(gun&&sockets.muzzle){
    const mount=root.getObjectByName('weapon')
    if(grip){
      held.position.sub(gun.origin)
      mount.add(held)
    }
    const forward=sockets.muzzle.clone().sub(sockets.grip).normalize()
    const aim=new T.Q().setFromUnitVectors(forward,new T.V(0,0,1))
    mount.userData.aim=aim.toArray()
    mount.userData.fore=sockets.fore.clone().sub(gun.origin).toArray()
    mount.userData.tip=sockets.muzzle.clone().sub(gun.origin).toArray()
  }
  return root
}
// The renderer batches held weapons outside the actor hierarchy. A hidden
// outfit would otherwise keep drawing a second gun on the first combat tick.
// Supply the same per-frame muzzle cache from the Blender wrist socket.
const boundHands=new WeakSet()
function syncMuzzle(u,p){
  const muzzle=u.anim.mz??=p.tip.clone()
  p.weapon.localToWorld(muzzle.copy(p.tip))
  u.anim.mzX=u.pos.x
  u.anim.mzZ=u.pos.z
}
export function bindHands(core){
  const proto=core.a0y?.HandWeapons?.prototype,clock=core.oM
  if(typeof proto?.poseOne!=='function'||!clock)return false
  if(boundHands.has(proto))return true
  const pose=proto.poseOne
  proto.poseOne=function(u,...rest){
    const p=fitted.get(u?.mesh)
    if(!p?.tip||p.root.parent!==u.mesh||!dynasty(u))return pose.call(this,u,...rest)
    const anim=u.anim
    if(!anim||!Number.isFinite(clock.frame))return
    syncMuzzle(u,p)
    anim.mzF=clock.frame
  }
  boundHands.add(proto)
  return true
}
let mat
export async function loadModels(api,core){
  const base=new URL('./assets/',document.baseURI).href
  const updated=core.rendererBuild===27744807
  const [three,loaderFile]=updated?['three-BqrrMk75.js','GLTFLoader-CmijxN9h.js']:
    ['three-DNGhLaq4.js','GLTFLoader-Ds4xwL3n.js']
  const [lib,{GLTFLoader}]=await Promise.all([import(base+three),import(base+loaderFile)])
  // Preserve the original mesh, group and material names in the local view.
  const T=updated?{...lib,t:lib.u,w:lib.x,ac:lib.ad,J:lib.K,v:lib.w}:lib
  if(T.t?.type!=='MeshLambertMaterial'||T.w?.type!=='MeshBasicMaterial'||T.ac?.type!=='ShaderMaterial'||
     typeof T.v!=='function'||typeof T.J!=='function'||typeof GLTFLoader!=='function')
    throw Error('Unsupported model renderer')
  mat=materials(T)
  const loader=new GLTFLoader()
  async function load([key,file]){
    try{
      const res=await fetch(api.url+'models/'+file+'.glb')
      if(!res.ok)throw Error('HTTP '+res.status)
      const {scene}=await loader.parseAsync(await res.arrayBuffer(),'')
      templates.set(key,bake(T,mat,key,scene))
    }catch(e){api.warn(file+' using original model. '+e.message)}
  }
  const list=Object.entries(files)
  await Promise.all(list.filter(([k])=>!weaponFor[k]).map(load))
  if(bindHands(core))await Promise.all(list.filter(([k])=>weaponFor[k]).map(load))
  else api.warn('Vesper hand renderer unavailable. Keeping native infantry.')
  api.log('Vesper Blender models loaded '+templates.size+'/'+Object.keys(files).length)
}
function dress(container,key){
  if(!container?.isObject3D||!templates.has(key))return
  const old=fitted.get(container)
  if(old?.root.parent===container&&old.key===key)return old
  const root=templates.get(key).clone()
  if(old)container.remove(old.root)
  for(const child of container.children)child.visible=false
  container.add(root)
  const parts={key,root}
  for(const part of root.children)parts[part.name]=part
  if(parts.weapon?.userData.aim){
    parts.tip=parts.weapon.position.clone().fromArray(parts.weapon.userData.tip)
    parts.held=parts.weapon.children.find(child=>child.name.startsWith(ns))
    parts.rest=parts.weapon.quaternion.clone()
    parts.aim=parts.rest.clone().fromArray(parts.weapon.userData.aim)
    if(parts.arm)parts.support=supportArm(parts)
  }
  fitted.set(container,parts)
  return parts
}
// A two-link mechanical arm keeps the support hand on the foregrip while
// the gun rises. The Cantor holds an independent reconstruction pulse.
function supportArm({arm,forearm,weapon}){
  const shoulder=arm.position,grip=weapon.position
  const socket=grip.clone().fromArray(weapon.userData.fore)
  const upper=forearm.position.clone().sub(shoulder),lower=grip.clone().add(socket).sub(forearm.position)
  const a=upper.length(),b=lower.length(),direction=upper.clone(),bend=upper.clone(),axis=upper.clone()
  const rest=upper.clone().normalize(),elbow=lower.clone().normalize()
  return ()=>{
    direction.copy(socket).applyQuaternion(weapon.quaternion).add(grip).sub(shoulder)
    const distance=Math.max(.001,direction.length())
    direction.normalize()
    const x=Math.min(a,(a*a-b*b+distance*distance)/(2*distance))
    bend.copy(upper).addScaledVector(direction,-direction.dot(upper)).normalize()
    axis.copy(direction).multiplyScalar(x).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-x*x)))
    forearm.position.copy(shoulder).add(axis)
    arm.quaternion.setFromUnitVectors(rest,axis.normalize())
    axis.copy(direction).multiplyScalar(distance).add(shoulder).sub(forearm.position)
    forearm.scale.setScalar(Math.min(1.22,axis.length()/b))
    forearm.quaternion.setFromUnitVectors(elbow,axis.normalize())
  }
}
function fit(u){
  if(!dynasty(u)||!u.mesh)return
  if(u.isVehicle){
    if(u.dead)return // buildBody replaces the entire hull on destruction
    const parts=dress(u.body,hull(u))
    if(parts?.turret)parts.turret.rotation.y=u.turretYaw||0
    return
  }
  if(u.isDrone){
    const key=flightRole(u)?.slice(ns.length,-4)
    if(!key)return
    const parts=dress(u.mesh,key+'Model')
    if(parts?.rotor)parts.rotor.rotation.y=(u.t||0)*14
    if(parts?.drive)driveBurn(parts.drive,u,u.t||0)
    return
  }
  const role=chassis(u)
  if(!role||!u.body)return
  const parts=dress(u.mesh,role.slice(ns.length))
  if(!parts)return
  // The infantry batcher draws the old outfit independently of visibility.
  // Opt out only for actors with a successfully loaded replacement.
  u.body.pool=null
  u.body.armsBaked=true
  if(!parts.scaled){u.mesh.scale.setScalar(1);parts.scaled=true}
  for(const side of ['legL','legR'])if(parts[side]&&u.body[side])
    parts[side].rotation.copy(u.body[side].rotation)
  if(parts.aim){
    if(parts.held)parts.held.visible=!u._wDropped
    parts.weapon.quaternion.slerp(u.target&&!u.dead?parts.aim:parts.rest,.32)
    parts.support?.()
    // Several simulation ticks can run between draws. Keep the native
    // cache in step with wrist motion without extending its frame lifetime.
    if(u.anim?.mz&&u.alive)syncMuzzle(u,parts)
  }
}
export function dressGround(g){
  if(!templates.size||!g)return
  mat.aura.uniforms.screen.value=g.pr?.h||globalThis.innerHeight||900
  for(const u of g.enemies||[])fit(u)
  for(const u of g.corpses||[])if(u.body&&!fitted.has(u.mesh))fit(u)
}
export function dressFleet(layer,clock){
  if(!templates.size||!(layer.ships instanceof Map))return
  for(const {e,h,glow} of layer.ships.values()){
    if(!e?.cls?.startsWith(ns))continue
    const parts=dress(h,e.cls.slice(ns.length))
    if(!parts)continue
    // The renderer re-enables its orange exhaust box on every throttle update.
    // Leave the native mesh in place for any hull without a replacement.
    if(glow?.parent===h)h.remove(glow)
    if(parts.drive)driveBurn(parts.drive,e,clock??layer.et??0)
  }
}
