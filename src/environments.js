import * as THREE from 'three';

/** Original procedural sets. Coordinates and architecture are experience design, not canon.
 * Builders own no clock, renderer, event listeners, DOM, textures or simulation state.
 * The caller animates returned parts and disposes unique resources in each returned graph.
 */
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function random(seed) {
  let s = (Number(seed) >>> 0) || 73;
  return () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
}

function kit() {
  const geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 12),
    sphere: new THREE.SphereGeometry(1, 16, 10),
  };
  const metal = (color, roughness = 0.46, metalness = 0.7) => new THREE.MeshStandardMaterial({color, roughness, metalness});
  const mat = {
    obsidian: metal(0x101c25, 0.42, 0.7),
    dark: metal(0x070e16, 0.64, 0.45),
    steel: metal(0x52636e, 0.38, 0.8),
    pale: metal(0xa0b2b8, 0.54, 0.5),
    gold: metal(0xa58b54, 0.38, 0.78),
    bronze: metal(0x635136, 0.57, 0.64),
    cyan: new THREE.MeshStandardMaterial({color:0x367c91, emissive:0x2a8098, emissiveIntensity:1.25, roughness:0.4}),
    warm: new THREE.MeshStandardMaterial({color:0xe2c28a, emissive:0xe6b86a, emissiveIntensity:1.4, roughness:0.5}),
    white: new THREE.MeshStandardMaterial({color:0xb9d3d9, emissive:0x8fb5bf, emissiveIntensity:0.7, roughness:0.5}),
    glass: new THREE.MeshStandardMaterial({color:0x12323e, metalness:0.38, roughness:0.15, emissive:0x123441, emissiveIntensity:0.32}),
    green: metal(0x527c63, 1, 0),
    earth: metal(0x595345, 1, 0),
  };
  function mesh(parent, geometry, material, position = [0,0,0], scale = [1,1,1], rotation = [0,0,0]) {
    const m = new THREE.Mesh(geometry, material);
    m.position.fromArray(position); m.scale.fromArray(scale); m.rotation.set(...rotation);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function box(parent, size, position, material = mat.obsidian, rotation) { return mesh(parent,geo.box,material,position,size,rotation); }
  function cylinder(parent,radius,height,position,material=mat.steel,rotation) { return mesh(parent,geo.cylinder,material,position,[radius,height,radius],rotation); }
  function torus(parent,radius,tube,position,material=mat.gold,rotation,arc=TAU) {
    return mesh(parent,new THREE.TorusGeometry(radius,tube,6,Math.max(24,Math.ceil(radius*6)),arc),material,position,[1,1,1],rotation);
  }
  function beam(parent,a,b,width,material=mat.steel) {
    const va=new THREE.Vector3(...a), vb=new THREE.Vector3(...b), delta=vb.clone().sub(va);
    const m=mesh(parent,geo.box,material,va.clone().add(vb).multiplyScalar(.5).toArray(),[width,delta.length(),width]);
    m.quaternion.setFromUnitVectors(UP,delta.normalize()); return m;
  }
  function batch(parent,geometry,material,items) {
    if (!items.length) return null;
    const m=new THREE.InstancedMesh(geometry,material,items.length), o=new THREE.Object3D();
    items.forEach((v,i)=>{
      o.position.fromArray(v.p||[0,0,0]); o.scale.fromArray(v.s||[1,1,1]); o.rotation.set(...(v.r||[0,0,0]));
      if(v.q) o.quaternion.copy(v.q); o.updateMatrix(); m.setMatrixAt(i,o.matrix);
      if(v.color!==undefined) m.setColorAt(i,new THREE.Color(v.color));
    });
    m.instanceMatrix.needsUpdate=true; if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.castShadow=true; m.receiveShadow=true; m.computeBoundingSphere(); parent.add(m); return m;
  }
  return {geo,mat,mesh,box,cylinder,torus,beam,batch};
}

function group(parent,name,position=[0,0,0]) {
  const g=new THREE.Group(); g.name=name; g.position.fromArray(position); if(parent)parent.add(g); return g;
}

function ringTicks(k,parent,radius,count=96) {
  const ticks=[];
  for(let i=0;i<count;i++){
    const a=i/count*TAU, large=i%8===0;
    ticks.push({p:[Math.cos(a)*radius,Math.sin(a)*radius,0],s:[large?.65:.28,.065,.1],r:[0,0,a]});
  }
  k.batch(parent,k.geo.box,k.mat.gold,ticks);
}

export function buildObservatory() {
  const k=kit(), g=group(null,'Grand observatory'), rings=[], arms=[];
  // The lowest gimbal sweeps below floor level inside a real open instrument well.
  const floorShape=new THREE.Shape();floorShape.absarc(0,0,62,0,TAU,false);
  const well=new THREE.Path();well.absarc(12,0,28.5,0,TAU,true);floorShape.holes.push(well);
  const floorGeo=new THREE.ExtrudeGeometry(floorShape,{depth:1.8,bevelEnabled:false,curveSegments:96});floorGeo.rotateX(-Math.PI/2);
  k.mesh(g,floorGeo,k.mat.dark,[0,-2.6,0]);
  const wellGeo=new THREE.CylinderGeometry(28.5,28.5,13,64,1,true);
  k.mesh(g,wellGeo,new THREE.MeshStandardMaterial({color:0x101c25,roughness:.65,side:THREE.DoubleSide}),[12,-7.3,0]);
  k.cylinder(g,28.5,1,[12,-14.3,0],k.mat.dark);
  k.cylinder(g,5.4,13,[12,-6,0],k.mat.obsidian);
  for(const r of [29,31,46,59])k.torus(g,r,.065,[r<40?12:0,-.77,0],r===29?k.mat.cyan:k.mat.bronze,[Math.PI/2,0,0]);
  const floorInlays=[], columns=[], capitals=[], lights=[];
  for(let i=0;i<32;i++){
    const a=i/32*TAU, x=Math.sin(a)*55,z=Math.cos(a)*55;
    floorInlays.push({p:[Math.sin(a)*44,-.78,Math.cos(a)*44],s:[.08,.04,23],r:[0,a,0]});
    if(z<25){
      columns.push({p:[x,20,z],s:[1.6,42,2.4],r:[0,a,0]});
      capitals.push({p:[x,41.5,z],s:[3.7,1.6,4.2],r:[0,a,0]});
      lights.push({p:[x*.987,20,z*.987],s:[.1,31,.1]});
      k.beam(g,[x,39,z],[x*.66,49,z*.66],1.1,k.mat.obsidian);
    }
  }
  k.batch(g,k.geo.box,k.mat.bronze,floorInlays); k.batch(g,k.geo.box,k.mat.obsidian,columns);
  k.batch(g,k.geo.box,k.mat.steel,capitals); k.batch(g,k.geo.box,k.mat.white,lights);
  k.torus(g,39,1.4,[0,49,0],k.mat.obsidian,[Math.PI/2,0,0]);
  k.torus(g,38.1,.12,[0,48.4,0],k.mat.gold,[Math.PI/2,0,0]);
  // Rear aperture: the actual cosmic scene is visible through an open architectural frame.
  k.torus(g,34,1.2,[0,16,-43],k.mat.obsidian,[0,0,0],Math.PI);
  k.torus(g,32.5,.12,[0,16,-43],k.mat.pale,[0,0,0],Math.PI);
  for(const x of [-34,34])k.box(g,[2.8,18,3],[x,7,-43],k.mat.obsidian);
  const instrument=group(g,'Topology instrument',[12,15,0]);
  const alignments=[[.28,-.5,.15],[1.05,.15,-.3],[.35,1.15,.22]];
  for(let i=0;i<3;i++){
    const r=24-i*2.1, ring=group(instrument,`Axis ${i+1}`); ring.rotation.set(...alignments[i]);
    ring.userData.restRotation=alignments[i].slice();
    k.torus(ring,r,.34,[0,0,0],k.mat.steel); k.torus(ring,r-.52,.1,[0,0,0],k.mat.gold);
    k.torus(ring,r+.45,.07,[0,0,0],i===0?k.mat.cyan:k.mat.bronze); ringTicks(k,ring,r,112);
    for(let j=0;j<4;j++){
      const a=j/4*TAU, x=Math.cos(a)*r,y=Math.sin(a)*r;
      k.box(ring,[1.9,1.1,1.3],[x,y,0],k.mat.dark,[0,0,a]);
      k.box(ring,[.4,.48,1.38],[x,y,0],k.mat.gold,[0,0,a]);
    }
    rings.push(ring);
  }
  k.cylinder(g,8.5,1.9,[12,.4,0],k.mat.obsidian); k.cylinder(g,6.5,.35,[12,1.55,0],k.mat.steel);
  k.torus(g,6.6,.08,[12,1.77,0],k.mat.cyan,[Math.PI/2,0,0]);
  for(let i=0;i<3;i++){
    const a=i/3*TAU+.45, arm=group(g,`Target alignment arm ${i+1}`,[12+Math.cos(a)*14,1,Math.sin(a)*14]);
    arm.rotation.y=-a; k.cylinder(arm,1.8,.8,[0,.2,0],k.mat.steel);
    k.beam(arm,[0,.5,0],[0,8,-1],1.3,k.mat.obsidian); k.beam(arm,[0,8,-1],[-3,15,-2],.85,k.mat.steel);
    k.cylinder(arm,1.2,.7,[-3,15,-2],k.mat.gold,[0,0,Math.PI/2]);
    k.box(arm,[2.8,1.1,3.4],[-3.4,15,-3.4],k.mat.dark);
    k.box(arm,[1.6,.15,2],[-3.4,15.6,-3.4],k.mat.cyan); arms.push(arm);
  }
  // Optical suspension and a real, accessible floor console give the chamber a working scale.
  k.cylinder(g,2.5,2,[12,42,0],k.mat.steel); k.cylinder(g,3.8,.4,[12,40.8,0],k.mat.dark);
  k.cylinder(g,2.2,.15,[12,40.5,0],k.mat.cyan);
  for(const dx of [-6,6])k.beam(g,[12+dx,48,0],[12+dx*.2,42,0],.2,k.mat.steel);
  const console=group(g,'Observation console',[-19,0,23]);
  k.box(console,[10,1.3,4],[0,3,0],k.mat.steel,[-.2,0,0]);
  k.box(console,[8.8,.13,3.3],[0,3.65,-.1],k.mat.dark,[-.2,0,0]);
  for(const x of [-3.8,3.8])k.box(console,[.7,3,2],[x,1.5,0],k.mat.obsidian);
  for(let i=0;i<5;i++)k.cylinder(console,.26,.14,[-3+i*1.45,3.9,.3],i===0?k.mat.cyan:k.mat.gold);
  const mapSocket=group(g,'Shared network projection',[12,15,0]);
  g.userData.designStatus='experimental observatory';
  return {group:g,rings,arms,mapSocket};
}

export function buildAnchor() {
  const k=kit(), g=group(null,'Experimental Hookshot anchor'), rings=[],clamps=[];
  for(let i=0;i<2;i++){
    const r=group(g,`Magnetic alignment ring ${i+1}`,[0,0,i?1.8:-1.8]);
    k.torus(r,4.6,.38,[0,0,0],k.mat.obsidian); k.torus(r,4.12,.095,[0,0,0],k.mat.cyan);
    ringTicks(k,r,4.6,48); rings.push(r);
  }
  const ribs=[];
  for(let i=0;i<8;i++){
    const a=i/8*TAU; ribs.push({p:[Math.cos(a)*4.6,Math.sin(a)*4.6,0],s:[.5,.5,4],r:[0,0,a]});
    const c=group(g,`Lock jaw ${i+1}`,[Math.cos(a)*3.9,Math.sin(a)*3.9,-1.8]);c.rotation.z=a;
    k.box(c,[1.5,.45,.8],[0,0,0],k.mat.steel);k.box(c,[.45,.75,.9],[-.65,0,-.2],k.mat.gold);
    c.userData.restPosition=c.position.toArray();clamps.push(c);
  }
  k.batch(g,k.geo.box,k.mat.steel,ribs);
  for(const x of [-7,7]){
    k.box(g,[3,2.1,3],[x,0,0],k.mat.obsidian); k.box(g,[.13,1.4,2.3],[x+Math.sign(x)*1.52,0,0],k.mat.gold);
    k.beam(g,[x*.68,0,0],[x,0,0],.65,k.mat.steel);
    k.box(g,[1.3,4.8,.2],[x,3.3,0],k.mat.dark); k.box(g,[1.3,4.8,.2],[x,-3.3,0],k.mat.dark);
  }
  const reel=group(g,'Reserve line reel',[0,-6,0]);
  k.cylinder(reel,1.15,1.8,[0,0,0],k.mat.bronze,[0,0,Math.PI/2]);
  for(const x of [-1,1])k.cylinder(reel,1.4,.16,[x,0,0],k.mat.steel,[0,0,Math.PI/2]);
  return {group:g,rings,clamps,reel};
}

export function buildVessel() {
  const k=kit(),g=group(null,'Drag’shuttle · experimental hull'),windows=[];
  const shape=new THREE.Shape();shape.moveTo(-2.35,-.8);shape.lineTo(-2.7,.1);shape.lineTo(-1.7,1.2);shape.lineTo(1.7,1.2);shape.lineTo(2.7,.1);shape.lineTo(2.35,-.8);shape.closePath();
  const hull=new THREE.ExtrudeGeometry(shape,{depth:8.7,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.15,bevelThickness:.2});
  k.mesh(g,hull,k.mat.pale,[0,0,-3.6]);
  const nose=new THREE.ConeGeometry(2.4,3.4,4);nose.rotateX(-Math.PI/2);nose.rotateZ(Math.PI/4);
  k.mesh(g,nose,k.mat.steel,[0,.05,-4.9],[1,.55,1]);
  k.box(g,[1.5,.45,9.5],[0,-.95,.3],k.mat.dark); k.box(g,[2.5,.75,3.2],[0,1.15,-1.3],k.mat.glass);
  k.box(g,[.12,.78,3.4],[0,1.2,-1.3],k.mat.steel);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)windows.push(k.box(g,[.08,.32,.65],[side*2.62,.4,-1.3+i*1.02],k.mat.warm));
    k.box(g,[.42,1.3,7],[side*2.58,-.15,1.05],k.mat.obsidian);
    k.box(g,[1.1,.25,3.5],[side*3,-.3,2.9],k.mat.steel,[0,side*.13,0]);
    k.box(g,[.12,.06,5.5],[side*2.8,.53,.9],k.mat.gold);
    k.cylinder(g,.6,1.8,[side*1.5,0,5.4],k.mat.dark,[Math.PI/2,0,0]);
    k.cylinder(g,.36,.04,[side*1.5,0,6.32],k.mat.cyan,[Math.PI/2,0,0]);
  }
  const launcher=group(g,'Telescopic deployment assembly',[0,1,-4.4]);
  k.box(launcher,[1.1,.75,2.2],[0,.45,.25],k.mat.obsidian);
  for(const x of [-.38,.38])k.box(launcher,[.16,.16,2.5],[x,.85,-.5],k.mat.steel);
  k.cylinder(launcher,.28,1.4,[0,.55,-1.2],k.mat.gold,[Math.PI/2,0,0]);
  const reel=group(g,'Tension reel',[-3.05,.35,1.25]);
  k.cylinder(reel,.94,1.2,[0,0,0],k.mat.bronze,[0,0,Math.PI/2]);
  for(const x of [-.65,.65]){k.cylinder(reel,1.12,.13,[x,0,0],k.mat.steel,[0,0,Math.PI/2]);k.torus(reel,.78,.055,[x*1.12,0,0],k.mat.gold,[0,Math.PI/2,0]);}
  const clampPart=group(g,'Magnetic terminal',[0,1,-6.1]);
  k.box(clampPart,[1.55,.42,.7],[0,0,0],k.mat.steel);
  for(const x of [-.68,.68]){k.box(clampPart,[.25,.75,.8],[x,-.12,-.2],k.mat.obsidian);k.box(clampPart,[.3,.2,.2],[x,-.4,-.65],k.mat.cyan);}
  const cableGeo=new THREE.CylinderGeometry(.034,.034,1,6);cableGeo.rotateX(Math.PI/2);cableGeo.translate(0,0,-.5);
  const cable=k.mesh(g,cableGeo,k.mat.pale,[0,1,-5]);cable.visible=false;
  cable.userData.axis='-Z';cable.userData.unitLength=1;cable.userData.socket=[0,1,-5];
  // Root controls cable.scale.z (length); geometry spans z=0 to z=-1 at this socket.
  return {group:g,launcher,reel,clamp:clampPart,cable,windows};
}

function noise(x,y,z) {
  return Math.sin(x*3.1+y*2.7-z*1.8)*.48+Math.sin(y*7.7+z*5.1+x*2.2)*.26+Math.sin(z*15.3-x*9.4+y*6.7)*.13+Math.sin(x*29.1+y*19.7+z*11.3)*.07;
}

function planetModel(k,parent,kind,rng) {
  const p=group(parent,`${kind} world · illustrative geography`,[0,-15,-65]);
  const geo=new THREE.SphereGeometry(35,96,56),pos=geo.attributes.position,colors=[];
  const dry=['shipyard','station','dead','quiet','isolated','blood','scarred'].includes(kind);
  const gas=['habitat','gas-giant'].includes(kind),ocean=['ocean','city','syrin'].includes(kind);
  const craters=Array.from({length:16},()=>new THREE.Vector3(rng()*2-1,rng()*2-1,rng()*2-1).normalize());
  const v=new THREE.Vector3(),c=new THREE.Color();
  const sea=new THREE.Color(kind==='city'?0x0b1f35:0x144762),land=new THREE.Color(0x2a5756);
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();const n=noise(v.x,v.y,v.z),detail=noise(v.z*2,v.x*2,v.y*2);
    let h=0;
    if(gas){
      const bands=.5+.5*Math.sin(v.y*35+n*3);
      c.set(kind==='gas-giant'?0x3e535e:0x39334f).lerp(new THREE.Color(kind==='gas-giant'?0x82969e:0x766784),bands*.65);
    }else if(dry){
      h=n*.6; for(const cr of craters){const d=v.distanceTo(cr);if(d<.22)h-=Math.pow(1-d/.22,2)*1.4;if(d>.14&&d<.21)h+=Math.sin((d-.14)/.07*Math.PI)*.38;}
      const pale=kind==='shipyard'?0xabb1ad:kind==='scarred'?0x6b7680:0x4b515a;
      c.set(pale).multiplyScalar(.72+(n+.9)*.3);
      if(kind==='scarred'&&Math.sin(v.x*9+v.y*5+n*4)>.5)c.lerp(new THREE.Color(0x202c35),.5);
    }else if(kind==='agriculture'){
      h=Math.max(0,n)*.8;c.set(0x355d4d).lerp(new THREE.Color(0x9b9a63),clamp((n+.5)*.75));
    }else{
      const isLand=n>.19;h=isLand?(n-.19)*.9:0;c.copy(isLand?land:sea);
      c.multiplyScalar(.85+detail*.2);if(ocean&&v.y>.85)c.lerp(new THREE.Color(0xaac3c4),clamp((v.y-.85)*5));
    }
    v.multiplyScalar(35+h);pos.setXYZ(i,v.x,v.y,v.z);colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  k.mesh(p,geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:dry?.98:.84,metalness:0}));
  if(!dry){
    const atmosphere=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.BackSide,
      uniforms:{tint:{value:new THREE.Color(gas?0x6b7494:0x538da3)}},
      vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 mv=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-mv.xyz; gl_Position=projectionMatrix*mv;}',
      fragmentShader:'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.7);gl_FragColor=vec4(tint,.45*rim);}'
    });
    k.mesh(p,new THREE.SphereGeometry(35.6,64,40),atmosphere);
  }
  if(ocean||kind==='scarred')clouds(k,p,rng,kind==='scarred');
  if(['ocean','city','syrin','agriculture'].includes(kind))cityLights(k,p,rng,kind==='city'?1350:500);
  if(['quiet','isolated'].includes(kind)){
    const light=k.mesh(p,k.geo.sphere,k.mat.warm,[8,9,32.7],[.12,.12,.12]);light.name='One visible light';
  }
  if(kind==='agriculture')fields(k,p,rng);
  return p;
}

function clouds(k,parent,rng,scarred=false) {
  const vertices=[],indices=[],colors=[],white=new THREE.Color(scarred?0x8f9eac:0xb0ced1);
  const cyclones=scarred?4:6;
  for(let c=0;c<cyclones;c++){
    const normal=new THREE.Vector3(rng()*1.7-.85,rng()*1.55-.65,.4+rng()*.6).normalize();
    const u=new THREE.Vector3().crossVectors(UP,normal).normalize(),v=new THREE.Vector3().crossVectors(normal,u).normalize();
    for(let arm=0;arm<4;arm++){
      const base=vertices.length/3;
      for(let i=0;i<48;i++){
        const f=i/47,a=f*5.4+arm/4*TAU,rad=.012+f*(scarred?.2:.27),width=(.004+Math.sin(f*Math.PI)*.014)*(1-f*.5);
        for(const side of [-1,1]){
          const theta=a+side*width/(rad+.03);
          const point=normal.clone().addScaledVector(u,Math.cos(theta)*rad).addScaledVector(v,Math.sin(theta)*rad).normalize().multiplyScalar(35.3+Math.sin(f*Math.PI)*.22);
          vertices.push(point.x,point.y,point.z);const col=white.clone().multiplyScalar(.74+Math.sin(f*5+c)*.18+arm*.035);colors.push(col.r,col.g,col.b);
        }
        if(i<47){const s=base+i*2;indices.push(s,s+1,s+2,s+1,s+3,s+2);}
      }
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const m=k.mesh(parent,geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));m.name='Sculpted cyclone cloud bands';
}

function cityLights(k,parent,rng,count) {
  const points=[],centres=Array.from({length:9},()=>new THREE.Vector3(rng()*1.6-.8,rng()*1.4-.6,.5+rng()*.5).normalize());
  for(let i=0;i<count;i++){
    const p=centres[i%centres.length].clone().add(new THREE.Vector3((rng()-.5)*.22,(rng()-.5)*.18,(rng()-.5)*.1)).normalize().multiplyScalar(35.12);
    points.push(p.x,p.y,p.z);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const m=new THREE.Points(geo,new THREE.PointsMaterial({color:0xe5ba79,size:.115,sizeAttenuation:true,transparent:true,opacity:.85,depthWrite:false}));m.name='Existing inhabited lights';parent.add(m);
}

function fields(k,parent,rng) {
  const rows=[];const normal=new THREE.Vector3(-.25,.3,1).normalize(),u=new THREE.Vector3(1,0,.25).normalize(),v=new THREE.Vector3().crossVectors(normal,u);
  for(let x=0;x<13;x++)for(let y=0;y<8;y++){
    const n=normal.clone().addScaledVector(u,(x-6)*.022).addScaledVector(v,(y-4)*.024).normalize();
    rows.push({p:n.clone().multiplyScalar(35.4).toArray(),s:[.59,.035,.68],q:new THREE.Quaternion().setFromUnitVectors(UP,n),color:rng()>.5?0x839357:0x465f42});
  }
  const plots=k.batch(parent,k.geo.box,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),rows);plots.name='Illustrative agricultural plots';
}

function habitatModel(k,parent,position,radius=6) {
  const g=group(parent,'Independent orbital habitat',position);g.rotation.set(.8,.15,.28);
  k.torus(g,radius,.65,[0,0,0],k.mat.obsidian);k.torus(g,radius-.7,.08,[0,0,0],k.mat.gold);
  const modules=[],windows=[],gardens=[];
  for(let i=0;i<24;i++){
    const a=i/24*TAU,x=Math.cos(a)*radius,y=Math.sin(a)*radius;
    modules.push({p:[x,y,.05],s:[1.35,.95,1.4],r:[0,0,a]});
    windows.push({p:[x,y,.79],s:[.75,.31,.03],r:[0,0,a]});
    if(i%3===0)gardens.push({p:[Math.cos(a)*(radius-.35),Math.sin(a)*(radius-.35),.83],s:[.75,.45,.08],r:[0,0,a]});
  }
  k.batch(g,k.geo.box,k.mat.steel,modules);k.batch(g,k.geo.box,k.mat.warm,windows);k.batch(g,k.geo.box,k.mat.green,gardens);
  // Three sparse spokes are local to this one station; no bridge to another habitat.
  for(let i=0;i<3;i++){const a=i/3*TAU;k.beam(g,[0,0,0],[Math.cos(a)*(radius-.8),Math.sin(a)*(radius-.8),0],.22,k.mat.steel);}
  k.cylinder(g,.9,2,[0,0,0],k.mat.obsidian,[Math.PI/2,0,0]);k.torus(g,1,.13,[0,0,1.1],k.mat.white);
  g.userData.independentHabitat=true;return g;
}

function stationModel(k,parent,position=[20,0,-20]) {
  const g=group(parent,'Orbital station',position);
  k.cylinder(g,1.7,8,[0,0,0],k.mat.obsidian);k.cylinder(g,2.35,.6,[0,1.8,0],k.mat.steel);
  const ribs=[],windows=[];
  for(let i=0;i<4;i++){
    const a=i/4*TAU,x=Math.cos(a)*6.2,z=Math.sin(a)*6.2;
    k.beam(g,[0,0,0],[x,0,z],.4,k.mat.steel);k.box(g,[3.2,2.2,3.2],[x,0,z],k.mat.obsidian);
    windows.push({p:[x,.3,z+1.62],s:[1.65,.42,.05]});
    for(const side of [-1,1])ribs.push({p:[x,side*3,z],s:[3.4,3.2,.12],r:[0,a+.4,0]});
  }
  k.batch(g,k.geo.box,k.mat.dark,ribs);k.batch(g,k.geo.box,k.mat.white,windows);
  k.beam(g,[0,3.8,0],[0,7.5,0],.1,k.mat.steel);k.torus(g,.8,.07,[0,5,0],k.mat.gold,[Math.PI/2,0,0]);
  g.userData.dockingPoint=[0,-4.5,0];return g;
}

function shipyardModel(k,parent) {
  const g=group(parent,'Orbital shipyard',[14,0,-15]);g.rotation.y=-.22;
  const structure=[],lights=[],braces=[];
  for(let i=0;i<15;i++){
    const x=-22+i*3.2;structure.push({p:[x,-2,0],s:[.3,.4,13]});
    if(i%2===0){
      structure.push({p:[x,3.4,-5.6],s:[.42,11,.42]},{p:[x,8.7,-1],s:[.42,.42,9.5]});
      lights.push({p:[x,8.4,2.8],s:[.6,.2,.5]});
    }
    if(i<14){
      for(const z of [-5.5,5.5]){
        const a=new THREE.Vector3(x,-2,z),b=new THREE.Vector3(x+3.2,-4,z),d=b.clone().sub(a);
        braces.push({p:a.add(b).multiplyScalar(.5).toArray(),s:[.12,d.length(),.12],q:new THREE.Quaternion().setFromUnitVectors(UP,d.normalize())});
      }
    }
  }
  for(const z of [-5.5,5.5])structure.push({p:[0,-2,z],s:[47,.55,.5]},{p:[0,-4,z],s:[47,.45,.45]});
  k.batch(g,k.geo.box,k.mat.steel,structure);k.batch(g,k.geo.box,k.mat.obsidian,braces);k.batch(g,k.geo.box,k.mat.warm,lights);
  for(const x of [-14,0,14]){
    const hull=group(g,'Hull under construction',[x,.5,0]);
    for(let j=0;j<6;j++){
      const z=-4+j*1.5;k.torus(hull,2-j*.17,.16,[0,0,z],k.mat.pale,[0,0,.6],Math.PI*1.6);
      if(j%2===0)k.box(hull,[3.3-j*.2,.16,1.4],[0,-1.3,z],k.mat.obsidian);
    }
    k.beam(hull,[0,-1.8,-5],[0,-1,4],.3,k.mat.steel);
  }
  k.box(g,[9,2.5,3],[-17,-3.6,6.7],k.mat.obsidian);k.box(g,[7,.35,.04],[-17,-3.4,8.22],k.mat.warm);
  return g;
}

function absenceBackdrop(k,parent) {
  // A single irregular opaque absence interrupts stars behind it. It is not a fence or net.
  const shape=new THREE.Shape(),bottom=[];
  for(let i=0;i<15;i++){
    const x=-150+i*22,y=12+Math.sin(i*1.31)*7+Math.sin(i*2.7)*2+x*.19;
    if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);bottom.push([x,y-49-Math.sin(i*.8)*7]);
  }
  for(let i=bottom.length-1;i>=0;i--)shape.lineTo(...bottom[i]);shape.closePath();
  const m=k.mesh(parent,new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:0x000000,side:THREE.DoubleSide}),[0,30,-150]);
  m.name='Irregular missing sky';return m;
}

export function buildEnvironment(kind='ocean',seed=73) {
  const aliases={rings:'habitat',industrial:'shipyard',moon:'agriculture',empty:'quiet',damaged:'scarred',anchor:'station'};
  kind=aliases[kind]||kind;
  const k=kit(),g=group(null,`Local environment · ${kind}`),rng=random(seed),habitats=[],docks=[],lights=[];
  const planet=planetModel(k,g,kind,rng),ambient=group(g,'Bounded ambient activity');
  if(kind==='habitat'){
    habitats.push(habitatModel(k,g,[-22,5,-12],7.8),habitatModel(k,g,[23,9,-25],5.7),habitatModel(k,g,[6,19,-38],4.4));
    docks.push(...habitats);
    const ring=k.torus(planet,43,.5,[0,0,0],k.mat.bronze,[1.25,.2,.2]);ring.name='Illustrative planetary ring';
  }else if(kind==='shipyard'){docks.push(shipyardModel(k,g));}
  else if(['station','dead','scarred','gas-giant'].includes(kind)){
    const s=stationModel(k,g,kind==='scarred'?[23,5,-15]:[20,0,-20]);habitats.push(s);docks.push(s);
  }else if(kind==='syrin'){
    const vessel=buildVessel().group;vessel.scale.setScalar(.3);vessel.position.set(19,-1,-16);vessel.rotation.y=.6;g.add(vessel);
    vessel.name='Conventional access illustration · no Hookshot link';
  }else if(kind==='blood'){
    // Rigid disconnected segments with irregular thickness; no halo glow or graphic anatomy.
    const scarMat=new THREE.MeshStandardMaterial({color:0x4e171c,roughness:.54,metalness:.08});
    const ring=group(planet,'Vitrified rigid remains');ring.rotation.set(1.1,.2,.4);
    for(let i=0;i<4;i++){
      const seg=k.torus(ring,42+i*.18,.55+(i%2)*.35,[0,0,0],scarMat,[0,0,i*1.6],1.22);seg.scale.y=.91;
    }
  }else if(!['quiet','isolated','absence'].includes(kind)){
    const h=habitatModel(k,g,[25,3,-23],4.2);habitats.push(h);docks.push(h);
  }
  if(kind==='absence'){planet.visible=false;absenceBackdrop(k,g);}
  if(kind==='city'){
    const skyline=[],windows=[];
    for(let i=0;i<55;i++){
      const x=(rng()-.5)*58,z=-14-rng()*16,h=1+rng()*4;
      skyline.push({p:[x,-8+h/2,z],s:[.8+rng()*1.7,h,1.2+rng()*1.5]});
      windows.push({p:[x,-8+h*.7,z+1],s:[.35,.2,.04]});
    }
    k.batch(g,k.geo.box,k.mat.obsidian,skyline);k.batch(g,k.geo.box,k.mat.warm,windows);
  }
  // Fixed approach beacons describe the station; the caller owns all moving vessels.
  const lightsData=[];
  for(let i=0;i<18;i++){
    const a=i/18*TAU;lightsData.push({p:[18+Math.cos(a)*8,-3+Math.sin(a*2)*1.2,-18+Math.sin(a)*7],s:[.08,.08,.24]});
  }
  if(docks.length){const beacons=k.batch(ambient,k.geo.box,k.mat.warm,lightsData);beacons.name='Fixed dock approach beacons';beacons.userData.role='infrastructure beacon';}
  g.userData.environment=kind;g.userData.coordinateStatus='experimental local stage';
  return {group:g,planet,habitats,docks,lights,ambient};
}

export function buildLoom() {
  const k=kit(),g=group(null,'Cosmic loom · ordinary textile machine'),heddles=[];
  k.box(g,[55,2,39],[0,-2,0],k.mat.dark);
  for(const x of [-20,20]){
    k.box(g,[3.3,31,5],[x,13,-4],k.mat.obsidian);k.box(g,[3.6,1.2,5.5],[x,28,-4],k.mat.steel);
    k.box(g,[.13,24,.13],[x+(x<0?1.69:-1.69),13,-1.42],k.mat.gold);
    k.box(g,[5,1.2,21],[x,-.3,1],k.mat.steel);k.beam(g,[x,0,9],[x,20,-4],1.1,k.mat.obsidian);
  }
  k.box(g,[42,2,4],[0,27,-4],k.mat.obsidian);k.box(g,[37,.12,.12],[0,27,-1.92],k.mat.cyan);
  k.cylinder(g,2,37,[0,26,-11],k.mat.steel,[0,0,Math.PI/2]);
  const warp=[];
  for(let i=0;i<104;i++){
    const x=-17.4+i/103*34.8;warp.push(x,25.7,-9.3,x,12.5,4.8);
  }
  const warpGeo=new THREE.BufferGeometry();warpGeo.setAttribute('position',new THREE.Float32BufferAttribute(warp,3));
  const warpLines=new THREE.LineSegments(warpGeo,new THREE.LineBasicMaterial({color:0x687b83,transparent:true,opacity:.5}));warpLines.name='Unwoven warp supply';g.add(warpLines);
  for(let i=0;i<8;i++){
    const h=group(g,`Heddle frame ${i+1}`,[0,15+i*.38,-4+i*.88]);const rods=[];
    for(const y of [-2.4,2.4])k.box(h,[36,.18,.22],[0,y,0],k.mat.steel);
    for(let j=0;j<34;j++)rods.push({p:[-17+j,0,0],s:[.035,4.8,.035]});
    k.batch(h,k.geo.box,k.mat.pale,rods);h.userData.restY=h.position.y;heddles.push(h);
  }
  k.box(g,[38,1,1.5],[0,11,6],k.mat.obsidian);k.box(g,[36,.1,.15],[0,11.56,5.5],k.mat.gold);
  const shuttle=group(g,'Working shuttle',[-16,12.2,5.8]);
  const shuttleShape=new THREE.Shape();shuttleShape.moveTo(-2.3,0);shuttleShape.lineTo(-1.4,.6);shuttleShape.lineTo(1.3,.6);shuttleShape.lineTo(2.3,0);shuttleShape.lineTo(1.3,-.6);shuttleShape.lineTo(-1.4,-.6);shuttleShape.closePath();
  k.mesh(shuttle,new THREE.ExtrudeGeometry(shuttleShape,{depth:.6,bevelEnabled:false}),k.mat.gold,[0,0,-.3],[1,1,1],[Math.PI/2,0,0]);
  k.cylinder(shuttle,.33,2.4,[0,.3,0],k.mat.cyan,[0,0,Math.PI/2]);
  const roller=group(g,'Cloth take-up roller',[0,1.6,7.5]);
  k.cylinder(roller,1.8,37,[0,0,0],k.mat.steel,[0,0,Math.PI/2]);
  for(const x of [-19,19]){k.cylinder(roller,2.3,.4,[x,0,0],k.mat.obsidian,[0,0,Math.PI/2]);k.torus(roller,1.9,.1,[x,0,0],k.mat.gold,[0,Math.PI/2,0]);}
  const clothSocket=group(g,'Manufactured textile socket',[0,12,7.7]);
  clothSocket.userData.productionEdgeY=0;clothSocket.userData.availableWidth=34;
  return {group:g,shuttle,heddles,roller,clothSocket};
}

export function buildExhibition() {
  const k=kit(),g=group(null,'Exhibition of the All'),sockets=[],carriers=[];
  k.box(g,[112,2,88],[0,-2,0],k.mat.dark);k.box(g,[112,50,2],[0,23,-41],k.mat.obsidian);
  const columns=[],roof=[],floor=[];
  for(let i=0;i<7;i++){
    const z=-35+i*12;
    for(const x of [-53,53])columns.push({p:[x,22,z],s:[1.8,47,2.4]});
    roof.push({p:[0,45,z],s:[108,1.5,1.3]});
    floor.push({p:[0,-.94,z],s:[103,.03,.055]});
  }
  k.batch(g,k.geo.box,k.mat.steel,columns);k.batch(g,k.geo.box,k.mat.obsidian,roof);k.batch(g,k.geo.box,k.mat.bronze,floor);
  k.box(g,[100,.6,.8],[0,42,-15],k.mat.steel);k.box(g,[100,.06,.09],[0,41.62,-14.5],k.mat.gold);
  for(let i=0;i<3;i++){
    const x=(i-1)*32,z=i===1?-22:-13;
    const mount=group(g,`Artwork carrier ${i+1}`,[x,0,z]);mount.rotation.y=(1-i)*.1;const carriage=group(mount,`Moving carriage ${i+1}`);carriers.push(carriage);
    k.box(carriage,[25,.7,.8],[0,37,0],k.mat.gold);
    for(const xx of [-10.8,10.8])k.beam(carriage,[xx,37,0],[xx,42,-15-z],.07,k.mat.steel);
    k.box(carriage,[27,.4,3.2],[0,38,-1.5],k.mat.obsidian);k.box(carriage,[22,.06,.15],[0,37.75,-.1],k.mat.white);
    k.box(mount,[15,.6,4],[0,.1,8],k.mat.obsidian);k.box(mount,[13,.04,.08],[0,.43,9.9],k.mat.gold);
    const socket=group(carriage,`Editable textile ${i+1}`,[0,20,.2]);socket.userData.availableSize=[24,33];sockets.push(socket);
  }
  // Low benches establish a human viewing distance while leaving the textiles unobstructed.
  for(const x of [-22,22]){
    k.box(g,[15,.7,3.8],[x,2.4,23],k.mat.steel);k.box(g,[14,.3,3.7],[x,2.9,23],k.mat.obsidian);
    for(const dx of [-5,5])k.box(g,[.6,2.3,2],[x+dx,.9,23],k.mat.obsidian);
  }
  return {group:g,sockets,carriers};
}
