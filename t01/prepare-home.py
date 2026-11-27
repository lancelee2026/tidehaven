"""Adapt an extracted Northlight 1.0.0 source tree to the shared coast."""
from pathlib import Path
import argparse
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('home', type=Path)
home = parser.parse_args().home.resolve()
src = home / 'src'
original_main = (src/'main.js').read_text()
if 'openCoastDoor(renderer)' in original_main:
    raise SystemExit(0)

def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Northlight source mismatch: {old[:90]}')
    return text.replace(old, new)

# Keep the existing pane reflection and rain beads. The coast below the window is the
# live reef renderer. The small RNG advance preserves seeded furnishing placement.
coast = (src/'coast.js').read_text()
a = coast.index('const env=')
b = coast.index(' // One planar reflection')
coast = coast[:a] + """const env={night:{value:0},time:{value:0}}
let glass
export function coast(){
 for(let i=0;i<2700*4;i++) random()
""" + coast[b:]
coast = coast[:coast.index(' const rainGeo')] + """}
export function weatherFrame(t,night){
 env.time.value=t;env.night.value=night
 glass.material.uniforms.time.value=t;glass.material.uniforms.night.value=night
}
"""
coast = coast.replace('scene,texture,model,random','scene,random')

film = (src/'film.js').read_text()
film = replace(film, 'vec3 c=texture2D(frame,uv0).rgb;', 'vec4 pixel=texture2D(frame,uv0);vec3 c=pixel.rgb/max(pixel.a,.001);')
film = replace(film,'gl_FragColor=vec4(c,1.);','gl_FragColor=vec4(c,pixel.a);')
film = replace(film, 'gl_FragColor.rgb+=grain*.0036;', 'gl_FragColor.rgb=(gl_FragColor.rgb+grain*.0036)*pixel.a;')

main = replace(original_main, "import {coast,weatherFrame}", "import {openCoastDoor,inDoorway} from './cabin-door.js'\nimport {coast,weatherFrame}")
main = replace(main, 'const allLights=[]', """const world=window.parent.tideWorld
let active=true, raf=0
function pose(){
 return {pos:camera.position.toArray(),yaw:-camera.rotation.y,pitch:camera.rotation.x,fov:camera.fov,night}
}
function enter(p){
 keys.clear();drag=null;stick=null;stickX=stickY=0
 if (p){
   camera.position.set(...p.pos);camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
   if(Number.isFinite(p.fov)){camera.fov=p.fov;camera.updateProjectionMatrix()}
   if(Number.isFinite(p.night))setWeather(p.night,true)
 }
 active=true;previous=0
 if(ready&&!raf)raf=requestAnimationFrame(run)
 canvas.focus({preventScroll:true})
}
function pause(){
 active=false;keys.clear();drag=null;stick=null;stickX=stickY=0
 if(raf) cancelAnimationFrame(raf)
 raf=0
}
function chooseWeather(value){
 setWeather(value)
 world?.weather(goal)
}
const allLights=[]""")
main = replace(main, "setWeather(0);$('storm').onclick=()=>setWeather(1)","chooseWeather(0);$('storm').onclick=()=>chooseWeather(1)")
main = replace(main, "if(k==='KeyV')setWeather(1-goal)", "if(k==='KeyV')chooseWeather(1-goal)")
main = replace(main, "if(k==='Home'){e.preventDefault();setShot('hearth')}", "")
main = replace(main, "const nx=T.MathUtils.clamp(x+(dx*Math.cos(yaw)+dz*Math.sin(yaw))*speed,-4.04,4.03),nz=", "const nx=T.MathUtils.clamp(x+(dx*Math.cos(yaw)+dz*Math.sin(yaw))*speed,-4.04,inDoorway(z)?4.55:4.03),nz=")
main = replace(main, 'const allow=(x,z)=>!', 'const allow=(x,z)=>(x<=4.03||inDoorway(z))&&!')
main = replace(main, 'if(allow(camera.position.x,nz))camera.position.z=nz', """if(allow(camera.position.x,nz))camera.position.z=nz
 if(camera.position.x>=4.48 && world){const p=pose();pause();world.exitHome(p)}""")
main = replace(main, 'previous=ms;t+=dt', 'previous=ms;t=world?.time()??(t+dt)')
main = replace(main, 'function run(ms){', 'function run(ms){\n raf=0;if(!active)return')
main = replace(main, 'draw(scene,camera,night);frameId++;requestAnimationFrame(run)', 'if(!active)return\n world?.homePose(pose());draw(scene,camera,night);frameId++;raf=requestAnimationFrame(run)')
main = replace(main, "alpha:false,preserveDrawingBuffer:false", "alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:false")
main = replace(main, 'renderer.setPixelRatio(', 'renderer.setClearColor(0,0);renderer.setPixelRatio(')
main = replace(main, "setShot(params.get('shot')||'hearth');setWeather(night,true);", """if(params.has('shot'))setShot(params.get('shot'))
 else{camera.position.set(-1.50,1.62,2.15);camera.lookAt(.28,1.65,-3.42);camera.fov=55;resize()}
 setWeather(params.get('weather')==='night'?1:0,true);""")
main = replace(main, 'await renderer.compileAsync(scene,camera)', 'openCoastDoor(renderer);await renderer.compileAsync(scene,camera)')
main = replace(main, 'window.cabin={get ready()', 'window.cabin={enter,pause,get ready()')
main = replace(main, "requestAnimationFrame(ms=>{run(ms);ready=true;document.body.classList.add('loaded')})",
               """const restored=world?.homeStart()
 if(restored)enter(restored)
 raf=requestAnimationFrame(ms=>{ready=true;run(ms);document.body.classList.add('loaded');world?.homeReady()})""")
page = (home/'index.html').read_text()
page = replace(page, 'background:#201f1b;color:', 'background:transparent;color:')
page = replace(page, '<button id="home"', '<button hidden id="home"')
shutil.copyfile(Path(__file__).with_name('cabin-door.js'),src/'cabin-door.js')
for filename, text in [('coast.js',coast),('main.js',main),('film.js',film)]:
    (src/filename).write_text(text)
(home/'index.html').write_text(page)
