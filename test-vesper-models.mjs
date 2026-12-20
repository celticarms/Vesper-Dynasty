import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {arsenal} from './local.vesper/arsenal.js'
import {bindHands,haloScale} from './local.vesper/models.js'
import {drivePorts,driveBurn} from './local.vesper/drives.js'
const dir='local.vesper/models/',ns='local.vesper:'
import {createHash} from 'node:crypto'
const exports=JSON.parse(fs.readFileSync('docs/models.json','utf8'))

test('Vesper infantry cannot carry a torch, including loaded patrols and backup weapons',()=>{
  const arms=arsenal({})
  for(const role of ['cairn','cantor','pall','regent','needle','soldier']){
    for(const fromSave of [false,true]){
      const u={side:'hostile',faction:ns+'dynasty',alive:true,role:role==='soldier'?role:ns+role,
        weaponKey:ns+'guardSplinter',sidearm:fromSave,...(fromSave?{_torch:true,torchOn:true}:{})}
      arms.equip(u)
      assert.equal(u._torch,false)
      assert.equal(u.torchOn,false)
    }
  }
  for(const side of ['friendly','hostile']){
    const u={side,role:'soldier',faction:'colonial',weaponKey:ns+'splinter',_torch:true,torchOn:true}
    arms.equip(u)
    assert.ok(u._torch&&u.torchOn)
  }
})

test('every orbital jet starts at the matching aft-facing engine lip',()=>{
  for(const key of ['nightspire','wing','descent']){
    const ports=drivePorts[key]
    const recipe=JSON.parse(fs.readFileSync('local.vesper/props/'+key+'.json','utf8'))
    const bells=recipe.parts.filter(p=>p.tile==='heart'&&Math.abs(p.rz-Math.PI/2)<.001)
    assert.equal(ports.length,bells.length)
    for(const [x,y,z,r,length] of ports){
      const bell=bells.find(p=>p.y===y&&p.z===z)
      assert.ok(bell&&Math.abs(x+.034*r-bell.x)<.00001,key)
      assert.ok(Math.abs(r*.35-bell.r)<.00001&&length>3*r,key)
    }
  }
})

test('atmospheric Razor exhaust fits its single rear nozzle and follows airspeed',()=>{
  const recipe=JSON.parse(fs.readFileSync('local.vesper/props/razorModel.json','utf8'))
  const tail=recipe.parts.filter(p=>p.tile==='heart'&&p.op==='cyl'&&p.x<0)
  assert.equal(tail.length,1)
  const lip=tail[0],bell=recipe.parts.find(p=>p.tile==='joint'&&p.op==='cyl'&&p.x<0)
  assert.equal(drivePorts.razorModel.length,1)
  const [[x,y,z,r,length]]=drivePorts.razorModel
  assert.ok(Math.abs(x-(lip.x-lip.h/2))<1e-5)
  assert.deepEqual([y,z,r],[lip.y,lip.z,bell.r])
  assert.ok(length>3*r)
  assert.equal(drivePorts.wispModel,undefined)
  const mesh={},fighter={isDrone:true,id:200001,def:{speed:16},hp:68}
  for(const [vx,vz,power] of [[0,0,.3],[0,-8,.65],[9.6,12.8,1],[19,0,1]]){
    driveBurn(mesh,Object.freeze({...fighter,vel:{x:vx,z:vz}}),4)
    assert.ok(mesh.visible&&Math.abs(mesh.thrust-power)<1e-6)
  }
  driveBurn(mesh,{...fighter,dead:true},5)
  assert.equal(mesh.visible,false)
})

test('burn follows each live ship independently without changing encounter state',()=>{
  const core={},escort={},material={uniforms:{clock:{},thrust:{},phase:{}}}
  const ship=Object.freeze({id:1,hp:825,alive:true,throttle:.5})
  driveBurn(core,ship,7)
  driveBurn(escort,{id:2,hp:80,mode:'flee'},7)
  const draw=mesh=>mesh.onBeforeRender(null,null,null,null,material)
  draw(escort)
  assert.equal(material.uniforms.thrust.value,1.2)
  const phase=material.uniforms.phase.value
  draw(core)
  assert.equal(material.uniforms.clock.value,7)
  assert.equal(material.uniforms.thrust.value,.5)
  assert.notEqual(material.uniforms.phase.value,phase)
  for(const change of [{hp:0},{alive:false},{throttle:0},{throttle:.05}]){
    driveBurn(core,{...ship,...change},8)
    assert.equal(core.visible,false)
  }
  driveBurn(core,ship,9)
  assert.ok(core.visible&&escort.visible)
})

test('only the intended Vesper halo groups are softened, including embedded fallback guns',()=>{
  for(const key of ['cairn','regent','pall','cantor','needle']){
    for(const name of ['Eye sockets   /   paired emitters.003','Rib cage   /   five nested arches']){
      assert.equal(haloScale(key,'frame',{userData:{name}}),.85)
      assert.equal(haloScale(key,'frame',{name:'primitive',parent:{userData:{name}}}),.85)
    }
    assert.equal(haloScale(key,'weapon',{}),.80)
    for(const name of ['Broken sun','Forked reliquary','Reconstruction   /   pulse','Mantle.L'])
      assert.equal(haloScale(key,'frame',{name}),1)
  }
  for(const key of ['needleGunModel','splinterModel','furnaceModel','chimeModel'])
    assert.equal(haloScale(key,'frame',{}),.80)
  for(const key of ['skimmer','barge','obelisk','razorModel','wispModel','wing','descent','nightspire'])
    assert.equal(haloScale(key,'frame',{}),.75)
})

test('native hand rendering stays intact for humans, captured guns and unloaded models',()=>{
  class Hands{poseOne(u,...args){return [this,u,args]}}
  const core={a0y:{HandWeapons:Hands},oM:{frame:83}}
  assert.equal(bindHands({}),false)
  assert.ok(bindHands(core))
  const wrap=Hands.prototype.poseOne
  assert.ok(bindHands(core))
  assert.equal(Hands.prototype.poseOne,wrap)
  const hands=new Hands()
  for(const side of ['friendly','hostile']){
    const u={mesh:{},weaponKey:ns+'splinter',faction:ns+'dynasty',side}
    assert.deepEqual(hands.poseOne(u,10,15),[hands,u,[10,15]])
  }
})

test('all Blender exports match their recorded checksums and contain luminous surfaces and required pivots',()=>{
  assert.equal(exports.length,17)
  assert.deepEqual(fs.readdirSync(dir).sort(),exports.map(x=>x.glb).sort())
  for(const {id,glb,sha256} of exports){
    const data=fs.readFileSync(dir+glb)
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256,glb)
    assert.equal(data.toString('ascii',0,4),'glTF')
    assert.equal(data.readUInt32LE(8),data.length)
    const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
    assert.ok(doc.materials.some(m=>m.emissiveFactor?.[1]>.5),glb)
    const key=id.slice(ns.length)
    const pivot=name=>assert.ok(doc.nodes.some(n=>n.name?.includes(name)),glb+' missing '+name)
    if(['cairn','pall','needle','regent','cantor'].includes(key))
      for(const name of ['Femur.L','Femur.R','Wrist.R','grip mount','Humerus.L','Ulna.L'])pivot(name)
    if(['skimmer','barge','obelisk'].includes(key))pivot('turret yaw')
    if(key==='wispModel')pivot('Rotor')
    if(['needleGunModel','splinterModel','furnaceModel','chimeModel'].includes(key))
      for(const name of ['muzzle','fore','grip'])assert.ok(doc.nodes.some(n=>n.extras?.socket===name),glb)
  }
})

test('only consumed, successfully replaced Vesper spawns lose their fallback body',()=>{
  const type={drone:'razor',setup(u){u.replacement=u.result}}
  const core={hN:{raider:{setup(){}},razor:type}}
  arsenal({}).bind(core)
  const drone={isDrone:true,mesh:{},kind:ns+'raiderRazor',side:'hostile',faction:ns+'dynasty'}
  for(const [consumed,result,detach] of [[true,drone,true],[false,drone,false],[true,null,false],
      [true,{...drone,faction:'raiders'},false],[true,{...drone,kind:'quad'},false]]){
    let hidden=false
    const u={result,consumed,body:{pool:{}},mesh:{removeFromParent(){hidden=true}}}
    type.setup(u,{})
    assert.equal(hidden,detach)
    assert.equal(u.body.pool===null,detach)
  }
})
