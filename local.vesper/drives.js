// Engine sockets in GLB space, in metres. The bow is +X. Each entry is
// [exhaust lip x, y, z, bell radius, full burn length].
export const drivePorts={
  // build-vesper-flight raises the atmospheric fuselage 0.226 m above its base.
  razorModel:[[-1.29,.226,0,.173,1.38]],
  nightspire:[[-62,11,0,6.35,37],[-59,10,-10.5,4.8,23],[-59,10,10.5,4.8,23]],
  wing:[[-11.5,2.35,0,2.15,10.8],[-7.3,1.65,-4,1.65,6.4],[-7.3,1.65,4,1.65,6.4]],
  descent:[[-6.5,1.72,-1.4,1.17,5.3],[-6.5,1.72,1.4,1.17,5.3]]
}

// Each ship gets one indexed mesh. Closed tubes bound the gas so the shader
// runs only over the exhaust. Hull depth hides the jets from the bow.
export function driveMesh(T,key){
  const ports=drivePorts[key]
  if(!ports)return
  const pos=[],port=[],burn=[],index=[],segments=12
  for(const [i,[x,y,z,r,length]] of ports.entries()){
    const start=pos.length/3
    for(const dx of [.10*r,-length]){
      for(let j=0;j<segments;j++){
        const a=j*Math.PI*2/segments
        pos.push(x+dx,y+r*1.08*Math.cos(a),z+r*1.08*Math.sin(a))
        port.push(x,y,z,r)
        burn.push(length/r,i*2.4)
      }
    }
    for(let j=0;j<segments;j++){
      const a=start+j,b=start+(j+1)%segments,c=a+segments,d=b+segments
      index.push(a,c,b,b,c,d)
      if(j&&j<segments-1)index.push(start,a,b,start+segments,d,c)
    }
  }
  const g=new T.e()
  g.setAttribute('position',new T.F(pos,3))
  g.setAttribute('port',new T.F(port,4))
  g.setAttribute('burn',new T.F(burn,2))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}

export function driveMaterial(T){
  return new T.ac({
    uniforms:{clock:{value:0},thrust:{value:1},phase:{value:0}},
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec4 port;
      attribute vec2 burn;
      uniform float clock,thrust,phase;
      varying vec3 localJet,eye;
      varying vec2 jet;
      void main(){
        float seed=burn.y+phase;
        float stretch=(.24+.76*thrust)*(1.+.016*sin(clock*13.+seed)+.012*sin(clock*19.-seed));
        vec3 offset=position-port.xyz;
        offset.x*=stretch;
        jet=vec2(burn.x*stretch,seed);
        localJet=offset*vec3(-1.,1.,1.)/port.w;
        eye=normalize(vec3(-modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(port.xyz+offset,1.);
      }`,
    fragmentShader:`
      uniform float clock,thrust;
      varying vec3 localJet,eye;
      varying vec2 jet;
      void main(){
        // Integrate a short chord of the plume along the orthographic sightline.
        // The width contracts between compression cells as the gas travels aft.
        vec3 ray=eye/max(.01,length(eye.yz));
        vec3 p=localJet-ray*dot(localJet.yz,ray.yz);
        float span=1.-.77*clamp(p.x/jet.x,0.,1.);
        float gas=0.,hot=0.,rim=0.;
        for(int i=0;i<12;i++){
          vec3 s=p+ray*((float(i)-5.5)*span/6.);
          float u=clamp(s.x/jet.x,0.,1.);
          float flow=s.x*5.8-clock*17.+jet.y;
          float wave=sin(s.x*4.6+.4*sin(flow*.42));
          vec2 curl=vec2(sin(flow),cos(flow*.78))*.043*u;
          float radius=.66*pow(1.-u,.73)*(1.+.064*wave+.025*sin(flow*1.4));
          float q=length(s.yz-curl)/max(.008,radius);
          float fade=smoothstep(-.09,.02,s.x)*(1.-smoothstep(.66,1.,u));
          float density=fade*(1.-smoothstep(.62,1.04,q));
          float inner=1.-smoothstep(.15,.59-.16*wave,q);
          float shell=1.-smoothstep(.024,.13,abs(q-.78-.043*sin(flow*.82)));
          gas+=density*(.61+.13*sin(flow-2.*q))+.52*shell*fade;
          hot+=inner*density*(1.-u)*(.76-.24*wave);
          rim+=shell*fade;
        }
        float weight=span/6.;
        float alpha=(1.-exp(-3.6*gas*weight))*(.67+.33*thrust);
        vec3 col=mix(vec3(.005,.74,.12),vec3(.02,1.,.22),smoothstep(0.,.61,gas*weight));
        col+=vec3(.14,.30,.15)*smoothstep(.17,.49,rim*weight);
        col=mix(col,vec3(.63,1.,.75),smoothstep(.025,.29,hot*weight));
        gl_FragColor=vec4(col,alpha);
      }`
  })
}

// Mesh clones share the program and geometry. Set uniforms at draw time so
// a fighter can accelerate independently of its escort and the flagship.
function beforeDriveDraw(renderer,scene,camera,geometry,material){
  material.uniforms.clock.value=this.burnClock
  material.uniforms.thrust.value=this.thrust
  material.uniforms.phase.value=this.burnPhase
  material.uniformsNeedUpdate=true
}
export function driveBurn(mesh,e,clock){
  // Tactical fighters have velocity instead of the orbital throttle field.
  // Keep a short idle burn through the turn at the end of a strafing run.
  const throttle=e.isDrone
    ? .3+.7*Math.min(1,Math.hypot(e.vel?.x??0,e.vel?.z??0)/(e.def?.speed||16))
    : e.throttle??1
  mesh.visible=!e.dead&&e.alive!==false&&e.hp>0&&throttle>.05
  if(!mesh.visible)return
  mesh.thrust=Math.min(1.2,throttle*(e.mode==='flee'?1.2:1))
  mesh.burnClock=clock
  mesh.burnPhase=((Number(e.id)||0)%1024)*1.79
  mesh.onBeforeRender=beforeDriveDraw
}
