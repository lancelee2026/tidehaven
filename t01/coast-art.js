import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground, dockHeight, PATH } from './geo.js'

const V = (x,y,z) => new T.Vector3(x,y,z)
const up = V(0,1,0)
const tau = Math.PI*2
const clamp = T.MathUtils.clamp
const S = T.MathUtils.smoothstep
const pathPoints = PATH.map(([x,z])=>[x,z])
const toDock = [[10,55.5],[8,54],[1,50]]
function distanceToLine(x,z,points) {
  let min=Infinity
  for (let i=1;i<points.length;i++) {
    const [a,b]=points[i-1], [c,d]=points[i], dx=c-a,dz=d-b
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
    min=Math.min(min,Math.hypot(a+t*dx-x,b+t*dz-z))
  }
  return min
}
function pathDistance(x,z) {
  return Math.min(distanceToLine(x,z,pathPoints),distanceToLine(x,z,toDock))
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z)
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m
}
function box(parent,material,x,y,z,w,h,d) {
  const geometry=new T.BoxGeometry(w,h,d)
  const {position,normal,uv}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const X=position.getX(i),Y=position.getY(i),Z=position.getZ(i)
    if(Math.abs(normal.getY(i))>.5)uv.setXY(i,X,Z)
    else if(Math.abs(normal.getZ(i))>.5)uv.setXY(i,X,Y)
    else uv.setXY(i,Z,Y)
  }
  return mesh(parent,geometry,material,x,y,z)
}
function cyl(parent,mat,x,y,z,rt,rb,h,n=32) {
  return mesh(parent,new T.CylinderGeometry(rt,rb,h,n),mat,x,y,z)
}
function rod(parent,mat,a,b,r,n=8) {
  const d=b.clone().sub(a),c=a.clone().lerp(b,.5)
  const m=cyl(parent,mat,c.x,c.y,c.z,r,r,d.length(),n)
  m.quaternion.setFromUnitVectors(up,d.normalize());return m
}
function ring(parent,mat,x,y,z,major,minor) {
  const m=mesh(parent,new T.TorusGeometry(major,minor,8,64),mat,x,y,z)
  m.rotation.x=Math.PI/2;return m
}
function lathe(parent,mat,x,y,z,profile) {
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),56)
  const uv=g.attributes.uv, pos=g.attributes.position
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2*Math.PI*profile[0][0],pos.getY(i))
  return mesh(parent,g,mat,x,y,z)
}
function polygon(parent,mat,vertices,indices) {
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(vertices.flatMap(([x,y,z])=>[x+.18*z,y+.7*z]),2))
  g.setIndex(indices);g.computeVertexNormals();return mesh(parent,g,mat)
}
function shape(parent,mat,points,depth,x=0,y=0,z=0) {
  const s=new T.Shape();points.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath()
  return mesh(parent,new T.ExtrudeGeometry(s,{depth,bevelEnabled:false}),mat,x,y,z)
}
function mulberry(seed){
  return ()=>{seed+=0x6D2B79F5;let a=Math.imul(seed^seed>>>15,1|seed);a^=a+Math.imul(a^a>>>7,61|a);return ((a^a>>>14)>>>0)/4294967296}
}
// Keep the geometry for each architectural finish in a single draw, without changing pivot frames.
function consolidate(group) {
  const buckets=new Map(),old=[],inv=new T.Matrix4()
  group.updateWorldMatrix(true,true);inv.copy(group.matrixWorld).invert()
  group.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    const key=m.uuid+'-'+o.castShadow+'-'+o.receiveShadow+'-'+Object.keys(o.geometry.attributes).sort().join()
    if(!buckets.has(key))buckets.set(key,{mat:m,geo:[],cast:o.castShadow,receive:o.receiveShadow})
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    buckets.get(key).geo.push(g);old.push(o)
  })
  for(const o of old){o.removeFromParent();o.geometry.dispose()}
  for(const b of buckets.values()){
    const g=mergeGeometries(b.geo)
    if(!g)throw Error('Cannot batch coast geometry')
    const o=new T.Mesh(g,b.mat);o.castShadow=b.cast;o.receiveShadow=b.receive;group.add(o)
    for(const part of b.geo)part.dispose()
  }
}
function palette(renderer) {
  const load=new T.TextureLoader(),aniso=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()??4)
  const texture=(url,repeat=1,linear=false)=>{
    const t=load.load(url);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=aniso
    if(!linear)t.colorSpace=T.SRGBColorSpace
    return t
  }
  const base='../t01-art/',home='../home/art/'
  const standard=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.82,...p})
  const wood=texture(home+'floor-c.webp',.75),timberN=texture(home+'floor-n.webp',.75,true)
  const plaster=texture(home+'plaster-c.webp',.55),plasterN=texture(home+'plaster-n.webp',.55,true)
  const rock=texture(base+'coast_land_rocks_01.jpg',.46),rockN=texture(base+'coast_land_rocks_01-n.jpg',.46,true)
  const tile=texture(base+'roof_slates_03.jpg',.58),tileN=texture(base+'roof_slates_03-n.jpg',.58,true)
  const pm=(color)=>standard(color,{map:plaster,normalMap:plasterN,normalScale:new T.Vector2(.25,.25)})
  const wm=(color)=>standard(color,{map:wood,normalMap:timberN,normalScale:new T.Vector2(.25,.25)})
  const metal=(color,r=.48,metalness=.55)=>standard(color,{roughness:r,metalness})
  return {
    limestone:pm(0xfff9eb), redLime:pm(0xb85643), darkLime:pm(0xa19c8b),
    house:pm(0xf2ead8), trim:wm(0x31524d), faded:wm(0x9aa69b),
    stone:standard(0xd7d9d6,{map:texture(home+'fieldstone.webp',.52)}),
    granite:standard(0xd9d8d0,{map:rock,normalMap:rockN,normalScale:new T.Vector2(.8,.8),vertexColors:true}),
    slate:standard(0x88989c,{map:tile,normalMap:tileN,normalScale:new T.Vector2(.72,.72)}),
    decking:[0xd0c9b6,0xc3c4b6,0xcfc4af,0xbfc3b8].map(wm),piles:wm(0x8d8471),
    oak:wm(0xb59164),hull:standard(0x314d52),boot:standard(0x873a2e),
    linen:standard(0xe5d9bf),sage:wm(0x718d86), coal:standard(0x282d2b),
    iron:metal(0x383d3c),copper:metal(0x96765b,.55,.35),bronze:metal(0xb3955d,.45,.45),
    rope:standard(0xa99a7b),red:standard(0xb94d35),bulb:standard(0xffedbc,{emissive:0xffd38a,emissiveIntensity:1.0}),
    window:standard(0x456673,{metalness:.24,roughness:.17}),
    glass:new T.MeshStandardMaterial({color:0xb9dddc,transparent:true,opacity:.14,roughness:.19,metalness:.16,depthWrite:false,side:T.DoubleSide}),
    rock,rockN,turf:texture(base+'aerial_grass_rock.jpg'),track:texture(base+'rocky_trail.jpg'),
    turfN:texture(base+'aerial_grass_rock-n.jpg',.58,true),
  }
}
function landscape(parent,m) {
  const mat=new T.MeshStandardMaterial({roughness:.96,normalMap:m.turfN,normalScale:new T.Vector2(.58,.58)})
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{coastGrass:{value:m.turf},coastRock:{value:m.rock},coastTrack:{value:m.track}})
    s.vertexShader='attribute vec3 coastMix; varying vec3 cMix; varying vec3 cLocal; varying vec3 cNorm;\n'+s.vertexShader
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cMix=coastMix; cLocal=position; cNorm=normal;')
    s.fragmentShader='uniform sampler2D coastGrass; uniform sampler2D coastRock; uniform sampler2D coastTrack; varying vec3 cMix; varying vec3 cLocal; varying vec3 cNorm;\n'+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 n=pow(abs(normalize(cNorm)),vec3(3.)); n/=max(.0001,n.x+n.y+n.z);
    vec3 stone=texture2D(coastRock,cLocal.zy*.31).rgb*n.x+texture2D(coastRock,cLocal.xz*.31).rgb*n.y+texture2D(coastRock,cLocal.xy*.31).rgb*n.z;
    vec2 uvland=cLocal.xz*.36;
    vec3 turf=texture2D(coastGrass,uvland).rgb;
    vec3 big=texture2D(coastGrass,uvland*.209+vec2(.24,.19)).rgb;
    turf=mix(turf,turf*clamp(big*3.+.48,.68,1.38),.48);
    vec3 track=texture2D(coastTrack,cLocal.xz*.73).rgb;
    diffuseColor.rgb=mix(mix(turf*vec3(.83,.87,.68),stone,cMix.x),track,cMix.y)*cMix.z;
    `)
  }
  const step=.52,rows=Math.ceil(70/step),cols=Math.ceil(68/step)
  const pts=[],uv=[],mix=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=-34+68*i/cols,z=40+70*j/rows,y=ground(x,z)
    const dx=(ground(x+.12,z)-ground(x-.12,z))/.24,dz=(ground(x,z+.12)-ground(x,z-.12))/.24
    const slope=Math.hypot(dx,dz)
    const scrub=.20*Math.sin(x*1.13+z*.74)+.18*Math.sin(z*.48-x*.38)
    const stone=Math.max(1-S(y,9.75,11.7),S(slope+scrub,.43,1.04))
    const track=1-S(pathDistance(x,z)+.12*Math.sin(z*5+x*2),.66,1.27)
    pts.push(x,y,z);uv.push(x,z);mix.push(stone,track,.64+.36*S(y,8.9,10.0))
    if(i<cols&&j<rows&&Math.max(y,ground(x+.6,z),ground(x,z+.6),ground(x+.6,z+.6))>6.9){
      const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1; idx.push(a,c,b,b,c,d)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('coastMix',new T.Float32BufferAttribute(mix,3));geo.setIndex(idx);geo.computeVertexNormals()
  const o=mesh(parent,geo,mat);o.name='Sea grass, granite and worn paths';o.castShadow=false
}
function lighthouse(parent,m){
 const g=group(parent,13,ground(13,48),48)
 lathe(g,m.stone,0,0,0,[[2.1,0],[2.05,.42],[1.87,.55],[1.8,1]])
 lathe(g,m.limestone,0,0,0,[[1.8,.55],[1.67,2.8],[1.38,6.3],[1.15,9.3],[1.26,9.42]])
 lathe(g,m.redLime,0,0,0,[[1.49,5.02],[1.37,6.45]])
 lathe(g,m.limestone,0,0,0,[[1.17,9.18],[1.42,9.48],[1.6,9.58],[1.59,9.77]])
 for(const y of [9.86,10.28,10.58])ring(g,m.iron,0,y,0,1.48,.026)
 for(let i=0;i<20;i++){const a=tau*i/20;cyl(g,m.iron,1.48*Math.sin(a),10.17,1.48*Math.cos(a),.026,.033,.85)}
 cyl(g,m.iron,0,9.89,0,1.09,1.15,.24,12);cyl(g,m.glass,0,10.73,0,1.0,1.0,1.56,12)
 for(let i=0;i<12;i++){const a=tau*i/12;cyl(g,m.copper,Math.sin(a),10.7,Math.cos(a),.035,.035,1.57)}
 for(let j=0;j<7;j++)ring(g,m.bulb,0,10.43+j*.091,0,.31+.035*Math.sin(j*.5),.047)
 cyl(g,m.copper,0,11.5,0,1.2,1.22,.14,12);cyl(g,m.coal,0,11.85,0,.16,1.28,.64,12)
 cyl(g,m.bronze,0,12.42,0,.014,.08,.64)
 box(g,m.limestone,0,1.18,1.72,1.27,2.48,.23)
 box(g,m.trim,0,1.12,1.85,.97,2.24,.13)
 for(const x of [-.32,-.11,.11,.32])box(g,m.faded,x,1.12,1.924,.018,2.11,.012)
 box(g,m.bronze,.32,1.02,1.95,.10,.035,.08)
 for(let j=0;j<3;j++)box(g,m.stone,0,.085*(j+1),2.28-j*.21,1.47,.17*(j+1),.46)

 for(let i=0;i<3;i++){const y=3+i*2.15,r=1.67-i*.18
 box(g,m.limestone,.19,y,r,.58,.93,.11);box(g,m.window,.19,y,r+.068,.40,.73,.04);box(g,m.trim,.19,y,r+.095,.04,.73,.04)}
 consolidate(g)
}
function house(parent,m){
 const g=group(parent,0,15,72)
 box(g,m.stone,0,-.33,0,8.88,.7,7.52)
 for(const [x,w] of [[-3.30,2.17],[3.7,1.42]])box(g,m.house,x,1.62,-3.65,w,3.24,.18)
 box(g,m.trim,.37,.31,-3.66,5.28,.62,.18)
 const bayGlass=new T.MeshStandardMaterial({color:0x59605b,emissive:0xf6b872,emissiveIntensity:.08,metalness:.17,roughness:.29})
 for(let i=0;i<3;i++){
   const px=-1.39+i*1.75
   box(g,bayGlass,px,1.84,-3.66,1.72,2.39,.06)
   box(g,m.trim,px,1.60,-3.72,1.72,.055,.085)
   box(g,m.trim,px,1.84,-3.72,.045,2.38,.085)
 }
 box(g,m.trim,.36,.68,-3.78,5.45,.13,.34)
 box(g,m.house,.36,3.04,-3.65,5.30,.39,.18)
 for(const x of [-2.26,-.52,1.23,3])box(g,m.trim,x,1.83,-3.68,.08,2.63,.18)
 box(g,m.house,-4.36,1.64,0,.20,3.28,7.45);box(g,m.house,0,1.64,3.66,8.8,3.28,.20)
 for(const [z,d] of [[-1.25,4.96],[3.10,1.15]])box(g,m.house,4.38,1.65,z,.22,3.3,d)
 box(g,m.house,4.38,2.86,1.8,.22,.89,1.7)
 for(const side of [-1,1]){
 const roof=box(g,m.slate,0,4.13,side*1.96,9.38,.18,4.42);roof.rotation.x=side*.41
 const end=shape(g,m.house,[[-3.72,0],[3.72,0],[0,1.63]],.20,side*4.33,3.24,0);end.rotation.y=Math.PI/2
 }
 box(g,m.stone,-2.45,4.29,-1.8,.75,2.75,.74);box(g,m.coal,-2.45,5.66,-1.8,.89,.13,.87)
 for(const z of [-2.5,-.1]){box(g,m.faded,4.51,1.85,z,.09,1.12,1.14);box(g,m.window,4.57,1.85,z,.04,.95,.96)}
 consolidate(g);g.userData.glazing=bayGlass;return g
}
function quay(parent,m){
 const g=group(parent);const n=38
 for(let i=0;i<=n;i++){
 const u=i/n,x=8-7*u,z=54-4*u,y=dockHeight(x,z)
 const board=box(g,m.decking[i%4],x,y-.10,z,2.1,.18,.209);board.rotation.y=Math.atan2(7,4)
 if(i%7===0)for(const s of [-1,1]){
 const px=x+.49*s*.93,pz=z-.87*s*.93
 cyl(g,m.piles,px,y-1.6,pz,.117,.18,3.85,12)
 for(const dy of [.12,.18])ring(g,m.rope,px,y+dy,pz,.12,.02)
 }
 }
 consolidate(g)
}
function dinghy(parent,m){
 const g=group(parent),span=2.37, verts=[],faces=[]
 function rib(u,h){return (.16+.79*Math.pow(Math.max(0,1-u*u),.68))*(.49+.51*h)}
 for(let i=0;i<=24;i++){
 const u=i/12-1
 for(const [y,s] of [[.49,-1],[.02,-1],[-.24,-1],[-.24,1],[.02,1],[.49,1]])
   verts.push([s*rib(u,(y+.24)/.73),y+.19*u*u,u*span])
 if(i)for(let j=0;j<5;j++){const a=(i-1)*6+j;faces.push(a,a+6,a+7,a,a+7,a+1)}
 }
 for(const end of [0,144])for(let j=1;j<5;j++)faces.push(end,end+j,end+j+1)
 m.hull.side=T.DoubleSide;polygon(g,m.hull,verts,faces)
 for(const s of [-1,1])for(let i=1;i<=24;i++){const u=i/12-1,v=u-1/12;rod(g,m.oak,V(s*rib(u,1),.5+.19*u*u,u*span),V(s*rib(v,1),.5+.19*v*v,v*span),.051)}
 for(const z of [-1.35,-.33,1.14])box(g,m.decking[2],0,.3,z,rib(z/span,1)*1.53,.11,.37)
 box(g,m.sage,0,.01,.25,.96,.12,2.8)
 for(const s of [-1,1]){rod(g,m.oak,V(s*.48,.48,-1.56),V(s*.71,.57,1.32),.035);box(g,m.faded,s*.47,.48,-1.53,.16,.04,.43)}
 consolidate(g);return g
}
// Low sea thrift and bent fescue occupy sheltered pockets above the spray line.
function meadow(parent){
 const rng=mulberry(4108),positions=[],colors=[]
 const tri=(a,b,c,base,tip)=>{positions.push(...a,...b,...c);colors.push(...base,...base,...tip)}
 for(let n=0;n<9500;n++){
   const x=rng()*40-18,z=43+rng()*40,y=ground(x,z),edge=pathDistance(x,z)
   if(y<10.15||edge<.99||Math.hypot(x-13,z-48)<2.65||(Math.abs(x)<5&&Math.abs(z-72)<4.25))continue
   const clump=Math.sin(.81*x+.29*z)+Math.sin(z*.54-x*.42)
   if(clump<-.35&&rng()<.83)continue
   for(let i=0;i<6;i++){
     const bx=x+(rng()-.5)*.22,bz=z+(rng()-.5)*.22,by=ground(bx,bz)-.025
     const a=rng()*tau,w=.008+.018*rng(),h=.09+.24*rng(),lean=h*(.32+rng()*.37)
     tri([bx-w*Math.cos(a),by,bz-w*Math.sin(a)],[bx+w*Math.cos(a),by,bz+w*Math.sin(a)],
       [bx+lean*.7+Math.sin(a)*.052,by+h,bz+lean*.23],[.048,.065,.019],[.30,.28,.082])
     if(i===0&&clump>.63&&rng()<.26){
       const rad=.027+rng()*.012,top=by+h+.05
       for(let k=0;k<5;k++){
         const u=k*tau/5,v=(k+1)*tau/5
         tri([bx+Math.cos(u)*rad,top,bz+Math.sin(u)*rad],[bx+Math.cos(v)*rad,top,bz+Math.sin(v)*rad],[bx,top+rad*.85,bz],[.49,.19,.22],[.81,.49,.48])
       }
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const grass=mesh(parent,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));grass.castShadow=false
}
function beacon(parent){
 const pivot=group(parent,13,22.81,48),length=33
 const geo=new T.ConeGeometry(3.3,length,32,1,true)
 geo.translate(0,-length/2,0);geo.rotateZ(Math.PI/2)
 const mat=new T.MeshBasicMaterial({color:0xffdea3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide})
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying float along;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n along=position.x/33.;')
   s.fragmentShader='varying float along;\n'+s.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n diffuseColor.a*=pow(clamp(1.-along,0.,1.),2.0);')
 }
 const beam=mesh(pivot,geo,mat);beam.castShadow=beam.receiveShadow=false
 const stamp=document.createElement('canvas');stamp.width=stamp.height=96
 const ctx=stamp.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,48)
 for(const [r,color] of [[0,'rgba(255,250,215,1)'],[.08,'rgba(255,238,185,.90)'],[.24,'rgba(255,219,143,.35)'],[.54,'rgba(255,200,109,.09)'],[1,'rgba(255,193,102,0)']])fade.addColorStop(r,color)
 ctx.fillStyle=fade;ctx.fillRect(0,0,96,96)
 const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 glow.scale.set(3.4,3.4,1);pivot.add(glow);beam.userData.glow=glow
 return beam
}
export function buildCoast(scene,renderer){
 const root=group(scene),m=palette(renderer);landscape(root,m);lighthouse(root,m);quay(root,m)
 const beam=beacon(root);meadow(root);
 const shell=house(root,m),boat=dinghy(root,m),rng=mulberry(1776),rocks=group(root)
 for(let i=0;i<320;i++){const x=-24+48*rng(),z=43+48*rng(),y=ground(x,z)
 if(y<8||y>11.7||pathDistance(x,z)<1.9||dockHeight(x,z)!==null)continue
 const rock=mesh(rocks,new T.DodecahedronGeometry(1,0),m.stone,x,y-.25,z)
 rock.scale.set(.4+rng()*1.25,.25+rng()*.62,.45+rng()*.91);rock.rotation.set(rng(),rng()*6,rng()*.4)}
 consolidate(rocks)
 return {update(t,night,b,inside){beam.userData.glow.material.opacity=night*(.64+.36*Math.sin(t*.41)**8);beam.visible=night>.015;beam.rotation.y=t*.41;beam.material.opacity=.12*night;shell.userData.glazing.emissiveIntensity=.08+night*.87;shell.visible=!inside;boat.position.set(b.x,b.y,b.z);boat.rotation.set(.033*Math.sin(t*1.2),-b.yaw,.036*Math.sin(t*.91));m.bulb.emissiveIntensity=1+night*2}}
}
