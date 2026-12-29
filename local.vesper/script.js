// Vesper inscriptions. One angular sign for each Latin letter. The same
// path data draws both the field guide and the live speech bubbles.
import {dynasty} from './shells.js'
export const letters={
  A:'M4 1 1 4l3 3 3-3Z M4 7v4',
  B:'M1 1v6l3 3 3-3V1 M4 2v4',
  C:'M7 1 1 5l6 5 M5 5h2',
  D:'M1 1h3l3 3-3 3H1Z M4 7v4',
  E:'M1 1v3h6V1 M4 4v7 M1 8h6',
  F:'M1 11V1h6L4 4 M1 7h5',
  G:'M4 1 1 4v4l3 3 3-3V6H4',
  H:'M1 1v10 M7 1v10 M1 8l6-5',
  I:'M1 1l3 3 3-3 M4 4v7 M1 11h6',
  J:'M1 1h6v7l-3 3-3-3 M4 1v4',
  K:'M1 1v10 M7 1 2 6l5 5 M6 6h1',
  L:'M1 1v7l3 3 3-3 M4 1v4h3',
  M:'M1 9V1l3 3 3-3v8 M4 7v4',
  N:'M1 11V2l6 7V1 M4 1v1 M4 10v1',
  O:'M4 1 1 4v4l3 3 3-3V4Z M4 5v2',
  P:'M1 11V4l3-3 3 3-3 3 M1 4h3',
  Q:'M1 1h6v6H1Z M4 4v4l3 3',
  R:'M4 11V1 M1 4l3-3 3 3 M1 7l3-3 3 3',
  S:'M7 1H4L1 4l6 4-3 3H1',
  T:'M1 1h6 M4 1v10 M1 5l3 3 3-3',
  U:'M1 1v7h6V1 M4 8v3 M4 1v3',
  V:'M1 1v4l3 6 3-6V1 M4 2v3',
  W:'M1 3v8l3-3 3 3V3 M4 1v4',
  X:'M1 1l6 10 M7 1 1 11 M4 1v1 M4 10v1',
  Y:'M1 1v3l3 3 3-3V1 M4 7v4 M4 1v1',
  Z:'M1 1h6L1 11h6 M1 6h6'
}
export const lines={
  wake:'The vault awakens.',mark:'Intruders marked.',flank:'Their flank is open.',
  fire:'Furnace online.',crown:'Even stars must kneel.',hold:'Shield the Cantor.',
  ranks:'Close ranks.',rise:'Rise. The choir calls.',repeat:'I remember death.',
  lost:'The choir falls silent.',armor:'Prism charged.',lock:'Target acquired.'
}
export function inscription(text){
  let w=0,paths=''
  for(const ch of text.toUpperCase()){
    const d=letters[ch]
    if(d){paths+='<path transform="translate('+w+' 0)" d="'+d+'"/>';w+=11}
    else if(ch===' ')w+=6
    else if(ch==='.') {paths+='<path transform="translate('+w+' 0)" d="M1 10v1"/>';w+=5}
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 '+w+' 12" width="'+(w*1.38)+'" height="17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="bevel" stroke-linecap="square">'+paths+'</svg>'
}
export const legend=Object.keys(letters).map(k=>'<div>'+inscription(k)+'<b>'+k+'</b></div>').join('')

function write(el,text){
  el.dataset.vesper='1'
  el.setAttribute('aria-label',text)
  el.innerHTML='<span class="vd-signal">'+inscription(text)+'</span>'
}
export function speech(core){
  const talk=core.a0X?.default,state=talk?._B
  if(!Array.isArray(state?.subs)||talk.name!=='barks'||!document.head)return
  const style=document.createElement('style')
  style.textContent=`
    .vd-signal{display:block;padding:6px 9px;background:#091818f5;border:1px solid #448267;
      color:#89ffb0;box-shadow:0 2px 10px #0007;line-height:0}
    .vd-signal svg{max-width:min(294px,67vw);height:auto;filter:drop-shadow(0 0 3px #34ff8e80)}
    /* The HUD sets transform to the speaker's projected position. Keep
       that transform and align the glyphs above it like native bubbles. */
    .ui-bubble[data-vesper]{width:max-content;translate:-50% calc(-100% - 8px)}
    .ui-bubble[data-vesper] .vd-signal{clip-path:polygon(0 0,calc(100% - 6px) 0,100% 6px,100% 100%,0 100%)}
    .ui-bubble[data-vesper]::after{content:"";display:block;margin:auto;width:0;border:5px solid transparent;border-top-color:#69f5ab}
  `
  document.head.append(style)
  // This build assigns the Reaver voice to every unrecognised faction.
  // Exclude only Vespers from the voice system's automatic speaker scan.
  // Never remove units from the simulation or replace a shared sound.
  const views=new WeakMap(),base=talk.campaignUpdate
  if(typeof base==='function')talk.campaignUpdate=function(c,dt,g,...args){
    if(!g?.enemies?.some(dynasty))return base.call(this,c,dt,g,...args)
    if(!views.has(g))views.set(g,Object.create(g,{enemies:{get(){
      return g.enemies.filter(u=>!dynasty(u))
    }}}))
    return base.call(this,c,dt,views.get(g),...args)
  }
  // Event-driven cries use a different route. Convert any such captions
  // before the game draws them, including the subtitle box when bubbles
  // are disabled. A bubble carries the actual speaker, not just a label.
  function translate(){
    for(const entry of state.subs){
      const el=entry.el
      if(entry.out||!el||el.dataset.vesper)continue
      const u=entry.at?.u
      const ours=u?dynasty(u):entry.box==='hx'&&el.querySelector('b')?.textContent==='Vesper'
      if(!ours)continue
      write(el,el.querySelector('span')?.textContent||lines.lock)
      entry.w=entry.h=0
    }
  }
  function show(key,u){
    const opts=core.g?.('gameplay')
    if(opts?.chatter==='off')return false
    if(opts?.subtitles===false)return
    const bubble=opts?.bubbles!==false,field=bubble?'bubEl':'hxEl'
    const ui=document.getElementById('ui')
    if(!ui||!u.pos)return
    let layer=state[field]
    if(!layer?.isConnected){
      layer=document.createElement('div')
      layer.id=bubble?'ui-bubbles':'ui-subs-hx'
      layer.setAttribute('role','log')
      layer.setAttribute('aria-live','polite')
      ui.append(layer)
      state[field]=layer
    }
    for(const s of state.subs)if(!s.out&&s.el?.dataset.vesper){
      s.out=true;s.el.remove()
    }
    const el=document.createElement('div')
    el.className=bubble?'ui-bubble is-hostile':'ui-sub is-hostile'
    write(el,lines[key])
    layer.append(el)
    state.subs.push({el,box:bubble?'bub':'hx',out:false,until:performance.now()/1000+3.2,
      at:{u,p:{x:u.pos.x,y:u.pos.y||0,z:u.pos.z}},w:0,h:0})
  }
  return {translate,show}
}
