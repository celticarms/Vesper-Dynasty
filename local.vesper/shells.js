// Dossiers and remains. Only namespaced Vesper chassis count as machines.
// Carrying a captured Vesper gun does not make a human ineligible for Soylent.
const ns='local.vesper:',culture=ns+'choir'
const notes={
  cairn:['Cairn Guard','Line infantry','Two pulses. One target. Hold until the last light fades.'],
  needle:['Needle','Flank scout','The blind side of a firing line belongs to us.'],
  pall:['Pallbearer','Heavy gunner','Six embers from the furnace. Six more for the living.'],
  cantor:['Cantor','Reconstruction','While one voice remains, the fallen will answer.'],
  regent:['Hollow Regent','Sovereign','The capital fell ages ago. Its last order still stands.']
}
const owner=ns+'dynasty'
export const hulls=['skimmer','barge','obelisk']
export function hull(u){
  if(!u?.isVehicle||u.consumed)return
  return hulls.find(k=>u.vehicleKind===ns+k||u.enemyKind===ns+k||
    u.kind===ns+'raider'+k[0].toUpperCase()+k.slice(1)||u.archetype==='v_'+ns+k)
}
export function dynasty(u){
  return u?.side==='hostile'&&!u.consumed&&(u.faction===owner||u.ai?.faction===owner||
    u.roster===owner||u.ai?.roster===owner||u.ident?.culture===culture)
}
export function chassis(u){
  if(!u||u.isVehicle||u.isDrone||u.isCraft||u.civilian||u.consumed||u.structure)return
  // Town patrols and saved army units can use a stock role (e.g. Rifleman)
  // with Dynasty colours. Use the closest shell for the card and gun.
  for(const role of [u.role,u.archetype,u.look?.garb]){
    if(typeof role!=='string'||!role.startsWith(ns))continue
    const key=role.slice(ns.length)
    if(Object.hasOwn(notes,key))return role
  }
  if(!dynasty(u))return
  return ns+(['heavy','gunner'].includes(u.role)?'pall':['scout','runner'].includes(u.role)?'needle':'cairn')
}
export function identify(u){
  const key=chassis(u)?.slice(ns.length)
  if(!key||u.side!=='hostile')return
  const [name,title,trait]=notes[key]
  if(u.ident?.culture===culture&&u.ident.trait===trait&&u.name===name)return
  u.name=name
  u.ident={name,first:name,last:'',nick:'',rank:'',title,role:title,roleKey:u.role,
    ageBand:title,trait,culture,seed:u.id??0}
}
function metal(body){
  return chassis(body)||body.ident?.culture===culture||body.faction===ns+'dynasty'||
    body.ai?.faction===ns+'dynasty'||body.roster===ns+'dynasty'||body.ai?.roster===ns+'dynasty'||
    hulls.some(k=>body.role==='v_'+ns+k||body.vehicleKind===ns+k||
      body.kind===ns+'raider'+k[0].toUpperCase()+k.slice(1))
}
// Same burial convention as Voraxis. Undefined tells the colony to look
// for a vat. Null routes this specific job to its grave instead. Do not
// remove the body, consume its loot or interfere with reconstruction.
export function burial(g){
  for(const worker of g.units??[]){
    const job=worker.order
    if(job?.type!=='colonyBurial'||!job.body||job.vat===null||!metal(job.body))continue
    if(job.vat||job.vatAt){
      job.vatAt=null
      job.bury=0
      worker.path=null
    }
    job.vat=null
  }
}

const crest={
  cairn: ['........','........','....ssnn','...snnpp','..snpnnn','..snnsjs'],
  needle:['.j......','.s......','.sn..sss','..nsnnpp','..sppnnn','...snnsj'],
  pall:  ['........','..ss....','.snnssss','.snspnpp','.snsgggg','.ssnnsjs'],
  cantor:['..g.....','..g.....','..gs...j','..gg..gj','...ggnng','...sgppg'],
  regent:['....ggg.','..gg...j','.g...g.j','.g..gpgg','.g.gnnpg','.gsgsnnj']
}
function mask(key){
  const colors={s:'#385359',n:'#829d9e',p:'#d8e8dd',g:'#e0b56b',j:'#56ff99',d:'#071319',t:'#108d64'}
  const rows=[...crest[key],'..nppppn','..npdddp','..sddjjd','...pnddn',
    '...spppd','....nsnd','....snpp','.....ndp','......nn','.......s']
  let art=''
  rows.forEach((row,y)=>[...row,...[...row].reverse()].forEach((c,x)=>{
    if(colors[c])art+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+colors[c]+'"/>'
  }))
  return encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'+art+'</svg>')
}
export function dossiers(core,duty){
    // The dossier row hook is private to the December 19 Windows build.
    if(!Array.isArray(core.RW)||!Object.isExtensible(core.RW)||typeof core.qe!=='function')
      throw Error('NPC card hook unavailable')
    if(document.getElementById('vd-masks'))return
    core.RW.push(u=>{
      const key=chassis(u)?.slice(ns.length)
      if(!key||u.side!=='hostile')return ''
      const state=u.dead||!u.alive?'Inert alloy':duty(u)||'Active'
      return '<dt data-vd="'+key+'">Chassis</dt><dd>'+state+'</dd>'
    })
    const style=document.createElement('style')
    style.id='vd-masks'
    const card='.dz-npc:has(dt[data-vd])'
    style.textContent=['.dz-pt','.dz-role','.dz-rank'].map(cls=>card+' '+cls).join(',')+
      '{display:none}'+card+' .dz-head::before{content:"";flex:none;width:60px;height:60px;'+
      'border:1px solid #458f72;background:#101f23 var(--vd-mask) center/contain no-repeat;image-rendering:pixelated}'+
      Object.keys(notes).map(k=>'.dz-npc:has(dt[data-vd="'+k+'"]){--vd-mask:url("data:image/svg+xml,'+mask(k)+'")}').join('\n')
    document.head.append(style)
}
