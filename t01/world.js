import {BERTH,homeToWorld} from './geo.js'
const key='tidehaven.t01.world.v1',home=document.querySelector('#home'),sea=document.querySelector('#ocean')
let state={version:1,seed:4975,inside:true,mode:'WALK',pos:[0,16.62,72],yaw:0,pitch:0,night:0,home:null,boat:{...BERTH,y:9},clock:120}
const finite=Number.isFinite, vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite)
try{
 const s=JSON.parse(localStorage.getItem(key))
 if(s?.version===1&&vector(s.pos)&&finite(s.yaw)&&finite(s.pitch)&&['WALK','BOAT','DIVE','SWIM_SURFACE'].includes(s.mode)&&
   typeof s.inside==='boolean'&&[0,1].includes(s.night)&&finite(s.clock)&&[s.boat?.x,s.boat?.z,s.boat?.yaw].every(finite)&&
   (!s.home||(vector(s.home.pos)&&[s.home.yaw,s.home.pitch,s.home.fov].every(finite))))state=s
}catch{}
let pose=state.home,start=performance.now(),clock=state.clock,lightLevel=state.night,lightClock=start,ready=false,lastWrite=0
function time(){return clock+(performance.now()-start)/1000}
function save(){state.clock=time();try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
function lights(){
 const now=performance.now()
 lightLevel=state.night+(lightLevel-state.night)*Math.exp(-2.2*(now-lightClock)/1000);lightClock=now
 return lightLevel
}
function syncHomePose(p){
 pose=p;state.home=p;state.pos=homeToWorld(p.pos);state.yaw=p.yaw;state.pitch=p.pitch;state.mode='WALK'
}
function visibility(){
 home.hidden=!state.inside
 document.body.dataset.location=state.inside?'home':'coast'
 if(!ready)return
 if(state.inside)home.contentWindow.focus();else sea.contentWindow.focus()
}
window.tideWorld={state,time,save,light:lights,inside:()=>state.inside,pose:()=>pose,
 homeStart:()=>state.home?{...state.home,night:state.night}:null,
 homeReady(){if(!state.inside)home.contentWindow.cabin?.pause()},
 homePose(p){if(!state.inside)return;syncHomePose(p)
   if(ready&&performance.now()-lastWrite>1800){save();lastWrite=performance.now()}},
 weather(n){state.night=n>=.5?1:0;save()},
 exitHome(p){
   if(!state.inside)return
   pose=p;Object.assign(state,{inside:false,pos:homeToWorld(p.pos),yaw:p.yaw,pitch:p.pitch,mode:'WALK'})
   state.pos[0]=Math.max(4.49,state.pos[0]);home.contentWindow.cabin.pause();visibility();save()
 },
 enterHome(p){
   if(state.inside)return
   syncHomePose({...p,fov:55});state.inside=true
   visibility();home.contentWindow.cabin.enter(pose);save()
 }}
addEventListener('pagehide',save)
const veil=document.querySelector('#veil'),status=document.querySelector('#status'),retry=document.querySelector('#retry')
retry.onclick=()=>location.reload()
function fail(reason){veil.hidden=false;status.textContent=reason;retry.hidden=false;document.body.dataset.phase='error'}
home.src='./home/index.html?weather='+(state.night?'night':'day');sea.src='./dive/index.html'
const timer=setInterval(()=>{
 const h=home.contentWindow,d=sea.contentDocument?.body
 const failure=d?.dataset.failure||(h.document?.body?.classList.contains('error')&&h.document.querySelector('#status')?.textContent)
 if(failure||performance.now()-start>100000){clearInterval(timer);fail('场景载入失败，请重试。'+(failure||''));return}
 if(h.cabin?.ready&&d?.dataset.ready==='true'){
   clearInterval(timer);ready=true;veil.hidden=true;document.body.dataset.phase='ready';visibility()
   if(!state.inside)h.cabin.pause()
 }
},100)
for(const frame of [home,sea])frame.addEventListener('load',()=>{
 frame.contentDocument.addEventListener('webglcontextlost',()=>fail('画面中断。重新载入可回到最近位置。'),true)
})
