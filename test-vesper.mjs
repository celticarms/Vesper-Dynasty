import fs from 'node:fs'
import assert from 'node:assert/strict'
import setup from './local.vesper/main.js'
import {formation} from './local.vesper/formation.js'
import {burial,chassis,identify} from './local.vesper/shells.js'
import {letters,inscription,lines} from './local.vesper/script.js'
import {radio} from './local.vesper/voices.js'
import {arsenal} from './local.vesper/arsenal.js'

const root=new URL('./local.vesper/',import.meta.url)
const read=k=>JSON.parse(fs.readFileSync(new URL(k,root)))
const mod=read('mod.json')
const ns=mod.id+':',field='mod:'+ns+'vaults'
const tables={}
for(const file of fs.readdirSync(new URL('data/',root))){
  for(const row of [read('data/'+file)].flat()){
    assert(row.add&&!row.patch&&!row.append&&!row.remove)
    assert(Object.keys(row.add).every(k=>k.startsWith(ns)))
    Object.assign(tables[row.table]??={},row.add)
  }
}
const ids=new Set(read('registry.json').map(r=>r.id))
for(const file of fs.readdirSync(new URL('props/',root))){
  const p=read('props/'+file)
  assert(ids.delete(p.id)&&p.parts.length<=400&&Object.keys(p.tiles).length<=16)
  for(const part of p.parts)assert(p.tiles[part.tile])
}
assert.equal(ids.size,0)
const bank=read('sfx/combat/manifest.json')
assert.equal(Object.keys(letters).join(''),'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
assert.equal(new Set(Object.values(letters)).size,26)
const voices=read('sfx/voice/vesper/manifest.json')
assert.equal(Object.keys(voices).length,12)
for(const [key,line] of Object.entries(lines)){
  const sound=voices[ns+'voice_'+key]
  const data=fs.readFileSync(new URL('sfx/voice/vesper/'+sound.file,root))
  assert.equal(data.readUInt32LE(40)+44,data.length)
  assert.equal(data.readUInt32LE(24),22050)
  assert(data.length>44100&&data.length<44100*3.4)
  assert.equal((inscription(line).match(/<path/g)??[]).length,line.replaceAll(' ','').length)
}
assert.equal(tables.ENEMY_VEHICLES[ns+'barge'].weapon,ns+'prismRay')
const obelisk=tables.ENEMY_VEHICLES[ns+'obelisk']
assert.deepEqual([obelisk.hp,obelisk.armour,obelisk.weapon],[650,14,ns+'obeliskRay'])
const lance=tables.WEAPONS[obelisk.weapon]
assert.deepEqual([lance.dmg,lance.range,lance.ap],[124,49,29])
// Balance variants must not leak into Armoury issues or the Cantor.
const arm=arsenal({getTable:k=>k==='WEAPONS'?tables.WDEF:tables[k]})
for(const [role,variant,base,dmg,original] of [
  ['cairn','guardSplinter','splinter',28,31],
  ['regent','regentChime','chime',54,62]
]){
  const key=ns+variant,old=ns+base
  assert.equal(tables.ARCHETYPES[ns+role].weapon,key)
  assert.equal(tables.WDEF[old].dmg,original)
  assert.deepEqual(tables.WDEF[key],{...tables.WDEF[old],dmg})
  assert(!tables.GUNS[key])
  for(const sidearm of [false,true]){
    const u={role:ns+role,faction:ns+'dynasty',side:'hostile',alive:true,weaponKey:old,
      w:tables.WDEF[old],ammo:{key:old,rounds:sidearm?0:2,mags:0},sidearm,reloading:.8}
    arm.equip(u)
    arm.equip(u)
    assert.equal(u.weaponKey,key)
    assert.deepEqual(u.ammo,{key,rounds:sidearm?0:2,mags:0})
    assert.equal(u.w,tables.WDEF[sidearm?ns+'needleGun':key])
    assert.equal(u.reloading,.8)
  }
}
assert(tables.GUNS[ns+'splinter'])
assert.equal(tables.ARCHETYPES[ns+'cantor'].weapon,ns+'chime')
assert.equal(tables.WEAPONS[ns+'prismRay'].tracer,0x42ff81)
for(const [k,w] of Object.entries(tables.WDEF)){
  assert.equal(w.tracer,0x49ff90)
  assert(tables.WINFO[k]&&bank[w.sfx])
  const model=read('props/'+w.prop.slice(ns.length)+'.json')
  assert(model.hand.muzzle[0]>model.hand.fore[0]&&model.hand.fore[0]>0)
}
for(const [k,d] of Object.entries(tables.ARCHETYPES)){
  const o=tables.OUTFITS[d.outfit]
  assert(o&&tables.WDEF[d.weapon])
  assert(o.heads[0].length+o.torso.length+o.gears[0].length+o.leg.length*2<=90)
}
for(const {file} of Object.values(bank)){
  const wav=fs.readFileSync(new URL('sfx/combat/'+file,root))
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.readUInt32LE(40)+44,wav.length)
}

const sizes={recruit:[6,9,12],veteran:[8,11,14],ironclad:[10,13,16]}
const core=[
  ['cairn','needle','cairn'],
  ['cantor','pall','cairn','needle'],
  ['regent','cantor','pall','needle','cairn']
].map(roles=>roles.map(r=>ns+r))
const infantry=['cairn','needle','pall'].map(r=>ns+r)

function trial(preset,seed) {
  let sys,onKill,wake
  const c={seed,difficulty:{preset},ship:{credits:500},orbitRaidT:88}
  const g={campaign:c,planet:{id:'p',name:'Tomb'},site:{mode:'fob',id:'site',name:'Fort'},L:{},
    enemies:[],squad:[{alive:true,pos:{x:0,z:0},hp:80}],
    nav:{minX:0,minZ:0,nearestFree:(x,z)=>[Math.floor(x),Math.floor(z)]},
    spawnEnemy(x,z,ai,role) {
      if(role==='v_'+ns+'barge'){
        const v={kind:ns+'raiderBarge',isVehicle:true,side:'hostile',ai,pos:{x,z},alive:true,maxHp:590,hp:590}
        g.enemies.push(v)
        return {consumed:true,dead:true,replacement:v}
      }
      const {maxHp}=tables.ARCHETYPES[role]
      const u={role,side:'hostile',ai,pos:{x,z},alive:true,maxHp,hp:maxHp}
      g.enemies.push(u)
      return u
    }}
  g.units=g.enemies
  setup({
    registerCampaignField(k,init){const key='mod:'+ns+k;c[key]??=init(c);return key},
    registerOrder(k,f){wake=f;return f}, registerSystem(s){sys=s},
    on(k,f){if(k==='unitKilled')onKill=f},log(){}
  })
  sys.init(g)
  const kill=u=>{u.alive=false;u.hp=0;onKill(u,null,g);onKill(u,null,g)}
  const tick=t=>{for(let i=0;i<t*4;i++)sys.update(g,.25)}
  const living=()=>g.enemies.filter(u=>u.alive)
  const book=()=>c[field].worlds.p
  const activate=()=>wake('p','site')
  return {activate,book,g,c,sys,kill,tick,living,wake}
}

function play(preset,rank){
  const {activate,book,g,c,sys,kill,tick,living,wake}=trial(preset,731)
  const counts=sizes[preset],alerts=[]
  g.alert=message=>alerts.push(message)
  function checkWave(wave){
    const roles=living().map(u=>u.role)
    assert.equal(roles.length,counts[wave],preset+' wave '+(wave+1))
    assert.deepEqual(roles.slice(0,core[wave].length),core[wave])
    assert(roles.slice(core[wave].length).every(r=>infantry.includes(r)))
    assert(alerts.at(-1).includes(' '+counts[wave]+' inbound'))
  }
  assert(wake('p','wrong'))
  for(const key of ['extracting','waveLive']){g[key]=true;assert(activate());g[key]=false}
  g.site.mode='outpost';assert(activate());g.site.mode='fob'
  g.L.underground=true;assert(activate());g.L.underground=false
  g.squad[0].boarded=true;assert(activate());g.squad[0].boarded=false
  assert.equal(activate(),undefined)
  assert.equal(book().large,true)
  assert.equal(book().queue.length,counts[0])
  assert(activate())
  tick(17.75)
  assert.equal(living().length,0)
  g.waveLive=true;tick(30);g.waveLive=false
  tick(.25)
  checkWave(0)
  for(const u of living())kill(u)
  tick(24.25)
  checkWave(1)
  const cantor=living()[0],drone=living()[1]
  drone.pos={...cantor.pos,x:cantor.pos.x+3}
  drone.hp-=20
  tick(3)
  assert.equal(drone.hp,drone.maxHp-14)
  kill(drone)
  assert.equal(book().echoes.length,1)
  tick(2)
  c[field]=JSON.parse(JSON.stringify(c[field]))
  assert.equal(book().large,true)
  g.site.id='other';tick(60);g.site.id='site'
  assert.equal(book().echoes[0].left,8)
  tick(7.75)
  assert.equal(book().raised,0)
  tick(.25)
  const rebuilt=living().at(-1)
  assert.equal(rebuilt.hp,Math.round(.4*drone.maxHp))
  assert.equal(book().raised,1)
  const names=new Set(g.enemies.map(u=>u.ai.team.replace(/\d+/g,'#')))
  assert.equal(names.size,3,'A restored arrival could reclaim a prior soldier')
  kill(rebuilt)
  assert.equal(book().echoes.length,1)
  tick(10)
  assert.equal(book().raised,2)
  assert.equal(living().length,counts[1])
  const next=living()[1]
  next.pos={...cantor.pos}
  kill(next)
  assert.equal(book().echoes.length,1)
  kill(cantor)
  tick(.25)
  assert.equal(book().echoes.length,0)
  for(const u of living())kill(u)
  tick(25)
  checkWave(2)
  assert(!names.has(living()[0].ai.team.replace(/\d+/g,'#')))
  assert.equal(living()[0].role,ns+'regent')
  const last=living().find(u=>u.role===ns+'cantor')
  assert(last)
  last.pos={x:220,z:290}
  const total=counts[2]
  const expected=living().map(u=>u.role).sort()
  for(let j=0;j<8;j++){
    for(const u of living())if(u!==last)kill(u)
    assert.equal(book().echoes.length,total-1)
    tick(9.75)
    assert.deepEqual(living(),[last])
    tick(.25)
    assert.deepEqual(living().map(u=>u.role).sort(),expected)
    assert(!book().done)
    assert.equal(book().echoes.length,0)
    for(const u of living())if(u!==last)assert.equal(u.hp,Math.round(.4*u.maxHp))
  }
  const one=living().find(u=>u.role===ns+'needle')
  kill(one)
  tick(9.75)
  kill(last)
  assert.equal(book().echoes.length,0)
  tick(6)
  assert.equal(living().length,total-2,'A Regent alone cannot bring anyone back')
  for(const u of living())kill(u)
  tick(300)
  assert(book().done)
  assert(activate())
  assert.equal(c.ship.credits,680+rank*60)
  assert.equal(c.orbitRaidT,88)
  return g.enemies.map(u=>[u.role,u.pos])
}
for(const [i,preset] of ['recruit','veteran','ironclad'].entries()){
  assert.deepEqual(play(preset,i),play(preset,i))

  // A pre-upgrade save already has a pending first wave. Future waves are
  // prepared by the current code and must retain the original composition.
  const {c,sys,book,living,tick,kill,activate}=trial(preset,732)
  const waves=core.map(roles=>roles.concat(infantry.slice(0,i)))
  c[field].worlds.p={key:'p|site',site:'site',world:'Tomb',base:'Fort',rank:i,wave:0,
    delay:8,queue:[...waves[0]],angle:0,echoes:[],raised:0,done:false,stalled:0}
  sys.campaignLoaded(c,{})
  assert(activate())
  for(const [wave,roles] of waves.entries()){
    assert.deepEqual(book().queue,roles)
    assert.equal(c.ship.credits,500)
    tick(wave?24:8)
    assert.deepEqual(living().map(u=>u.role),roles)
    for(const u of living())kill(u)
    tick(.25)
  }
  assert(book().done)
  tick(30)
  assert.equal(c.ship.credits,680+i*60)
}
// A normal army outside the vault. No distance limit, even at the edge
// of the map. A second Cantor maintains the link when the first dies.
{
  const {g,kill,tick,living,sys}=trial('veteran',90)
  const spawn=(r,x=0)=>g.spawnEnemy(x,0,{faction:ns+'dynasty'},ns+r)
  const a=spawn('cantor',-140),b=spawn('cantor',180)
  const roles=['cairn','needle','pall','regent']
  for(const [i,r] of roles.entries())kill(spawn(r,i*5))
  kill(g.spawnEnemy(45,0,{faction:ns+'dynasty'},'v_'+ns+'barge').replacement)
  kill({...a,role:ns+'needle',side:'friendly'})
  kill({...a,role:'raider',ai:{faction:'raiders'}})
  kill(a)
  tick(2)
  const save=JSON.parse(JSON.stringify(sys.liveSnapshot()))
  assert.equal(save.echoes.length,5)
  sys.aboard()
  sys.liveRestore(g,save)
  tick(7.75)
  assert.deepEqual(living(),[b])
  tick(.25)
  assert.equal(living().length,6)
  const vehicle=living().find(u=>u.isVehicle)
  assert.equal(vehicle.hp,236)
  assert.equal(sys.snapshot().echoes.length,0)
  kill(vehicle)
  tick(10)
  assert.equal(living().filter(u=>u.isVehicle).length,1)
  for(const u of living())if(u!==b)kill(u)
  tick(9.75)
  kill(b)
  spawn('cantor',140)
  tick(10)
  assert.equal(living().length,1,'A new Cantor cannot restart cancelled returns')
}
// Preserve a pre-0.4.4 ring and do not count the portion of the first
// system step that elapsed before a new casualty.
{
  const {g,sys,tick,kill,living}=trial('recruit',91)
  const spawn=r=>g.spawnEnemy(0,0,{faction:ns+'dynasty'},ns+r)
  // Exercise the real HUD with one visible countdown.
  g.pr={worldToScreen:()=>({x:12,y:34})}
  g.fog={seen:()=>true}
  function ring(){
    const drawn={}
    sys.hud({
      save(){},restore(){},beginPath(){},stroke(){},fillRect(){},
      arc(x,y,r,from,to){drawn.progress=(to-from)/(2*Math.PI)},
      fillText(seconds){drawn.seconds=seconds}
    },g)
    return drawn
  }
  spawn('cantor')
  sys.liveRestore(g,{raised:0,echoes:[{x:4,y:0,z:5,left:3,role:ns+'needle'}]})
  assert(Math.abs(ring().progress-.4)<1e-7)
  tick(2.75)
  assert.equal(living().length,1)
  tick(.25)
  assert.equal(living().length,2)
  g.time=4.2
  kill(spawn('cairn'))
  assert.equal(sys.snapshot().echoes[0].left,10)
  assert.deepEqual(ring(),{seconds:10,progress:0})
  g.time=4.25
  tick(.25)
  assert(Math.abs(sys.snapshot().echoes[0].left-9.95)<1e-7)
  tick(9.75)
  assert.equal(living().length,2)
  tick(.25)
  assert.equal(living().length,3)
}
const blocked=trial('veteran',89)
blocked.activate()
const nav=blocked.g.nav
blocked.g.nav={...nav,nearestFree:()=>null}
blocked.tick(60)
assert.equal(blocked.living().length,0)
assert.equal(blocked.book().queue.length,sizes.veteran[0])
blocked.g.nav=nav
blocked.tick(5)
assert.equal(blocked.living().length,sizes.veteran[0])
{
  const unit=(role,x,z=0)=>({role:ns+role,side:'hostile',faction:ns+'dynasty',
    alive:true,hp:70,ai:{mode:'assault'},mesh:{visible:true},pos:{x,z},
    hostileBrain(){this.mode=this.ai.mode},setPath(route){this.path=route.slice(1)}})
  const c=unit('cantor',0),a=unit('cairn',5),b=unit('pall',6),r=unit('needle',2)
  const g={time:0,assaultGoal:()=>({x:70,z:0}),nav:{minX:0,minZ:0,
    nearestFree:(x,z)=>[Math.floor(x),Math.floor(z)],findPath:(x,z,a,b)=>[{x,z},{x:a,z:b}]}}
  const line=[c,a,b,r],screen=formation()
  const update=()=>{g.time++;screen.update(g,line,1)}
  update()
  assert(!c.path&&a.path[0].x>10&&b.path[0].x>10&&!screen.duty(r))
  a.pos.x=b.pos.x=15;update()
  assert(c.path[0].x>3&&c.path[0].x<9)
  c.hostileBrain(.1,g)
  assert.equal(c.mode,'guard');assert.equal(c.ai.mode,'assault')
  c.target=unit('cairn',0,14);update()
  assert(c.path[0].z<0&&a.path[0].z>0&&b.path[0].z>0)
  a.alive=false;screen.remove(a);update()
  assert(screen.duty(r)&&!screen.duty(a))
  screen.remove(c)
  assert(!screen.duty(b)&&!r.order&&!b.path)
  const played=[],comm=radio({playSound:name=>played.push(name)})
  comm.shot(b);comm.update(.25,[b,r],screen.duty)
  comm.rebuilt(r);comm.update(.25,line,screen.duty)
  assert.deepEqual(played,[ns+'voice_fire'])
  const legacy={role:'raider',faction:ns+'dynasty',side:'hostile',dead:true}
  identify(legacy);assert.equal(chassis(legacy),ns+'cairn')
  const workers=[legacy,a,b,c,r,unit('regent',0),{kind:ns+'raiderBarge'},{ident:{culture:ns+'choir'}}]
    .map(body=>({order:{type:'colonyBurial',body,vat:{},vatAt:{},bury:2},path:[{}]}))
  const control={order:{type:'colonyBurial',body:{weaponKey:ns+'splinter',role:'rifleman'},vat:{},bury:2}}
  burial({units:[...workers,control]})
  assert(workers.every(w=>w.order.vat===null&&w.order.bury===0&&!w.path))
  assert(control.order.vat&&control.order.bury===2)
}
console.log('PASS • flanking, guard replacement, burial, legacy roles, voice cooldown, 12 recordings, A–Z and green weapons')
console.log('PASS • 6/9/12, 8/11/14, 10/13/16 waves, legacy 3–7 saves, repeated full reconstructions, Regent, Barge, multiple Cantors, last-Cantor interruption, reload, one payout, raids unchanged')
