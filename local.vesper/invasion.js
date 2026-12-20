// A single invasion ship carries the Dynasty between worlds. Campaign
// records contain IDs and simulation time only. Like Voraxis, membership
// in the galactic war is separate from the spread of the invasion.
import {installFleet,configureFleet,dressLanders} from './fleet.js'
const owner='local.vesper:dynasty',ship='local.vesper:nightspire'
const min=60,breach=15*min,awakening=30*min,launch=45*min
const stages=['','Breach','Awakening','Tomb world']
const nearby=(c,a,b)=>a===b||c.lanes?.some(l=>l.includes(a)&&l.includes(b))
const home=(s,c)=>s.id===c.startSys||s.planets.some(p=>p.start)
const secure=p=>p.start||p.destroyed||p.held==='player'||p.ward?.faction==='player'||
  p.sites?.some(t=>t.status!=='lost'&&(t.outpost||t.mode==='outpost'||t.mode==='fob'&&t.status==='held'))
const fob=p=>p.sites?.find(t=>t.mode==='fob'&&!t.outpost&&!t.orbitSite&&!t.underground&&t.type==='rural')||
  p.sites?.find(t=>t.mode==='fob'&&!t.outpost&&!t.orbitSite&&!t.underground)
const system=(c,id)=>c.systems.find(s=>s.id===id)
const world=(s,id)=>s?.planets.find(p=>p.id===id)
const where=(s,p)=>p.name+' / '+s.name
const clock=seconds=>Math.floor(Math.ceil(seconds)/60)+'m '+String(Math.ceil(seconds)%60).padStart(2,'0')+'s'

export function report(book){
  const f=book?.invasion
  if(!f)return []
  const rows=[],q=f.flight
  if(q)rows.push((q.battle!=null?'Engaged at ':'Intercept over ')+q.place+(q.battle!=null?'':'  ·  '+clock(q.left)))
  else if(f.wait!=null)rows.push('Next launch  ·  '+clock(f.wait))
  for(const a of Object.values(f.targets)){
    rows.push(stages[a.stage]+'  ·  '+a.place+(a.stage===3?'':'  ·  '+clock(a.left)))
  }
  if(!rows.length&&f.sent)rows.push('No active Nightspire invasion')
  return rows
}

export function invasion(api,core,ledger,space=()=>globalThis.__sys?.get?.('space')){
  const war=Object.values(core).find(m=>['flipWorld','flipSystem','worldHolder','wardHeld','warNote'].every(k=>typeof m?.[k]==='function'))
  if(!war||typeof core.OJ!=='function'||!installFleet(core)){
    api.warn('Nightspire encounters unavailable on this build.')
    return
  }
  const factions=api.getTable('FACTIONS')
  const front=c=>ledger(c)?.invasion
  function note(c,s,p,text){
    war.warNote(c,'world','Vesper • '+text,s.id,true,p.id,false,{faction:owner})
  }
  function available(c,s,p){
    return s&&p&&!secure(p)&&s.owner!=='player'&&!home(s,c)&&fob(p)&&!front(c).targets[p.id]&&
      !ledger(c).worlds[p.id]?.done&&!c.factions?.['local.voraxis:hive']?.brood?.worlds?.[p.id]&&
      war.worldHolder(p)!==owner
  }
  function source(c,id){
    const a=front(c).targets[id],s=system(c,a?.system),p=world(s,id)
    if(a?.stage===3&&p&&!secure(p)&&s.owner!=='player'&&war.worldHolder(p)===owner)return s
  }
  function schedule(c,first){
    const f=front(c),pool=[]
    const bases=first?[]:Object.keys(f.targets).map(id=>({id,s:source(c,id)})).filter(x=>x.s)
    if(!first&&!bases.length){f.wait=null;return}
    for(const s of c.systems){
      const origin=bases.find(x=>x.s===s)||bases.find(x=>nearby(c,x.s.id,s.id))
      if(!first&&!origin)continue
      for(const p of s.planets){
        if(!available(c,s,p)||ledger(c).worlds[p.id]||p.sites.some(t=>t.mode==='fob'&&t.status==='active'))continue
        const score=(s.anchor?8:0)+(s.owner==='lost'?0:2)+(origin?.s===s?0:1)+
          ((c.lanes||[]).some(l=>l.includes(s.id))?0:4)
        pool.push({s,p,origin,score})
      }
    }
    if(!pool.length){f.wait=5*min;return}
    // Stable iteration order breaks ties without advancing the map RNG.
    pool.sort((a,b)=>a.score-b.score)
    const {s,p,origin}=pool[0]
    const left=origin&&origin.s!==s?20*min:10*min
    f.flight={from:origin?.id??null,to:p.id,system:s.id,left,place:where(s,p)}
    f.sent++
    f.wait=null
    note(c,s,p,'Nightspire inbound for '+p.name+'. Reach orbit within '+left/min+' minutes to intercept.')
  }
  function init(c){
    const book=ledger(c)
    if(!book||!c?.war||!c.systems?.length)return
    if(!book.invasion){
      book.invasion={targets:{},claims:{},flight:null,wait:null,sent:0,purges:0}
      schedule(c,true)
    }
    dressLanders(c)
  }
  function control(c,s){
    const f=front(c),claim=f.claims[s.id]
    const majority=s.planets.filter(p=>war.worldHolder(p)===owner).length>s.planets.length/2
    if(!claim&&majority&&!s.anchor&&!home(s,c)&&s.owner!==owner&&s.owner!=='player'&&!s.planets.some(secure)){
      const prior=s.owner||'lost'
      f.claims[s.id]={prior,added:s.ownerBase==null}
      s.ownerBase??=prior
      war.flipSystem(c,s,prior,owner,{worlds:false})
    }else if(claim&&(!majority||s.owner!==owner)){
      if(s.owner===owner)war.flipSystem(c,s,owner,factions[claim.prior]?claim.prior:'lost',{worlds:false})
      if(claim.added&&s.ownerBase===claim.prior)delete s.ownerBase
      delete f.claims[s.id]
    }
  }
  function occupy(c,s,p,a){
    if(secure(p)||s.owner==='player'||c.factions?.['local.voraxis:hive']?.brood?.worlds?.[p.id]){
      delete front(c).targets[p.id]
      note(c,s,p,'The awakening on '+p.name+' has been interrupted.')
      return
    }
    const prior=war.wardHeld(p)
    if(prior&&prior!==owner){
      a.ward={}
      for(const k of ['faction','col','name','short','label','rival','control','occupied'])a.ward[k]=p.ward[k]??null
      war.flipWorld(c,p,prior,owner)
    }else if(!prior&&p.held!==owner){
      a.prior=p.held??null
      p.held=owner
      core.OJ(c)
    }
    control(c,s)
    note(c,s,p,p.name+' has become a tomb world. Purge the vault to stop launches.')
  }
  function purge(c,id){
    const f=front(c),a=f?.targets[id]
    if(!a||!ledger(c).worlds[id]?.done)return false
    const s=system(c,a.system),p=world(s,id)
    delete f.targets[id]
    f.purges++
    if(f.flight?.from===id&&f.flight.battle==null)f.flight=null
    if(p){
      if(a.ward&&war.wardHeld(p)===owner){
        const prior=factions[a.ward.faction]?a.ward.faction:'lost'
        war.flipWorld(c,p,owner,prior)
        if(prior===a.ward.faction)for(const [k,v] of Object.entries(a.ward)){
          if(v===null)delete p.ward[k]
          else p.ward[k]=v
        }
      }else if(Object.hasOwn(a,'prior')&&p.held===owner){
        if(a.prior)p.held=a.prior
        else delete p.held
        core.OJ(c)
      }
      control(c,s)
      note(c,s,p,'Vault purged on '+p.name+'. The Dynasty cannot reseed it.')
    }
    if(!Object.keys(f.targets).some(key=>source(c,key)))f.wait=null
    else if(!f.flight)f.wait??=launch
    return true
  }
  function valid(c,q){
    const s=system(c,q.system),p=world(s,q.to)
    if(!available(c,s,p))return
    if(q.from){
      const home=source(c,q.from)
      if(!home||!nearby(c,home.id,s.id))return
    }
    return {s,p}
  }
  function resolve(c,defended){
    const f=front(c),q=f.flight,pair=valid(c,q)
    f.flight=null
    if(Object.keys(f.targets).some(key=>source(c,key)))f.wait=launch
    if(!pair)return
    const {s,p}=pair
    if(defended){note(c,s,p,'Nightspire repelled over '+p.name+'.');return}
    f.targets[p.id]={system:s.id,place:where(s,p),stage:1,left:breach}
    note(c,s,p,'Machines have landed on '+p.name+'. Purge their vault at an outdoor FOB.')
  }
  api.on('encounterEnded',(c,battle)=>{
    const q=front(c)?.flight
    if(q?.battle==null||q.battle!==battle?.id||battle.faction!==owner)return
    const flagship=battle.foes?.find(u=>u.cls===ship)
    resolve(c,!flagship?.alive||flagship.fled||battle.result==='victory')
  })
  function arrive(c,q){
    if(q.battle!=null){
      if(c.encounter?.id!==q.battle)resolve(c,true)
      return
    }
    if(!valid(c,q)){resolve(c,true);return}
    if(c.ship?.state!=='orbit'||c.ship.landed||c.ship.planet!==q.to||c.ship.system!==q.system){
      resolve(c,false)
      return
    }
    if(c.encounter)return
    const battle=space()?.start?.(c,owner,{kind:'raid',title:'Intercept the Nightspire',landers:0,fleet:[[ship,1],['local.vesper:wing',2]]})
    if(battle?.faction===owner)q.battle=battle.id
  }
  let announced
  function advance(c,dt,g){
    if(!front(c))init(c)
    const f=front(c)
    if(!f)return
    dressLanders(c)
    // Stop at each deadline. An arrival never consumes time that elapsed
    // before it landed, even when fast forwarding or restoring mid-flight.
    while(dt>0){
      const q=f.flight,sites=Object.entries(f.targets)
      let step=dt
      if(q?.left>0)step=Math.min(step,q.left)
      if(f.wait>0)step=Math.min(step,f.wait)
      for(const [,a] of sites)if(a.left>0)step=Math.min(step,a.left)
      dt-=step
      if(f.wait!=null)f.wait=Math.max(0,f.wait-step)
      for(const [id,a] of sites){
        if(a.stage===3||(a.left-=step)>0)continue
        const s=system(c,a.system),p=world(s,id)
        if(!p||p.destroyed){delete f.targets[id];continue}
        if(a.stage===1){
          a.stage=2;a.left=awakening
          note(c,s,p,'A vault is awakening on '+p.name+'.')
        }else{
          a.stage=3;a.left=0
          occupy(c,s,p,a)
          if(!q&&source(c,id))f.wait??=launch
        }
      }
      if(q&&(q.left=Math.max(0,q.left-step))===0)arrive(c,q)
      if(!f.flight&&f.wait===0)schedule(c,!f.sent)
    }
    if(!g?.alert)return
    const latest=Object.values(f.targets).at(-1)
    const msg=f.flight?(f.flight.battle==null?'Intercept over '+f.flight.place+'  •  '+clock(f.flight.left):''):
      latest?'Purge the vault on '+latest.place:''
    const key=f.flight||latest
    if(key!==announced&&msg){announced=key;g.alert('VESPER  /  '+msg+'  •  Ctrl+Shift+V','warn',9)}
  }
  return {init,advance,purge,encounter(c,faction,options){
    if(faction!==owner||!options)return
    configureFleet(options)
  }}
}
