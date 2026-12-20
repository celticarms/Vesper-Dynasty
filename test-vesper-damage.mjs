// Offline. Run with node --test test-vesper-damage.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {damageAudio} from './local.vesper/damage.js'

const ns='local.vesper:'
const shell=(x=2)=>({side:'hostile',faction:ns+'dynasty',role:ns+'cairn',pos:{x,z:5},hp:70})
function scene(){
  const listeners={},clips=[],calls=[]
  function on(event,fn){(listeners[event]??=[]).push(fn)}
  function emit(event,...args){
    const list=listeners[event]||[]
    // The desktop game calls listeners by index, with the array as receiver.
    for(let i=0;i<list.length;i++)list[i](...args)
  }
  const sound={}
  for(const method of ['cry','impact','screamLayer','fleshLayer']){
    sound[method]=function(...args){
      assert.equal(this,sound)
      calls.push([method,...args])
      return true
    }
  }
  const guard=shell()
  const rival={side:'hostile',faction:'raiders',role:'raider',pos:{x:2.001,z:5},hp:40}
  const ally={side:'friendly',role:'rifleman',weaponKey:ns+'splinter',pos:{x:4,z:4},hp:80}
  const g={sound,enemies:[guard,rival],units:[ally],corpses:[]}
  const audio=damageAudio({on,playSound:(name,p)=>clips.push([name,p])})
  const hit=(u,amount=3,zone='chest')=>emit('unitHit',u,amount,ally,g,{zone})
  return {audio,g,guard,rival,ally,calls,clips,on,emit,hit}
}

test('only human pain and flesh effects at the exact machine position are suppressed',()=>{
  const {audio,g,guard,rival,ally,calls,clips,hit,emit}=scene()
  const s=g.sound
  audio.attach(g)
  const wrapper=s.cry
  audio.attach(g)
  assert.equal(s.cry,wrapper)
  for(const kind of ['grunt','death','groan','scream'])assert.equal(s.cry(kind,2,5,true),false)
  assert.equal(s.impact('flesh',2,5),false)
  assert.equal(s.screamLayer(2,5),false)
  assert.equal(s.fleshLayer(2,5),false)
  assert.deepEqual(calls,[])
  assert(s.impact('metal',2,5,.4))
  assert(s.cry('order',2,5,true))
  assert(s.cry('grunt',2,5,false))
  assert.deepEqual(calls,[['impact','metal',2,5,.4],['cry','order',2,5,true],['cry','grunt',2,5,false]])
  for(const person of [rival,ally]){
    const {x,z}=person.pos
    hit(person)
    emit('unitMortal',person,guard,g)
    emit('unitKilled',person,guard,g)
    assert(s.cry('death',x,z,person.side==='hostile'))
    assert(s.impact('flesh',x,z))
    assert(s.fleshLayer(x,z))
    assert(s.screamLayer(x,z))
  }
  assert.equal(calls.length,11)
  assert.deepEqual(clips,[])
})

test('each chassis has a separate 95 ms impact limit and exactly one death sound',t=>{
  let now=0
  t.mock.method(performance,'now',()=>now)
  const {g,guard,ally,clips,hit,emit}=scene()
  const scout={...shell(3),role:'scout'}
  g.enemies.push(scout)
  hit(guard,0)
  hit(guard,1,'bleed')
  hit({...guard,isDrone:true})
  hit({...guard,isVehicle:true})
  hit({...guard,consumed:true})
  assert.deepEqual(clips,[])
  hit(guard)
  hit(scout)
  now=94
  hit(guard)
  assert.deepEqual(clips,[[ns+'hit1',guard.pos],[ns+'hit2',scout.pos]])
  now=95
  hit(guard)
  assert.deepEqual(clips[2],[ns+'hit3',guard.pos])
  // The native lethal hit event sees depleted HP before the kill notification.
  guard.hp=0
  now+=100
  hit(guard)
  guard.dead=true
  emit('unitKilled',guard,ally,g)
  emit('unitKilled',guard,ally,g)
  hit(guard)
  assert.deepEqual(clips.slice(3),[[ns+'death1',guard.pos]])
  const rebuilt=shell()
  hit(rebuilt)
  assert.deepEqual(clips[4],[ns+'hit1',rebuilt.pos])
  rebuilt.hp=0
  hit(rebuilt)
  emit('unitMortal',rebuilt,ally,g)
  assert.deepEqual(clips.slice(5),[[ns+'hit2',rebuilt.pos]])
})

test('corpse sound protection follows native body storage, then expires',t=>{
  const {g,guard,hit}=scene()
  hit(guard)
  g.enemies.shift()
  guard.dead=true
  g.corpses.push(guard)
  assert.equal(g.sound.cry('death',2,5,true),false)
  g.corpses.length=0
  const bodies=new Map([[guard,{}]])
  const previous=Object.getOwnPropertyDescriptor(globalThis,'__sys')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'__sys',previous)
    else delete globalThis.__sys
  })
  globalThis.__sys={get:key=>key==='fx'?{bodies}:undefined}
  assert.equal(g.sound.screamLayer(2,5),false)
  bodies.clear()
  assert(g.sound.screamLayer(2,5))
})

test('native dialogue skips Vesper speakers without mutating other event subscribers',()=>{
  const {g,guard,rival,ally,on,emit,hit,audio}=scene()
  const heard=[],kills=[]
  // Mirror the compact callback registrations matched by the desktop adapter.
  const talk={name:'barks',init(){
    on("unitHit",u=>heard.push(u))
    on("barkHostile",(kind,u)=>heard.push(u))
    on("unitDowned",(u,k,game)=>heard.push([k,game.enemies]))
    on("unitKilled",(u,k,game)=>heard.push([k,game.enemies]))
  }}
  audio.bind({a0X:{default:talk}})
  on('unitKilled',(u,k,game)=>kills.push([u,k,game]))
  talk.init()
  hit(guard)
  emit('barkHostile','alert',guard)
  assert.deepEqual(heard,[])
  hit(ally)
  emit('barkHostile','alert',rival)
  emit('unitDowned',rival,guard,g)
  emit('unitKilled',guard,ally,g)
  assert.deepEqual(heard,[ally,rival,[null,[guard,rival]],[ally,[rival]]])
  assert.deepEqual(g.enemies,[guard,rival])
  assert.deepEqual(kills,[[guard,ally,g]])
})

test('all six registered impact clips contain non-silent mono PCM',()=>{
  const root=new URL('local.vesper/sfx/impact/',import.meta.url)
  const bank=JSON.parse(readFileSync(new URL('manifest.json',root)))
  const files=new Set()
  for(const kind of ['hit','death'])for(let i=1;i<=3;i++){
    const {file}=bank[ns+kind+i]
    files.add(file)
    const wav=readFileSync(new URL(file,root))
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.toString('ascii',8,16),'WAVEfmt ')
    assert.equal(wav.readUInt32LE(4)+8,wav.length)
    assert.equal(wav.readUInt16LE(20),1)
    assert.equal(wav.readUInt16LE(22),1)
    assert.equal(wav.readUInt32LE(24),44100)
    assert.equal(wav.readUInt16LE(34),16)
    assert.equal(wav.toString('ascii',36,40),'data')
    assert.equal(wav.readUInt32LE(40)+44,wav.length)
    assert(wav.subarray(44).some(b=>b!==0),file)
  }
  assert.equal(files.size,6)
})
