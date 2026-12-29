// Vesper Dynasty • Vault encounters
// Adapted from local.voraxis 1.0.11's site checks, formation placement, encounter
// ledger and field guide. The movement, guns, armour and kills are native hostiles.
import {formation} from './formation.js'
import {burial,identify,dossiers,dynasty,chassis,hull,hulls} from './shells.js'
import {radio} from './voices.js'
import {hostility} from './hostility.js'
import {legend,speech} from './script.js'
import {arsenal} from './arsenal.js'
import {damageAudio} from './damage.js'
import {invasion,report} from './invasion.js'
import {fleetView} from './fleet.js'
import {installFlight,flightRole} from './flight.js'
import {desktop} from './desktop.js'
import {loadModels,dressGround} from './models.js'
const ns = 'local.vesper:'
const owner = ns+'dynasty', mark = 'mod:'+ns+'vault', returned = 'mod:'+ns+'echo'
const guards = ['cairn','needle','pall'].map(k=>ns+k)
const cantor=ns+'cantor', regent=ns+'regent', barge='v_'+ns+'barge'
const vehicles=hulls.map(k=>'v_'+ns+k)
const wisp=ns+'wispSlot',razor=ns+'razorSlot'
const rebuildable = new Set([...guards,regent,...vehicles,wisp,razor])
const rebuildSeconds=10
// A kill can occur partway through the system's quarter-second update.
// Only count time after the kill. Saved countdowns resume from 'left'.
const freshLoss=new WeakMap()
const commander = u => u.role===cantor||u.role===regent
const present = u => u?.alive && !u.dead && !u.downed && !u.extracted && !u.boarded &&
  !u.transit && !u.away && !u.gone && !u.civTraffic && u.pos && u.hp>0
const live = u => present(u)&&!u.indoors
const hasCantor = (g,except) => g.enemies?.some(u=>u!==except&&u.role===cantor&&dynasty(u)&&present(u))
const distant = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const teamOf = u => u[mark]??u.ai?.[mark]
const near = (p,leaders) => leaders.some(u=>distant(p,u.pos)<=22)
// Keep the original formations for vaults already open on pre-0.4.1 saves.
const original = [
  ['cairn','needle','cairn'],
  ['cantor','pall','cairn','needle'],
  ['regent','cantor','pall','needle','cairn']
]
const standard = [
  [...original[0],'needle','cairn','cairn'],
  [...original[1],'needle','cairn','needle','cairn','pall'],
  [...original[2],'cairn','needle','cairn','pall','needle','cairn','cairn']
]
const extra=['cairn','needle','cairn','pall']
const lineUp=(i,rank,large)=>(large?standard:original)[i].concat(extra.slice(0,rank*(large?2:1)))
const titles = ['The Watch','The Choir','The Hollow Crown']
const rates = {recruit:0,veteran:1,ironclad:2}
const prize = rank => 180+60*rank
const say = (g,text) => g.alert?.('VESPER  /  '+text,'warn',6)
const sound = (api,k,p) => api.playSound?.(ns+k,{x:p.x,z:p.z,vol:.65})

// Use a local hash, separate from map and wave generation. Store the bearing so
// a save made during the warning can't reroll which flank will come under fire.
function bearing(g,wave) {
  let n=2166136261
  for(const c of [ns,g.campaign.seed,g.planet.id,g.site.id,wave].join('|'))
    n=Math.imul(n^c.charCodeAt(0),16777619)
  // Space attacks a third of a turn apart before the placement search.
  return (n>>>0)/4294967296*2*Math.PI + wave*(2*Math.PI/3)
}
function squad(g) { return g?.squad?.filter(live)??[] }
function reason(g) {
  if(!g?.campaign||!g.planet?.id||!g.site?.id||g.site.mode!=='fob'||g.site.outpost||
      !g.L||g.L.underground||g.L.sealed||g.visit)
    return 'Land at an outdoor temporary FOB.'
  if(!g.spawnEnemy||!g.nav?.nearestFree||!g.campaign.ship||!Number.isFinite(g.campaign.ship.credits))
    return 'This build lacks the vault combat or reward hook.'
  if(g.extracting||!squad(g).length)return 'Deploy a soldier outside the dropship.'
  if(g.waveLive)return 'Finish the current attack first.'
  return ''
}
function cell(g,x,z,r) {
  const n=g.nav, a=n.nearestFree(x,z,r)
  if(!a)return null
  const p={x:n.minX+a[0]+.5,z:n.minZ+a[1]+.5}
  if(!Number.isFinite(p.x+p.z)||Math.hypot(x-p.x,z-p.z)>r+1)return null
  if(g.units?.some(u=>live(u)&&distant(u.pos,p)<1.12))return null
  return p
}
// Walk outward along both sides of a sector first, then test other bearings.
// Avoid occupied cells and respect the nearest soldier, even with split squads.
function place(g,a,troops) {
  const center=troops[0].pos
  for(let i=0;i<48;i++){
    const angle=a.angle+(i%2?-1:1)*Math.ceil(i/2)*.133
    const r=a.queue[0]===cantor?63:49+(i%4)*3
    const p=cell(g,center.x+r*Math.cos(angle),center.z+r*Math.sin(angle),6)
    if(!p||troops.some(u=>distant(u.pos,p)<35))continue
    if(vehicles.includes(a.queue[0])&&g.units?.some(u=>live(u)&&distant(u.pos,p)<5))continue
    if(g.reachSpot){
      const spot=g.reachSpot(p.x,p.z,center,5)
      if(!spot||spot.moved||distant(spot,p)>1)continue
    }
    return p
  }
  return null
}
function deploy(g,a,role,p,echo=false) {
  // Like Voraxis companions, these soldiers already have an open cell.
  // arrive:false prevents arrival routing from moving a reconstruction away.
  // On a live reload the engine matches incoming spawns by role, mode and
  // team, normalising digits. Give each wave and each return a distinct
  // letter so a new arrival cannot claim a survivor from the last wave.
  const ordinal=a.raised.toString(26).replace(/[0-9]/g,d=>String.fromCharCode(65+Number(d)))
  const group=echo?(a.key?'echo':'patrol')+ordinal:'crypt'+'ABC'[a.wave]
  const ai={mode:role===cantor?'overwatch':'assault',arrive:false,faction:owner,roster:owner,team:ns+group,
    ...(a.key?{[mark]:a.key}:{}),[returned]:echo}
  const slot=g.spawnEnemy(p.x,p.z,ai,role)
  // The native vehicle spawn consumes the stand-in soldier and attaches
  // the real hull to it. Never restore the invisible stand-in as well.
  const u=slot?.replacement??slot
  if(!u)return null
  identify(u)
  if(a.key)u[mark]=a.key
  u[returned]=echo
  if(echo)u.hp=Math.max(1,Math.round((u.maxHp||u.def?.hp||u.hp)*.4))
  g.invalidateTargets?.()
  return u
}
function prepare(g,a) {
  a.angle=bearing(g,a.wave)
  a.delay=a.wave?24:18
  a.queue=lineUp(a.wave,a.rank,a.large).map(k=>ns+k)
  // Replace infantry slots in an invasion. Never stack vehicles and aircraft
  // on top of a full vault wave. The two leaders keep their original slots.
  if(a.purge){
    if(a.wave===0&&a.flight)a.queue[1]=wisp
    if(a.wave===1){
      a.queue[1]=a.purge===3?barge:'v_'+ns+'skimmer'
      if(a.large&&a.flight)a.queue[4]=wisp
    }
    if(a.wave===2){
      a.queue[2]='v_'+ns+'obelisk'
      if(a.flight)a.queue[3]=razor
      if(a.large){
        a.queue[5]='v_'+ns+'skimmer'
        if(a.flight)a.queue[6]=razor
      }
    }
  }
  a.stalled=0
}
function survivors(g,a) {
  return (g.enemies??[]).filter(u=>present(u)&&teamOf(u)===a.key)
}

function returnSpot(g,e) {
  // A wreck usually occupies the old hull's footprint. Try an open ring
  // around it first. Infantry can normally rise on the tile where they fell.
  const heavy=vehicles.includes(e.role)
  for(let i=heavy?0:-1;i<12;i++){
    const r=i<0?0:(heavy?8:2)+Math.floor(i/4)*2
    const p=cell(g,e.x+r*Math.cos(i*2.4),e.z+r*Math.sin(i*2.4),3)
    if(!p)continue
    if(heavy&&(distant(p,e)<6||g.units?.some(u=>present(u)&&distant(p,u.pos)<4)))continue
    return p
  }
  return null
}

// There is one pending entry per fallen shell. Each arrival consumes its
// own entry. Keeping the Cantor alive extends the fight without growing it.
function reconstruct(api,g,a,dt,linked,voice) {
  if(!linked){a.echoes.length=0;return}
  for(let i=a.echoes.length-1;i>=0;i--){
    const e=a.echoes[i]
    const start=freshLoss.get(e)
    if(start!=null)freshLoss.delete(e)
    e.left-=start==null?dt:Math.min(dt,Math.max(0,g.time-start))
    if(e.left>1e-7)continue
    if(!rebuildable.has(e.role)){a.echoes.splice(i,1);continue}
    const p=returnSpot(g,e)
    const shell=p&&deploy(g,a,e.role,p,true)
    if(!shell){e.left=1;continue}
    a.echoes.splice(i,1)
    a.raised++
    sound(api,'return',p)
    voice.rebuilt(shell)
  }
}
function run(api,g,a,dt,linked,voice) {
  const troops=squad(g)
  if(!troops.length||g.extracting||g.L?.underground||g.L?.sealed)return
  reconstruct(api,g,a,dt,linked,voice)
  if(a.queue.length){
    if(g.waveLive)return
    a.delay=Math.max(0,a.delay-dt)
    if(a.delay>0)return
    while(a.queue.length){
      const p=place(g,a,troops)
      if(!p||!deploy(g,a,a.queue[0],p)){
        if(!a.stalled)say(g,'No open approach. Move the squad into open terrain.')
        a.stalled++
        a.delay=4
        return
      }
      a.queue.shift()
    }
    say(g,titles[a.wave]+'  •  '+lineUp(a.wave,a.rank,a.large).length+' inbound'+(a.wave?'  •  Kill the Cantor to stop reconstruction.':''))
    return
  }
  if(a.echoes.length||survivors(g,a).length)return
  if(a.wave<2){
    a.wave++
    prepare(g,a)
    say(g,'Seal broken  •  '+titles[a.wave]+' in '+a.delay+'s')
    return
  }
  a.done=true
  g.campaign.ship.credits+=prize(a.rank)
  sound(api,'seal',troops[0].pos)
}

export default function setup(api) {
  const damage=damageAudio(api)
  const screen=formation(),voice=radio(api),war=hostility(),arms=arsenal(api)
  const field=api.registerCampaignField('vaults',()=>({worlds:{}}))
  const ledger=c=>c?.[field]
  let current,game,signals,front,flight=false
  const battle=g=>{
    const a=ledger(g?.campaign)?.worlds[g?.planet?.id]
    return a&&!a.done&&a.site===g?.site?.id?a:null
  }
  const wake=api.registerOrder('wake',(planet,site)=>{
    const g=game, book=ledger(g?.campaign)
    if(!book||planet!==g.planet?.id||site!==g.site?.id||book.worlds[planet])
      return 'Vault unavailable.'
    const blocked=reason(g)
    if(blocked)return blocked
    const a={key:planet+'|'+site,site,world:g.planet.name,base:g.site.name,rank:rates[g.campaign.difficulty?.preset]??1,
      wave:0,echoes:[],raised:0,done:false,large:true,purge:book.invasion?.targets[planet]?.stage||0,flight}
    prepare(g,a)
    book.worlds[planet]=a
    sound(api,'seal',squad(g)[0].pos)
    say(g,'The vault heard you. First contact in '+a.delay+'s.')
  })
  const panel=tracker(()=>({c:current,g:game,book:ledger(current)}),wake,api)
  const refresh=c=>{current=c;if(game?.campaign!==c)game=null;panel.draw()}
  const campaign=c=>{war.campaign(c);front?.init(c);refresh(c)}
  // Vault progress belongs to the campaign. Ordinary garrisons instead
  // save their pending returns with that battlefield's native snapshot.
  const fresh=data=>({raised:data?.raised??0,echoes:(data?.echoes??[]).map(e=>({...e}))})
  let patrol=fresh()
  function enter(g,data){
    screen.reset()
    voice.reset()
    patrol=fresh(data)
    game=g
    if(g?.campaign)refresh(g.campaign)
    for(const u of g?.enemies??[])arms.equip(u)
    for(const u of g?.corpses??[])arms.equip(u)
    if(g){damage.attach(g);arms.effects(g);burial(g);war.tactical(g)}
    dressGround(g)
  }
  const save=()=>fresh(patrol)
  const fallen=new WeakSet()
  api.on('shot',(u,target,hit,g)=>{
    arms.shot(u,target,hit,g)
    if(dynasty(u)&&(chassis(u)||hull(u)||flightRole(u)))voice.shot(u)
  })
  api.on('unitKilled',(u,from,g)=>{
    if(!g?.site||!u?.pos||!dynasty(u)||fallen.has(u))return
    fallen.add(u)
    arms.equip(u)
    screen.remove(u)
    const a=battle(g)
    if(u.role===cantor){
      // Sever the link immediately, even if a new Cantor enters this tick.
      if(!hasCantor(g,u)){
        voice.broken(u)
        patrol.echoes.length=0
        if(a)a.echoes.length=0
      }
      return
    }
    const machine=hull(u)
    const role=machine?'v_'+ns+machine:flightRole(u)||chassis(u)
    if(!rebuildable.has(role)||!hasCantor(g))return
    const record=a&&teamOf(u)===a.key?a:patrol
    const echo={x:u.pos.x,z:u.pos.z,y:u.pos.y||0,left:rebuildSeconds,duration:rebuildSeconds,role}
    if(Number.isFinite(g.time))freshLoss.set(echo,g.time)
    record.echoes.push(echo)
  })
  const sys={
    name:'wake',every:.25,campaignInit:campaign,campaignLoaded:campaign,
    campaignUpdate(c,dt,g){
      war.campaign(c)
      front?.advance(c,dt,g)
      panel.draw()
    },
    canEncounter(c,enemy,opts){return front?.encounter(c,enemy,opts)},
    shipView:fleetView,
    init(g){enter(g)},
    snapshot:save,liveSnapshot:save,
    siteLoaded(g,snap){enter(g,snap?.ext?.[sys.name])},
    liveRestore(g,data){enter(g,data)},
    aboard(){enter(null);panel.draw()},
    update(g,dt){
      if(!g.site||!(dt>0)||g._adopt?.pool)return
      burial(g)
      damage.attach(g)
      arms.effects(g)
      war.tactical(g)
      game=g
      current=g.campaign
      const a=battle(g)
      // The Dynasty's normal garrisons also benefit from Cantors. Repair
      // cannot stack and never exceeds max HP. Dead soldiers stay out of it.
      const line=(g.enemies??[]).filter(u=>dynasty(u)&&present(u)&&chassis(u))
      for(const u of line)arms.equip(u)
      screen.update(g,line,dt)
      voice.update(dt,line,screen.duty)
      const leaders=line.filter(u=>commander(u)&&!u.indoors)
      if(leaders.length)for(const u of line){
        if(!u.indoors&&u.hp<u.maxHp&&guards.includes(chassis(u))&&near(u.pos,leaders))
          u.hp=Math.min(u.maxHp,u.hp+dt*2)
      }
      if(g.nav?.nearestFree&&g.spawnEnemy){
        const linked=line.some(u=>u.role===cantor)
        if(patrol.echoes.length)reconstruct(api,g,patrol,dt,linked,voice)
        if(a){
          run(api,g,a,dt,linked,voice)
          if(a.done){
            const result=front?.purge(current,g.planet.id)?g.planet.name+' purged':'Vault silenced'
            say(g,result+'  •  +'+prize(a.rank)+' credits')
          }
        }
      }
      panel.draw()
    },
    hud(ctx,g){
      signals?.translate()
      const a=battle(g)
      if(a)drawHUD(ctx,g,a)
      if(patrol.echoes.length){
        ctx.save()
        ctx.textAlign='center'
        ctx.font='bold 13px system-ui'
        drawRings(ctx,g,patrol.echoes)
        ctx.restore()
      }
    }
  }
  api.registerSystem(sys)
  if(typeof document!=='undefined')api.registerSystem({name:'models',update:dressGround})
  if(typeof document!=='undefined')return desktop().then(async core=>{
    if(!war.bind(core))api.warn('Vesper war hooks unavailable on this build.')
    front=invasion(api,core,ledger)
    const types=api.getTable('VEHICLES'),skimmer=ns+'raiderSkimmer'
    if(types?.[skimmer]){
      api.patchTable({table:'VEHICLES',patch:{[skimmer]:{gun:{fwd:-.48,h:2.12,barrel:1.95}}}})
      // The biome expansion adds hover physics after the public table is
      // defined. Copy only its movement flags onto our own derived APC.
      const sled=types.hoverSled
      if(sled?.drive==='hover'&&sled.crossesWater&&sled.hover>0&&Object.isExtensible(types[skimmer]))
        Object.assign(types[skimmer],{drive:sled.drive,hover:.3,crossesWater:true})
    }
    flight=!!installFlight(api,core)
    if(flight)api.patchTable({table:'ROSTERS',patch:{[owner]:{weights:{...api.getTable('ROSTERS')[owner].weights,[wisp]:.86,[razor]:.54}}}})
    else api.warn('Vesper tactical aircraft unavailable on this build.')
    arms.bind(core)
    damage.bind(core)
    // An unavailable inspection panel must not prevent speech or model setup.
    if(!dossiers(core,screen.duty))api.warn('Vesper inspection card hook unavailable.')
    signals=speech(core)
    if(signals)voice.captions(signals.show)
    else api.warn('Vesper speech bubble hook unavailable.')
    await loadModels(api,core).catch(e=>api.warn('Vesper Blender renderer unavailable. '+e.message))
    if(front&&flight)api.log('Vesper Dynasty ready • Ctrl+Shift+V')
  }).catch(e=>api.warn('Vesper desktop hooks unavailable. '+e.message))
}

function status(g,a) {
  if(a.done)return 'Silenced  /  +'+prize(a.rank)+' cr'
  if(g?.site?.id!==a.site||g.planet?.id+'|'+a.site!==a.key)return 'Return to '+a.base
  if(!squad(g).length||g.extracting)return 'Waiting for troops'
  if(a.queue.length)return g.waveLive?'Waiting for all clear':a.stalled?'Move to open ground':'Contact in '+Math.ceil(a.delay)+'s'
  return survivors(g,a).length+' standing'+(a.echoes.length?'  /  '+a.echoes.length+' rebuilding':'')
}
function drawHUD(ctx,g,a) {
  ctx.save()
  const x=Math.round(innerWidth/2),y=Math.round(innerHeight*.155)
  ctx.textAlign='center'
  ctx.font='bold 13px system-ui'
  ctx.fillStyle='#081615ed'
  ctx.fillRect(x-167,y,334,29)
  ctx.fillStyle='#79ffac'
  ctx.fillText('VESPER   '+(a.wave+1)+'/3    •    '+status(g,a),x,y+19)
  for(let i=0;i<3;i++){
    ctx.fillStyle=i<=a.wave?'#72fda1':'#37534d'
    ctx.fillRect(x-166+112*i,y+28,109,2)
  }
  drawRings(ctx,g,a.echoes)
  ctx.restore()
}
function drawRings(ctx,g,echoes){
  for(const e of echoes){
    if(!g.pr?.worldToScreen||!g.fog?.seen?.(e.x,e.z))continue
    const p=g.pr.worldToScreen({x:e.x,y:e.y+.56,z:e.z})
    if(!p||!Number.isFinite(p.x+p.y))continue
    ctx.beginPath()
    // Before 0.4.4 rings lasted five seconds and had no duration field.
    const remaining=Math.min(1,Math.max(0,e.left/(e.duration??5)))
    ctx.arc(p.x,p.y,13,-Math.PI/2,Math.PI*(1.5-2*remaining))
    ctx.lineWidth=2
    ctx.strokeStyle='#83ffac'
    ctx.stroke()
    ctx.fillStyle='#051a13db'
    ctx.fillRect(p.x-8,p.y-9,16,18)
    ctx.fillStyle='#a1ffbb'
    ctx.fillText(Math.ceil(e.left),p.x,p.y+5)
  }
}

// The panel only reads campaign state. The wake button sends planet and site
// identifiers through the game's host order and the host validates both.
function tracker(read,wake,api) {
  if(typeof document==='undefined')return {draw(){}}
  let box,last='',position,observer
  function close(){observer?.disconnect();box?.remove();box=null;last=''}
  const inMenu=()=>document.body?.classList.contains('menu-title')||document.body?.classList.contains('menu-open')
  function toggle(){
    if(box)close()
    else if(read().book&&!inMenu())open()
  }
  // Controls cannot bind Ctrl combinations. Retain the original shortcut
  // and expose the same toggle without claiming a second key from other mods.
  api.registerAction?.({id:ns+'guide',label:'Toggle the Vesper field guide',layers:'any',pad:'Vesper',run:toggle})
  function placePanel(){
    if(!box||!position)return
    const x=Math.max(0,Math.min(position.x,innerWidth-box.offsetWidth))
    const y=Math.max(0,Math.min(position.y,innerHeight-box.offsetHeight))
    Object.assign(box.style,{left:x+'px',top:y+'px',right:'auto'})
  }
  window.addEventListener('resize',placePanel)
  function drag(handle){
    let grab
    handle.onpointerdown=e=>{
      if(e.button!==0||e.target.closest('button'))return
      e.preventDefault()
      const r=box.getBoundingClientRect()
      grab={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top}
      handle.setPointerCapture(e.pointerId)
    }
    handle.onpointermove=e=>{
      if(grab?.id!==e.pointerId)return
      position={x:e.clientX-grab.x,y:e.clientY-grab.y}
      placePanel()
    }
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=()=>{grab=null}
    handle.ondblclick=e=>{
      if(e.target.closest('button'))return
      position=null
      box.style.removeProperty('left');box.style.removeProperty('right');box.style.removeProperty('top')
    }
  }
  function draw(){
    if(!box)return
    const {c,g,book}=read()
    if(!book)return close()
    const active=book.worlds[g?.planet?.id]
    const records=Object.values(book.worlds)
    const cleared=records.filter(a=>a.done).length
    const rank=active?.rank??rates[c?.difficulty?.preset]??1
    const text=active?status(g,active):reason(g)
    const entries=records.filter(a=>!a.done&&a!==active).map(a=>a.world+'  /  '+a.base)
    const worlds=(c.systems||[]).filter(s=>s.owner===owner).map(s=>s.name)
    const linked=g&&hasCantor(g)
    const routes=report(book),threat=book.invasion?.targets[g?.planet?.id]
    const sig=JSON.stringify([active?.wave,active?.raised,cleared,text,rank,g?.site?.id,entries,worlds,linked,routes])
    if(last===sig)return
    last=sig
    const at=s=>box.querySelector('.'+s)
    at('total').textContent=cleared+' vault'+(cleared===1?'':'s')+' silenced'
    at('place').textContent=g?.planet?.name||'Awaiting deployment'
    at('objective').textContent=active&&!active.done?titles[active.wave]+'  /  '+text:
      active?text:'Three waves  /  '+prize(rank)+' credits'
    at('wake').hidden=!!active
    at('wake').disabled=!!text
    at('wake').textContent=text||(threat?'Purge the vault':'Wake the vault')
    at('stats').textContent=active?'Reconstructed  /  '+active.raised:'First contact  /  18 seconds after activation'
    at('link').textContent=linked?'Cantor active  /  Destroy all Cantors to stop returns.':''
    for(const [i,row] of [...box.querySelectorAll('.stage')].entries()){
      row.textContent='0'+(i+1)+'     '+titles[i]+'     ·     '+lineUp(i,rank,!active||active.large).length
      row.classList.toggle('on',!!active&&!active.done&&i===active.wave)
    }
    at('targets').textContent=worlds.length?'Vesper territory  /  '+worlds.join('  ·  '):'Vault signals can be traced on any planet.'
    at('ongoing').textContent=entries.length?'Open vaults  /  '+entries.join('  ·  '):''
    at('front').hidden=!routes.length
    at('routes').textContent=routes.join('\n')
  }
  function open(){
    box=document.createElement('aside')
    box.id='vd-vault'
    box.setAttribute('aria-label','Vesper Dynasty')
    // All campaign and site names go through textContent in draw().
    box.innerHTML=`<style>
      body.menu-title #vd-vault,body.menu-open #vd-vault{display:none}
      #vd-vault{position:fixed;z-index:2147483645;top:10vh;right:2vw;box-sizing:border-box;
        width:min(366px,94vw);max-height:79vh;overflow:auto;padding:20px 21px 14px;border:1px solid #4d7867;
        background:linear-gradient(150deg,#122c28fa,#081519fa 45%);box-shadow:0 14px 48px #0009;
        color:#c5dbd4;font:14px/1.5 system-ui;text-align:left;pointer-events:auto}
      #vd-vault button{font:600 14px system-ui;cursor:pointer;border:1px solid #638d78;letter-spacing:.2px}
      #vd-vault .close{float:right;color:#cae9d8;background:transparent;width:29px;height:29px}
      #vd-vault .close:hover{background:#2a5045}
      #vd-vault header{display:block;cursor:grab;touch-action:none;user-select:none;position:sticky;top:-20px;
        padding:14px 20px 7px;margin:-20px -21px 0;background:#132c29;z-index:1}
      #vd-vault header:active{cursor:grabbing}
      #vd-vault header svg{float:left;margin:2px 12px 0 0}
      #vd-vault .alphabet{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin:8px 0}
      #vd-vault .alphabet div{text-align:center;background:#18312f;color:#85ffae;padding:6px 0 2px}
      #vd-vault .alphabet svg{display:block;margin:auto;width:20px;height:23px}
      #vd-vault .alphabet b{font:12px system-ui;color:#edcc8c}
      #vd-vault .brand{font:700 15px system-ui;letter-spacing:2px;color:#9bffb9}
      #vd-vault .total,#vd-vault .stats{font:12px/1.8 system-ui;color:#92afa4}
      #vd-vault .place{border-top:1px solid #335148;margin-top:15px;padding-top:11px;font:bold 24px system-ui;color:#f4edda}
      #vd-vault .objective{font-weight:600;color:#efc783;margin:3px 0 10px}
      #vd-vault .stage{padding:6px 10px;margin-bottom:2px;background:#203a3966;white-space:pre-wrap;font-size:13px}
      #vd-vault .on{border-left:3px solid #74ffa1;background:#1d493b;color:#abffc2}
      #vd-vault .wake{margin-top:11px;width:100%;padding:10px;background:#86f5aa;color:#0b2920}
      #vd-vault .wake:hover{background:#b0ffcf}
      #vd-vault .wake:disabled{cursor:default;background:#172b2a;color:#b0c9bf;font-weight:400}
      #vd-vault .stats{margin-top:5px}
      #vd-vault .targets,#vd-vault .ongoing{font-size:13px;color:#ecc685;margin-top:9px}
      #vd-vault .front{margin-top:10px;padding:9px 11px;background:#19312e;border-left:2px solid #d6b377}
      #vd-vault .front b{font:700 11px system-ui;letter-spacing:1.4px;color:#edca90}
      #vd-vault .routes{font:13px/1.6 system-ui;white-space:pre-line}
      #vd-vault details{border-top:1px solid #335148;margin:12px 0 0;padding:10px 0 1px;font-size:13px}
      #vd-vault summary{cursor:pointer;color:#95f5ae;font-weight:600}
      #vd-vault p{margin:8px 0}
    </style>
    <header title="Drag to move. Double-click to reset.">
    <button class="close" aria-label="Close">×</button>
    <svg viewBox="0 0 40 44" width="36" height="40" fill="none" stroke="#dbb573" stroke-width="3">
      <path d="M3 3 6 26 20 40 34 26 37 3M10 10 13 23 20 30 27 23 30 10"/>
      <path d="M20 1 16 15 20 23 24 15Z" fill="#89ffac" stroke="none"/>
    </svg>
    <div class="brand">VESPER DYNASTY</div><div class="total"></div>
    </header>
    <div class="place"></div><div class="objective"></div>
    <div class="stage"></div><div class="stage"></div><div class="stage"></div>
    <button class="wake"></button><div class="stats"></div><div class="link"></div>
    <div class="targets"></div><div class="ongoing"></div>
    <div class="front" hidden><b>NIGHTSPIRE</b><div class="routes"></div></div>
    <details><summary>Field guide</summary>
    <p><b>Invasion</b> • Reach the marked orbit before arrival. Destroy the Nightspire or force it to flee. Two Razors escort it.</p>
    <p><b>Purge</b> • After a landing, take a squad to an outdoor FOB on the marked planet and select Purge the vault. Clear all three waves to free the world. Machines replace infantry in these waves.</p>
    <p><b>Spread</b> • A breach lasts 15 minutes. Awakening lasts 30 more. A tomb world can launch the next ship after 45 minutes. Intercept it or cut off its source.</p>
    <p><b>Armour</b> • The Skimmer fires in threes. The Tomb Obelisk deals area damage. Spread out and eliminate the Cantor before focusing on armour.</p>
    <p><b>Air support</b> • The Wisp scouts ahead. Razors strafe in long passes. Both can reconstruct while a Cantor lives.</p>
    <p><b>Vesper alphabet</b> • Read from left to right. Each sign stands for one English letter.</p>
    <div class="alphabet">${legend}</div>
    <p>Wake one vault per planet at a temporary outdoor FOB. Return to the same site if you withdraw. Defeat each wave to open the next seal.</p>
    <p><b>Cantor and Regent</b> • Look for the forked crest and broken halo. Both repair nearby guards by 2 HP per second within 22 m.</p>
    <p><b>Escort</b> • Up to two soldiers shield the Cantor. Draw them to one side and hit the Cantor from another angle.</p>
    <p><b>Reconstruction</b> • While any Cantor lives on this battlefield, all other Vesper units, including Regents and Barges, return at 40% HP after ${rebuildSeconds} seconds. Kill the last Cantor to cancel all rings. Cantors stay dead.</p>
    <p><b>The line</b> • Needles rush the flank. Cairn Guards fire paired shots. Pallbearers pin your squad with six-round bursts.</p>
    <p>Colonists bury metal shells. The Soylent Machine cannot use them. Open the armoury to issue captured designs. This panel leaves combat running.</p>
    </details>`
    for(const type of ['pointerdown','pointermove','pointerup','mousedown','mouseup','mousemove','wheel','click','contextmenu'])
      box.addEventListener(type,e=>e.stopPropagation())
    box.querySelector('.close').onclick=close
    box.querySelector('.wake').onclick=()=>{
      const {g}=read()
      if(!reason(g))wake(g.planet.id,g.site.id)
      draw()
    }
    document.body.append(box)
    drag(box.querySelector('header'))
    draw()
    placePanel()
    observer=new ResizeObserver(placePanel)
    observer.observe(box)
  }
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.defaultPrevented||inMenu()||!read().book||e.target?.isContentEditable||
       ['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return
    const key=e.ctrlKey&&e.shiftKey&&e.code==='KeyV'
    if(!key&&!(box&&e.code==='Escape'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    toggle()
  },true)
  return {draw}
}
