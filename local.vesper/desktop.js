// These hooks are private to the two desktop builds we've inspected.
// Keep the old public names used by the mod and the isolated playtest.
export function bindings(m){
  if(m.zH?.wildDog && m.hP?.prototype?.update && m.W2?.corvette)return {
    ...m,hN:m.hQ,VK:m.W2,OJ:m.O_,RW:m.Se,qe:m.qk,qf:m.ql,a0w:m.a0R,a0y:m.a0T,oM:m.oS,
    EP:m.F4,EN:m.F2,fy:m.fA,lr:m.lw,o8:m.od,a0X:m.a1g,a0_:m.a1j,v7:m.vl,E2:m.Eh
  }
  if(m.zs?.wildDog && m.hM?.prototype?.update && m.VK?.corvette)return m
  throw Error('Unrecognised desktop exports')
}
export async function desktop(){
  const base=new URL('./assets/',document.baseURI).href
  const urls=[...document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]')]
    .map(el=>el.href||el.src).concat(performance.getEntriesByType('resource').map(e=>e.name))
  const boot=urls.find(s=>s?.startsWith(base)&&/\/boot-[\w-]+\.js(?:\?.*)?$/.test(s))
  const m=boot?await import(boot):await import(base+'boot-6XlmGVVQ.js').catch(()=>import(base+'boot-C3iwc6_q.js'))
  return bindings(m)
}
