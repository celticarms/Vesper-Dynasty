import test from 'node:test'
import assert from 'node:assert/strict'
import {desktop,bindings} from './local.vesper/desktop.js'
import {dossiers} from './local.vesper/shells.js'

const assets='app://dropnauts/assets/'
const current=assets+'boot-edMHXMsK.js',prior=assets+'boot-Bz8EROwG.js'
class Actor{update(){}}
const types={raider:{setup(){}}}
const ships={corvette:{}}
const game={zH:{wildDog:{}},hP:Actor,hQ:types,W2:ships,Se:[],a1g:{default:{name:'barks'}}}
const legacy={zs:game.zH,hM:Actor,hN:types,VK:ships}
const latest={
  zI:game.zH,hS:Actor,hT:types,W3:{...ships,lander:{ai:'descend'}},O$(){},Sf:[],ql(){},qm(){},
  a0S:{swapWeapon(){}},a0U:{HandWeapons:class{}},oT:{frame:0},F5:{quad:{props:{body:'quad'}}},
  F3(){},fA:{spawnDrone(){}},ly(){},oe(){},a1h:game.a1g,a1k:{setBoot(){}},vm(){},Ei:{},
  lw(){throw Error('wrong feud operation')},a1g:{default:{name:'pods'}}
}

function session(t,links=[],history=[]){
  const old=globalThis.document
  globalThis.document={baseURI:'app://dropnauts/index.html',querySelectorAll:()=>links}
  t.after(()=>{if(old===undefined)delete globalThis.document
    else globalThis.document=old})
  t.mock.method(performance,'getEntriesByType',type=>type==='resource'?history.map(name=>({name})):[])
}
test('Steam build 27560714 maps the current combat, flight, UI and save exports without modifying shared objects',async t=>{
  session(t)
  const calls=[]
  const core=await desktop(async url=>{calls.push(url);return Object.freeze(latest)})
  assert.deepEqual(calls,[current])
  const keys={hN:'hT',VK:'W3',OJ:'O$',RW:'Sf',qe:'ql',qf:'qm',a0w:'a0S',a0y:'a0U',oM:'oT',
    EP:'F5',EN:'F3',fy:'fA',lr:'ly',o8:'oe',a0X:'a1h',a0_:'a1k',v7:'vm',E2:'Ei'}
  for(const [key,source] of Object.entries(keys))assert.equal(core[key],latest[source],key)
  assert.equal(core.a0X.default.name,'barks')
})
test('incomplete combat, ship or drone exports cannot install a mixed adapter',()=>{
  for(const key of ['hT','hS','W3','ly','oe','F5','F3','a0S','O$']){
    assert.throws(()=>bindings({...latest,[key]:undefined}),/Unrecognised/,key)
  }
})
test('Steam build 27554675 loads the correct private tables with empty asset lists',async t=>{
  session(t)
  const core=await desktop(async url=>{
    if(url===prior)return game
    throw Error('Missing module')
  })
  assert.equal(core.hN,types)
  assert.equal(core.VK,ships)
  assert.equal(core.RW,game.Se)
  assert.equal(core.a0X,game.a1g)
})
test('the module already loaded by the game takes priority over known filenames',async t=>{
  const live=assets+'boot-current.js?v=42',calls=[]
  session(t,[{src:live}],[current])
  await desktop(async url=>{calls.push(url);return game})
  assert.deepEqual(calls,[live])
})
test('a stale preload falls through to a live resource without retrying duplicate URLs',async t=>{
  const stale=assets+'boot-stale.js',fresh=assets+'boot-new.js',calls=[]
  session(t,[{href:stale},{href:'https://other.invalid/boot-stale.js'}],[stale,assets+'misc/boot-old.js',fresh])
  await desktop(async url=>{
    calls.push(url)
    if(url===fresh)return game
    throw Error('Missing asset')
  })
  assert.deepEqual(calls,[stale,fresh])
})
test('a previous build can still start when discovery is empty',async t=>{
  session(t)
  const old=await desktop(async url=>{
    if(url===assets+'boot-C3iwc6_q.js')return legacy
    throw Error('Missing asset')
  })
  assert.equal(old,legacy)
})
test('unrecognised exports stop binding without trying to combine builds',async t=>{
  const calls=[]
  session(t,[{href:assets+'boot-unknown.js'}])
  await assert.rejects(desktop(async url=>{calls.push(url);return {...game,hQ:{}}}),/Unrecognised/)
  assert.equal(calls.length,1)
  assert.throws(()=>bindings({...legacy,hM:class {}}),/Unrecognised/)
})
test('a missing or read-only card hook leaves other systems available',()=>{
  assert.equal(dossiers({}),false)
  assert.equal(dossiers({RW:Object.freeze([]),qe(){}}),false)
})
