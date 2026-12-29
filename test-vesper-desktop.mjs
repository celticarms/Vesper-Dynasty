import test from 'node:test'
import assert from 'node:assert/strict'
import {desktop,bindings} from './local.vesper/desktop.js'
import {dossiers} from './local.vesper/shells.js'

const assets='app://dropnauts/assets/'
const dec23URL=assets+'boot-CrqmEBoS.js',previous=assets+'boot-edMHXMsK.js',prior=assets+'boot-Bz8EROwG.js'
class Actor{update(){}}
const types={raider:{setup(){}}}
const ships={corvette:{}}
const game={zH:{wildDog:{}},hP:Actor,hQ:types,W2:ships,Se:[],a1g:{default:{name:'barks'}}}
const legacy={zs:game.zH,hM:Actor,hN:types,VK:ships}
const dec20={
  zI:game.zH,hS:Actor,hT:types,W3:{...ships,lander:{ai:'descend'}},O$(){},Sf:[],ql(){},qm(){},
  a0S:{swapWeapon(){}},a0U:{HandWeapons:class{}},oT:{frame:0},F5:{quad:{props:{body:'quad'}}},
  F3(){},fA:{spawnDrone(){}},ly(){},oe(){},a1h:game.a1g,a1k:{setBoot(){}},vm(){},Ei:{},
  lw(){throw Error('wrong feud operation')},a1g:{default:{name:'pods'}}
}
const latest={
  AU:game.zH,i5:Actor,i6:types,XH:dec20.W3,Ql(){},TK:[],TL:[],qM(){},qN(){},
  a2I:dec20.a0S,a2K:dec20.a0U,pi:{frame:0},Go:dec20.F5,Gm:id=>id.replace(':razor',':raiderRazor'),
  fE:dec20.fA,lS(){},e5(){},oB(){},r(){},a37:game.a1g,a3a:dec20.a1k,rn(){},Fz:{},
  e1(){throw Error('old opponent check')},g(){throw Error('old settings')}
}

function session(t,links=[],history=[]){
  const old=globalThis.document
  globalThis.document={baseURI:'app://dropnauts/index.html',querySelectorAll:()=>links}
  t.after(()=>{if(old===undefined)delete globalThis.document
    else globalThis.document=old})
  t.mock.method(performance,'getEntriesByType',type=>type==='resource'?history.map(name=>({name})):[])
}
test('Steam 27638004 maps the combat, flight, card, speech, settings and save exports even without discovery',async t=>{
  session(t,[{src:dec23URL}])
  const calls=[]
  const core=await desktop(async url=>{calls.push(url);return Object.freeze(latest)})
  assert.deepEqual(calls,[dec23URL])
  const keys={hN:'i6',VK:'XH',OJ:'Ql',RW:'TK',qe:'qM',qf:'qN',a0w:'a2I',a0y:'a2K',oM:'pi',
    EP:'Go',EN:'Gm',fy:'fE',lr:'lS',e1:'e5',o8:'oB',g:'r',a0X:'a37',a0_:'a3a',v7:'rn',E2:'Fz'}
  for(const [key,source] of Object.entries(keys))assert.equal(core[key],latest[source],key)
  assert.equal(core.a0X.default.name,'barks')
  assert.notEqual(core.RW,latest.TL)
})
test('Steam 27638004 rejects incompatible combat and drone exports and tolerates a missing card hook',()=>{
  for(const key of ['AU','i5','i6','XH','Ql','lS','e5','oB','r','a2I','Go','Gm','fE']){
    assert.throws(()=>bindings({...latest,[key]:undefined}),/Unrecognised/,key)
  }
  assert.throws(()=>bindings({...latest,Gm:id=>id}),/Unrecognised/)
  const optional=bindings({...latest,TK:undefined,qM:undefined})
  assert.equal(dossiers(optional),false)
  assert.equal(optional.VK,latest.XH)
})
test('Steam build 27560714 falls back to the prior filename without modifying shared objects',async t=>{
  session(t)
  const calls=[]
  const core=await desktop(async url=>{
    calls.push(url)
    if(url===previous)return Object.freeze(dec20)
    throw Error('Missing module')
  })
  assert.deepEqual(calls,[current,dec28URL,dec23URL,previous])
  const keys={hN:'hT',VK:'W3',OJ:'O$',RW:'Sf',qe:'ql',qf:'qm',a0w:'a0S',a0y:'a0U',oM:'oT',
    EP:'F5',EN:'F3',fy:'fA',lr:'ly',o8:'oe',a0X:'a1h',a0_:'a1k',v7:'vm',E2:'Ei'}
  for(const [key,source] of Object.entries(keys))assert.equal(core[key],dec20[source],key)
  assert.equal(core.a0X.default.name,'barks')
})
test('incomplete combat, ship or drone exports cannot install a mixed adapter',()=>{
  for(const key of ['hT','hS','W3','ly','oe','F5','F3','a0S','O$']){
    assert.throws(()=>bindings({...dec20,[key]:undefined}),/Unrecognised/,key)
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
const dec28URL=assets+'boot-CV1g4MUk.js'
const current=assets+'boot-BXxf1g9f.js'
const dec28={
  DO:game.zH,hE:Actor,jb:types,AB:dec20.W3,TL(){},Xr:[],Xs:[],sj(){},sk(){},
  ab4:dec20.a0S,ab6:dec20.a0U,qO:{frame:0},Jv:dec20.F5,Jt:latest.Gm,g7:dec20.fA,
  n3(){},eE(){},hy(){},r(){},abw:game.a1g,abz:dec20.a1k,sX(){},Iy:{}
}
test('Steam 27744807 binds the new renderer, combat, voice, card and save APIs with no asset history',async t=>{
  session(t)
  const seen=[]
  const core=await desktop(async url=>{seen.push(url);if(url===dec28URL)return Object.freeze(dec28);throw Error("missing")})
  assert.deepEqual(seen,[current,dec28URL])
  const keys={hN:'jb',VK:'AB',OJ:'TL',RW:'Xr',qe:'sj',qf:'sk',a0w:'ab4',a0y:'ab6',oM:'qO',
    EP:'Jv',EN:'Jt',fy:'g7',lr:'n3',e1:'eE',o8:'hy',g:'r',a0X:'abw',a0_:'abz',v7:'sX',E2:'Iy'}
  for(const [key,source] of Object.entries(keys))assert.equal(core[key],dec28[source],key)
  assert.equal(core.rendererBuild,27744807)
  assert.notEqual(core.RW,dec28.Xs)
  assert.equal(bindings(latest).rendererBuild,undefined)
})
test('Steam 27744807 rejects mismatched gameplay exports while the card stays optional',()=>{
  for(const key of ['DO','hE','jb','AB','TL','n3','eE','hy','r','ab4','Jv','Jt','g7']){
    assert.throws(()=>bindings({...dec28,[key]:undefined}),/Unrecognised/,key)
  }
  assert.throws(()=>bindings({...dec28,Jt:id=>id}),/Unrecognised/)
  const core=bindings({...dec28,Xr:undefined,sj:undefined})
  assert.equal(dossiers(core),false)
  assert.equal(core.VK,dec28.AB)
})

const dec29={
  DO:game.zH,hE:Actor,jb:types,AB:dec20.W3,TP(){},Xv:[],sj(){},sk(){},
  ab8:dec20.a0S,aba:dec20.a0U,qO:{frame:0},Jz:dec20.F5,Jx:latest.Gm,g7:dec20.fA,
  n3(){},eE(){},hy(){},r(){},abA:game.a1g,abD:dec20.a1k,sX(){},IC:{},
  // This is still a function on the new build, but no longer refreshes territory.
  TL(){throw Error('obsolete territory export')},Xr:[]
}
test('Steam 27749666 resolves the game module without browser discovery and keeps the matching renderer',async t=>{
  session(t)
  const calls=[]
  const core=await desktop(async url=>{calls.push(url);return Object.freeze(dec29)})
  assert.deepEqual(calls,[current])
  const keys={hN:'jb',VK:'AB',OJ:'TP',RW:'Xv',qe:'sj',qf:'sk',a0w:'ab8',a0y:'aba',oM:'qO',
    EP:'Jz',EN:'Jx',fy:'g7',lr:'n3',e1:'eE',o8:'hy',g:'r',a0X:'abA',a0_:'abD',v7:'sX',E2:'IC'}
  for(const [key,source] of Object.entries(keys))assert.equal(core[key],dec29[source],key)
  assert.equal(core.rendererBuild,bindings(dec28).rendererBuild)
  assert.notEqual(core.RW,dec29.Xr)
})
test('Steam 27749666 refuses partial layouts even when old aliases still exist',()=>{
  for(const key of ['DO','hE','jb','AB','TP','n3','eE','hy','r','ab8','Jz','Jx','g7']){
    assert.throws(()=>bindings({...dec29,[key]:undefined}),/Unrecognised/,key)
  }
  assert.throws(()=>bindings({...dec29,Jx:id=>id}),/Unrecognised/)
  assert.equal(dossiers(bindings({...dec29,Xv:undefined})),false)
})
