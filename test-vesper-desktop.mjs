import test from 'node:test'
import assert from 'node:assert/strict'
import {desktop,bindings} from './local.vesper/desktop.js'
import {dossiers} from './local.vesper/shells.js'

const assets='app://dropnauts/assets/'
const current=assets+'boot-Bz8EROwG.js'
class Actor{update(){}}
const types={raider:{setup(){}}}
const ships={corvette:{}}
const game={zH:{wildDog:{}},hP:Actor,hQ:types,W2:ships,Se:[],a1g:{default:{name:'barks'}}}
const legacy={zs:game.zH,hM:Actor,hN:types,VK:ships}

function session(t,links=[],history=[]){
  const old=globalThis.document
  globalThis.document={baseURI:'app://dropnauts/index.html',querySelectorAll:()=>links}
  t.after(()=>{if(old===undefined)delete globalThis.document
    else globalThis.document=old})
  t.mock.method(performance,'getEntriesByType',type=>type==='resource'?history.map(name=>({name})):[])
}
test('Steam build 27554675 loads the correct private tables with empty asset lists',async t=>{
  session(t)
  const core=await desktop(async url=>{assert.equal(url,current);return game})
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
