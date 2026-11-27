import {BERTH,QUAY,DOOR,TOWER,walkHeight,ground,dockHeight,homeToWorld} from './geo.js'

export function createWorldDriver({view,canvas,log,sound,renderer,surfaceHeight}) {
  const world=parent.tideWorld, saved=world.state, boat=saved.boat
  let mode=saved.mode, previousInside=world.inside(), speed=0, wheel=boat.yaw
  let waveTime=0, lastSave=0, hint='', task=null, messageUntil=0
  const down=new Set(), eye=1.62
  Object.assign(view,{pos:[...saved.pos],yaw:saved.yaw,pitch:saved.pitch})
  const hud=document.createElement('div')
  hud.id='coast-controls'
  const guide=document.createElement('span'), act=document.createElement('button'), stow=document.createElement('button'), result=document.createElement('span')
  hud.append(guide,act,stow,result);document.body.append(hud)
  const distance=(p,x,z)=>Math.hypot(p[0]-x,p[2]-z)
  const onBoat=()=> mode==='BOAT'
  const swimming=()=>mode==='DIVE'||mode==='SWIM_SURFACE'
  const besideBoat=()=>distance(view.pos,boat.x,boat.z)<3 && view.pos[1]>surfaceHeight(boat.x,boat.z,waveTime)-.85
  function feedback(text){result.textContent=text;messageUntil=performance.now()+3200}
  function stash(){
    const count=log.transferToBoat(onBoat()||besideBoat(),32)
    feedback(count?'已放入船舱 '+count+' 件':log.cargoSize>=32?'船舱已满':'随身袋是空的')
    refresh();world.save()
  }
  const input=event=>{
    if(document.hidden||world.inside())return
    down.add(event.code)
    if(event.repeat)return
    if(event.code==='KeyF'&&task){event.preventDefault();task()}
    if(event.code==='KeyR'&&!stow.hidden)stash()
    if(event.code==='KeyV')world.weather(world.state.night?0:1)
  }
  addEventListener('keydown',input);addEventListener('keyup',e=>down.delete(e.code));addEventListener('blur',()=>down.clear())
  act.onclick=()=>{task?.();canvas.focus()};stow.onclick=()=>{stash();canvas.focus()}
  function setMode(next){
    mode=next;saved.mode=next;speed=0;down.clear();persist(true)
  }
  function embark(){
    if(!besideBoat())return
    sound.unlock()
    wheel=boat.yaw
    view.pos=[boat.x,boat.y+1.35,boat.z];view.yaw=boat.yaw;view.pitch=-.06
    setMode('BOAT'); refresh()
  }
  function leaveBoat(){
    const atDock=Math.hypot(boat.x-BERTH.x,boat.z-BERTH.z)<2.6
    if(atDock){
      Object.assign(boat,BERTH)
      view.pos=[QUAY.x,walkHeight(QUAY.x,QUAY.z)+eye,QUAY.z];view.yaw=2.15;view.pitch=-.08
      setMode('WALK')
    }else{
      // Choose the water-side gunwale, staying at the physical hull.
      const x=boat.x+1.12*Math.cos(boat.yaw),z=boat.z+1.12*Math.sin(boat.yaw)
      view.pos=[x,surfaceHeight(x,z,waveTime)-.15,z];view.pitch=-.28;setMode('SWIM_SURFACE')
    }
    refresh()
  }
  function persist(force=false){
    if(world.inside())return
    Object.assign(saved,{pos:[...view.pos],yaw:view.yaw,pitch:view.pitch,mode})
    if(force||performance.now()-lastSave>800){lastSave=performance.now();world.save()}
  }
  function refresh(){
    const inside=world.inside()
    document.body.dataset.mode=mode
    document.body.classList.toggle('land-mode',inside||!swimming())
    document.body.classList.toggle('interior-view',inside)
    hud.hidden=inside
    task=null;hint=''
    if(onBoat()){task=leaveBoat;hint=Math.hypot(boat.x-BERTH.x,boat.z-BERTH.z)<2.6?'靠岸下船':'沿船舷入水'}
    else if(besideBoat() && (swimming()||dockHeight(view.pos[0],view.pos[2])!==null)){task=embark;hint='登船'}
    act.hidden=inside||!task;act.textContent=hint+' · F'
    stow.hidden=inside||(!onBoat()&&!besideBoat())||!log.bagSize
    stow.textContent='收进船舱 · R'
    guide.textContent=onBoat()?'W/S 航行 · A/D 转舵　船舱 '+log.cargoSize+'/32':mode==='WALK'?'WASD 行走 · 拖动环顾':''
    if(performance.now()>messageUntil)result.textContent=''
  }
  function tryStep(x,z){
    const cur=view.pos
    if(cur[0]>=DOOR.x&&x<DOOR.x && Math.abs(z-DOOR.z)<.5){
      world.enterHome({pos:[4.31,1.62,z-72],yaw:view.yaw,pitch:view.pitch,night:saved.night})
      down.clear();return
    }
    if(x>-4.65&&x<4.49&&z>68.15&&z<75.85&&!(x>=DOOR.x&&Math.abs(z-DOOR.z)<.5))return
    if(Math.hypot(x-TOWER.x,z-TOWER.z)<TOWER.radius)return
    const g=walkHeight(x,z)
    if(Math.abs(g-(cur[1]-eye))>.47 || g<9.05)return
    cur[0]=x;cur[1]=g+eye;cur[2]=z
  }
  function drive(dt){
    const gas=+down.has('KeyW')-+down.has('KeyS') + +down.has('ArrowUp')-+down.has('ArrowDown')
    const steer=+down.has('KeyD')-+down.has('KeyA')+ +down.has('ArrowRight')-+down.has('ArrowLeft')
    speed+=(gas*3.15-speed)*(1-Math.exp(-2.8*dt))
    const turn=steer*1.12*dt;wheel+=turn;view.yaw+=turn
    const x=boat.x+Math.sin(wheel)*speed*dt,z=boat.z-Math.cos(wheel)*speed*dt
    if(ground(x,z)<8.65 && dockHeight(x,z)===null){boat.x=x;boat.z=z}else{speed=0}
    boat.yaw=wheel;view.pos=[boat.x,boat.y+1.35,boat.z]
  }
  let previousSwim=null
  function tick(dt,t){
    waveTime=t;boat.y=surfaceHeight(boat.x,boat.z,t)
    if(world.inside()){
      previousInside=true;down.clear();mode='WALK'
      const p=world.pose()
      if(p){view.pos=homeToWorld(p.pos);view.yaw=p.yaw;view.pitch=p.pitch;renderer.setWorldFov(p.fov)}
      refresh();return true
    }
    if(previousInside){
      Object.assign(view,{pos:[...saved.pos],yaw:saved.yaw,pitch:saved.pitch})
      mode=saved.mode;previousInside=false
    }
    renderer.setWorldFov(62)
    if(onBoat())drive(dt)
    if(mode==='WALK'){
      const forward=+down.has('KeyW')-+down.has('KeyS')+ +down.has('ArrowUp')-+down.has('ArrowDown')
      const side=+down.has('KeyD')-+down.has('KeyA')+ +down.has('ArrowRight')-+down.has('ArrowLeft')
      const step=dt*(down.has('ShiftLeft')?3.6:2.6)/Math.max(1,Math.hypot(forward,side))
      const a=view.yaw
      tryStep(view.pos[0]+(Math.sin(a)*forward+Math.cos(a)*side)*step,view.pos[2])
      if(!world.inside())tryStep(view.pos[0],view.pos[2]+(-Math.cos(a)*forward+Math.sin(a)*side)*step)
    }
    refresh()
    if(swimming()){previousSwim=[...view.pos];return false}
    persist();return true
  }
  function afterSwim(dt,t){
    if(!swimming())return
    const [x,y,z]=view.pos
    if(ground(x,z)>y-.35 && previousSwim)view.pos=[...previousSwim]
    // Push the swimmer out at the hull's waterline, including ascent from underneath.
    const dx=view.pos[0]-boat.x,dz=view.pos[2]-boat.z,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw)
    const across=dx*c+dz*s,along=-dx*s+dz*c
    if(view.pos[1]>boat.y-.58&&Math.abs(along)<2.55){
      const width=.23+.87*Math.sqrt(Math.max(0,1-(along/2.55)**2))
      if(Math.abs(across)<width){
        const correction=(across<0?-width:width)-across
        view.pos[0]+=c*correction;view.pos[2]+=s*correction
      }
    }
    mode=view.pos[1]<surfaceHeight(x,z,t)-.52?'DIVE':'SWIM_SURFACE'
    persist();refresh()
  }
  window.addEventListener('pagehide',()=>persist(true))
  return {tick,afterSwim,mode:()=>mode,boat:()=>boat,night:()=>world.light(),isOutdoorActive:()=>!world.inside()}
}
