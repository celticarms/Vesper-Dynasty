// Offline, no game launch or saves. Run with node test-vesper-invasion.mjs.
import assert from 'node:assert/strict'
import {test, beforeEach} from 'node:test'
import {invasion, report} from './local.vesper/invasion.js'
import setup from './local.vesper/main.js'

const dynasty='local.vesper:dynasty', nightspire='local.vesper:nightspire', wing='local.vesper:wing'
const ledger=c=>c['mod:local.vesper:vaults']
const front=c=>ledger(c).invasion
const site=(id,extra={})=>({id,mode:'fob',status:'unknown',type:'rural',...extra})
const planet=(id,extra={})=>({id,name:'World '+id,sites:[site(id+'-1')],...extra})
const system=(id,worlds=[planet(id.toLowerCase())],owner='lost')=>({id,name:'Sector '+id,planets:worlds,owner})
const sector=(c,id)=>c.systems.find(s=>s.id===id)
const world=(c,id)=>c.systems.flatMap(s=>s.planets).find(p=>p.id===id)
const ward=()=>({faction:'colonial',kind:'state',name:'Colony',short:'Col',col:'blue',
  control:.95,label:'Ward of the Colony',rival:'frontier',garrison:12})
const held=p=>p.ward?.kind!=='none'&&p.ward?.faction||null
const holder=p=>held(p)||p.held||null
const save=c=>JSON.parse(JSON.stringify(c))
beforeEach(t=>t.mock.method(Math,'random',()=>assert.fail('Campaign advanced the global RNG')))

function campaign(){
  // C appears before B and is cheaper to invade. Only A–B–C have lanes.
  return {seed:37,time:0,startSys:'H',systems:[
    system('H',[planet('home',{start:true}),planet('neighbor')]),
    system('A'),system('C'),system('B',[planet('b',{ward:ward()})],'colonial'),system('D')],
    lanes:[['B','A'],['B','C']],ship:{state:'orbit',system:'H',planet:'home',credits:900},
    war:{members:['colonial','frontier',dynasty],flips:0,notes:[]},factions:{},
    'mod:local.vesper:vaults':{worlds:{}}}
}

function session(c=campaign()){
  const events={},factions={lost:{},colonial:{name:'Colony',short:'Col',col:'blue'},
    frontier:{name:'Frontier',short:'Fr',col:'red'},[dynasty]:{name:'Vesper',short:'Ve',col:'jade'}}
  const api={
    warn:assert.fail,
    getTable(name){assert.equal(name,'FACTIONS');return factions},
    on(name,fn){assert(!events[name]);events[name]=fn}
  }
  // Model the native ownership changes, including ward metadata and civilian
  // control. A whole-system flip must never force every planet to change hands.
  const war={
    wardHeld:held,worldHolder:holder,
    warNote(c,kind,msg,s,important,p,hidden,meta){
      assert.equal(meta.faction,dynasty)
      c.war.notes.push([kind,msg,s,p])
    },
    flipWorld(c,p,from,to){
      assert.equal(held(p),from)
      const w=p.ward
      Object.assign(w,factions[to],{faction:to,control:Math.min(w.control??1,.6),occupied:to})
      if(w.label)w.label=w.label.replace(/of the .+$/,'of the '+w.name)
      if(from!=='lost')w.rival=from
      for(const {census} of p.sites)if(census?.owner===from&&!['occupied','razed'].includes(census.stance))census.owner=to
      c.war.flips++
    },
    flipSystem(c,s,from,to,opts){
      assert.equal(s.owner,from)
      assert.equal(opts.worlds,false)
      s.owner=to
      c.war.flips++
    }
  }
  const core={war,OJ(c){c.war.refreshes=(c.war.refreshes||0)+1},VK:{corvette:{},lander:{ai:'descend'}}}
  const space={start(c,faction,options){
    assert(!c.encounter)
    assert.equal(faction,dynasty)
    assert.equal(options.landers,0)
    assert.deepEqual(options.fleet,[[nightspire,1],[wing,2]])
    const foes=options.fleet.flatMap(([cls,n])=>Array.from({length:n},()=>({cls,alive:true,faction})))
    return c.encounter={id:42,faction,foes}
  }}
  const mod=invasion(api,core,ledger,()=>space)
  assert(mod)
  mod.init(c)
  return {c,mod,war,events,
    step(seconds){c.time+=seconds;mod.advance(c,seconds)},
    reload(){return session(save(c))},
    purge(id){return mod.purge(c,id)}
  }
}

test('deadlines, cooldowns and two-hop spread require a mature, connected source',()=>{
  const {c,step}=session(),f=front(c)
  assert.deepEqual([f.flight.from,f.flight.to,f.flight.left],[null,'a',600])
  assert.match(report(ledger(c))[0],/Intercept.*10m 00s/)
  step(599)
  assert.deepEqual(f.targets,{})
  step(1)
  assert.deepEqual([f.targets.a.stage,f.targets.a.left,f.wait],[1,900,null])
  step(900)
  assert.deepEqual([f.targets.a.stage,f.targets.a.left,f.wait],[2,1800,null])
  step(1799)
  assert.equal(holder(world(c,'a')),null)
  step(1)
  assert.deepEqual([f.targets.a.stage,holder(world(c,'a')),f.wait],[3,dynasty,2700])
  step(2699)
  assert.equal(f.flight,null)
  step(1)
  assert.deepEqual([f.flight.from,f.flight.to,f.flight.left],['a','b',1200])
  step(1200)
  assert.deepEqual([f.targets.b.stage,f.targets.b.left,f.wait],[1,900,2700])
  step(2699)
  assert.equal(f.targets.b.stage,2)
  assert.equal(f.flight,null)
  assert(!f.targets.c)
  step(1)
  assert.equal(f.targets.b.stage,3)
  assert.deepEqual([f.flight.from,f.flight.to,f.flight.left],['b','c',1200])
  step(1200)
  assert.equal(f.targets.c.stage,1)
  step(86400)
  assert.deepEqual(Object.keys(f.targets),['a','b','c'])
  assert.equal(f.sent,3)
})

test('arbitrary step sizes and cold JSON reloads agree with a single fast-forward',()=>{
  const total=13819.75,baseline=session()
  baseline.step(total)
  for(const interval of [1,37.25,623,2791]){
    let sim=session()
    while(sim.c.time<total)sim.step(Math.min(interval,total-sim.c.time))
    assert.deepEqual(sim.c,baseline.c,'step size '+interval)
  }
  let sim=session()
  for(const t of [1,599.5,600,1277,1500,3299,3300,5830,6000,6512,7200,8382,9900,10550,total]){
    sim.step(t-sim.c.time)
    sim=sim.reload()
  }
  assert.deepEqual(sim.c,baseline.c)
})

test('start systems, player settlements, closed sites and existing vaults stay off the launch list',()=>{
  const c=campaign()
  c.systems=[
    system('H'),system('O',[planet('start',{start:true}),planet('sibling')]),
    system('P',[planet('owned')],'player'),system('X',[
      planet('destroyed',{destroyed:true}),planet('player',{held:'player'}),
      planet('ward',{ward:{kind:'state',faction:'player'}}),planet('hive'),planet('cleared'),planet('open'),
      ...[{outpost:true},{mode:'outpost'},{status:'held'},{status:'active'},{underground:true},
        {mode:'mission'},{orbitSite:true}].map((opts,i)=>planet('site'+i,{sites:[site('s'+i,opts)]}))
    ])
  ]
  c.factions['local.voraxis:hive']={brood:{worlds:{hive:{stage:2}}}}
  Object.assign(ledger(c).worlds,{cleared:{done:true},open:{done:false}})
  const {step}=session(c)
  assert.equal(front(c).flight,null)
  assert.equal(front(c).wait,300)
  c.systems.push(system('Y'))
  step(299)
  assert.equal(front(c).flight,null)
  step(1)
  assert.equal(front(c).flight.to,'y')
  world(c,'y').sites.push(site('outpost',{mode:'outpost',status:'held'}))
  step(600)
  assert.deepEqual(front(c).targets,{})
  assert.equal(c.war.flips,0)
})

test('settlement founded while awakening prevents ownership and future launches',()=>{
  const {c,step}=session()
  step(1500)
  world(c,'a').sites.push(site('town',{outpost:true,status:'held'}))
  step(18000)
  assert.equal(front(c).targets.a,undefined)
  assert.equal(holder(world(c,'a')),null)
  assert.equal(sector(c,'A').owner,'lost')
  assert.equal(front(c).sent,1)
})

test('same-sector launches take ten minutes and a tie cannot change sector ownership',()=>{
  const c=campaign()
  sector(c,'A').planets.push(planet('a2'))
  const {step}=session(c)
  step(6000)
  assert.equal(sector(c,'A').owner,'lost')
  const q=front(c).flight
  assert.deepEqual([q.from,q.to,q.left],['a','a2',600])
  step(3300)
  assert.equal(sector(c,'A').owner,dynasty)
})

test('recheck lane and source ownership before both launch and arrival',()=>{
  for(const when of [5999,6001])for(const change of ['lane','occupation','purge']){
    const {c,step,purge}=session()
    step(when)
    if(change==='lane')c.lanes=[['B','C']]
    if(change==='occupation')world(c,'a').held='frontier'
    if(change==='purge'){
      ledger(c).worlds.a={done:true}
      assert.equal(purge('a'),true)
    }
    step(86400)
    assert.equal(front(c).flight,null)
    assert.equal(front(c).sent,when===5999?1:2)
    assert(!front(c).targets.b&&!front(c).targets.c)
  }
})

test('only an orbiting ship over the destination can intercept',()=>{
  for(const absent of [{landed:true},{state:'transit'},{system:'H'},{planet:'home'}]){
    const {c,step}=session()
    Object.assign(c.ship,{system:'A',planet:'a'},absent)
    step(600)
    assert(!c.encounter)
    assert.equal(front(c).targets.a.stage,1)
  }
})

test('intercept saves retain one fight and only a matching battle end resolves it',()=>{
  for(const outcome of ['destroyed','fled','victory','defeat']){
    const sim=session()
    Object.assign(sim.c.ship,{system:'A',planet:'a'})
    sim.c.encounter={id:41,faction:'frontier'}
    sim.step(600)
    assert.equal(sim.c.encounter.id,41)
    assert.equal(front(sim.c).flight.left,0)
    delete sim.c.encounter
    sim.step(1)
    assert.equal(front(sim.c).flight.battle,42)
    const {c,step,events}=sim.reload()
    step(30)
    const battle=c.encounter
    assert.equal(battle.foes.length,3)
    events.encounterEnded(c,{...battle,id:41})
    events.encounterEnded(c,{...battle,faction:'frontier'})
    assert.equal(front(c).flight.battle,42)
    battle.result=outcome==='victory'?'victory':'defeat'
    battle.foes[0].alive=outcome!=='destroyed'
    battle.foes[0].fled=outcome==='fled'
    delete c.encounter
    events.encounterEnded(c,battle)
    events.encounterEnded(c,battle)
    assert.equal(front(c).flight,null)
    if(outcome==='defeat'){
      assert.equal(front(c).targets.a.stage,1)
      assert.equal(front(c).targets.a.left,900)
    }else{
      step(86400)
      assert.deepEqual(front(c).targets,{})
      assert.equal(front(c).sent,1)
    }
  }
})

test('only a completed, invaded vault grants a single purge, even across saves',()=>{
  const sim=session()
  sim.step(3300)
  const {c,purge,reload}=sim
  assert.equal(purge('a'),false)
  ledger(c).worlds.a={done:false}
  ledger(c).worlds.d={done:true}
  assert.equal(purge('a'),false)
  assert.equal(purge('d'),false)
  assert.equal(front(c).purges,0)
  assert.equal(holder(world(c,'a')),dynasty)
  ledger(c).worlds.a.done=true
  assert.equal(purge('a'),true)
  assert.equal(purge('a'),false)
  const restored=reload()
  assert.equal(restored.purge('a'),false)
  restored.step(86400)
  assert.equal(front(restored.c).purges,1)
  assert.equal(front(restored.c).wait,null)
  assert.equal(restored.c.ship.credits,900) // Tactical reward is paid by main.js.
  assert(!Object.hasOwn(world(restored.c,'a'),'held'))
  assert(!Object.hasOwn(sector(restored.c,'A'),'ownerBase'))
  assert.equal(sector(restored.c,'A').owner,'lost')
})

test('purging a ward restores its metadata and census, preserves an existing ownerBase, and cancels outgoing flight',()=>{
  const sim=session(),b=world(sim.c,'b')
  b.sites[0].census={owner:'colonial',stance:'neutral'}
  sector(sim.c,'B').ownerBase='frontier'
  const original=save(b.ward)
  sim.step(9900)
  assert.equal(held(b),dynasty)
  assert.equal(b.sites[0].census.owner,dynasty)
  assert.equal(sector(sim.c,'B').owner,dynasty)
  assert.equal(front(sim.c).flight.from,'b')
  const {c,step,purge}=sim.reload()
  ledger(c).worlds.b={done:true}
  assert(purge('b'))
  assert.deepEqual(world(c,'b').ward,original)
  assert.equal(world(c,'b').sites[0].census.owner,'colonial')
  assert.equal(sector(c,'B').owner,'colonial')
  assert.equal(sector(c,'B').ownerBase,'frontier')
  assert.equal(front(c).flight,null)
  step(86400)
  assert.deepEqual(Object.keys(front(c).targets),['a'])
  assert.equal(front(c).sent,3)
})

test('a third-party conquest survives a later purge of a ward or unwarded planet',()=>{
  for(const id of ['a','b']){
    const {c,step,purge,war}=session()
    step(9900)
    const p=world(c,id),s=sector(c,id.toUpperCase())
    if(p.ward)war.flipWorld(c,p,dynasty,'frontier')
    else p.held='frontier'
    war.flipSystem(c,s,dynasty,'frontier',{worlds:false})
    const conquered=save(p)
    ledger(c).worlds[id]={done:true}
    assert(purge(id))
    assert.deepEqual(p,conquered)
    assert.equal(s.owner,'frontier')
    assert(!front(c).claims[s.id])
  }
})

const waveSizes={recruit:[6,9,12],veteran:[8,11,14],ironclad:[10,13,16]}
for(const [rank,preset] of Object.keys(waveSizes).entries()){
  test(preset+' purges replace infantry slots in new and legacy vaults and pay once',()=>{
    for(const [seconds,stage,armor] of [[600,1,'skimmer'],[1500,2,'skimmer'],[3300,3,'barge']]){
      for(const large of [true,false])for(const flight of [true,false]){
        playPurge(preset,rank,seconds,stage,armor,large,flight)
      }
    }
  })
}

function playPurge(preset,rank,seconds,stage,armor,large,flight){
  const {c,step,purge,reload}=session()
  c.difficulty={preset}
  step(seconds)
  const p=world(c,'a'),site=p.sites[0],units=[],roles=[]
  const g={campaign:c,planet:p,site,L:{},enemies:units,units,
    squad:[{alive:true,hp:80,pos:{x:0,z:0}}],
    nav:{minX:0,minZ:0,nearestFree:(x,z)=>[Math.floor(x),Math.floor(z)]},
    spawnEnemy(x,z,ai,role){
      roles.push(role)
      const u={ai,role,pos:{x,z},side:'hostile',alive:true,hp:120,maxHp:120}
      units.push(u)
      if(!role.startsWith('v_'))return u
      u.isVehicle=true
      u.enemyKind=role.slice(2)
      return {consumed:true,replacement:u}
    }}
  let wake,sys
  setup({
    registerCampaignField(name){return 'mod:local.vesper:'+name},
    registerOrder(name,fn){if(name==='wake')wake=fn;return fn},
    registerSystem(s){if(s.name==='wake')sys=s},
    on(){},log(){}
  })
  sys.init(g)
  assert(wake(p.id,'other'))
  site.outpost=true
  assert(wake(p.id,site.id))
  delete site.outpost
  assert.equal(wake(p.id,site.id),undefined)
  assert(wake(p.id,site.id))
  const a=ledger(c).worlds.a
  assert.equal(a.purge,stage)
  assert.equal(a.large,true)
  assert.equal(a.queue.length,waveSizes[preset][0])
  const ns='local.vesper:',hull='v_'+ns
  const infantry=['cairn','needle','pall'].map(r=>ns+r)
  const base=[
    ['cairn','needle','cairn'],
    ['cantor','pall','cairn','needle'],
    ['regent','cantor','pall','needle','cairn']
  ].map(roles=>roles.map(r=>ns+r))
  if(!large){
    delete a.large
    a.queue=base[0].concat(infantry.slice(0,rank))
  }
  // The headless runtime has no native aircraft hook. Restore the saved
  // flight flag and pending Wisp, then let the mod prepare waves two and three.
  if(flight){a.flight=true;a.queue[1]=ns+'wispSlot'}
  c['mod:local.vesper:vaults']=save(ledger(c))
  sys.campaignLoaded(c,{})
  for(let wave=0;wave<3;wave++){
    roles.length=0
    sys.update(g,wave?24:18)
    const expected=large?[...base[wave]]:base[wave].concat(infantry.slice(0,rank))
    if(wave===0&&flight)expected[1]=ns+'wispSlot'
    if(wave===1){
      expected[1]=hull+armor
      if(large&&flight)expected[4]=ns+'wispSlot'
    }
    if(wave===2){
      expected[2]=hull+'obelisk'
      if(flight)expected[3]=ns+'razorSlot'
      if(large)expected[5]=hull+'skimmer'
      if(large&&flight)expected[6]=ns+'razorSlot'
    }
    assert.equal(roles.length,large?waveSizes[preset][wave]:3+rank+wave)
    assert.deepEqual(roles.slice(0,expected.length),expected)
    assert(roles.slice(expected.length).every(role=>infantry.includes(role)))
    assert.equal(c.ship.credits,900)
    assert.equal(purge('a'),false)
    for(const u of units)u.alive=false
    sys.update(g,.25)
  }
  // Without a desktop runtime main.js doesn't bind the war hooks. Drive the
  // same campaign callback here against the completed, real tactical record.
  assert.equal(ledger(c).worlds.a.done,true)
  assert.equal(purge('a'),true)
  assert(wake(p.id,site.id))
  sys.update(g,300)
  const credits=900+180+60*rank
  assert.equal(c.ship.credits,credits)
  const saved=reload()
  assert.equal(saved.purge('a'),false)
  assert.equal(saved.c.ship.credits,credits)
}
