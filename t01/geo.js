// Metres, +Y up. North is -Z. Heading zero looks north, positive heading turns east.
export const HOME = Object.freeze({x:0,y:15,z:72})
export const DOOR = Object.freeze({x:4.48,z:73.8})
export const TOWER = Object.freeze({x:13,z:48,radius:2.03})
export const BERTH = Object.freeze({x:1,z:48,yaw:0})
export const QUAY = Object.freeze({x:1,z:50})
export const SHALLOWS = Object.freeze({x:.8,z:38})
export const WATER = 9
export const PATH = [[5,73.8,15],[7.6,68,14.3],[8,65,13.5],[10,58,12.0],[10,55.5,11.55],[12.4,51.3,11.9],[13,48,12.05]]
const ramp = [[10,55.5,11.55],[8,54,10.75]]
const smooth = n => { n=Math.max(0,Math.min(1,n));return n*n*(3-2*n) }
export function nearestLine(x,z,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1]
  const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
  return {u,d:Math.hypot(x-a[0]-dx*u,z-a[1]-dz*u)}
}
export function ground(x,z) {
  const island=(cx,cz,rx,rz,h) => h-14*Math.pow(Math.hypot((x-cx)/rx,(z-cz)/rz),2.8)
  let y=Math.max(-20,island(-.8,73,22,18,15),island(12,58,9.8,12,12.5),island(13,48,5.5,6.8,12.05))
  y+=Math.min(1,Math.abs(y-15))* (.32*Math.sin(x*1.1+z*.34)+.23*Math.sin(z*.82-x*.31))
  const house=Math.max(Math.abs(x)-4.9,Math.abs(z-72)-4)
  y+=(15-y)*(1-smooth(house/2.8))
  let distance=Infinity, height=y
  for(const points of [PATH,ramp]) for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], hit=nearestLine(x,z,a,b)
    if(hit.d<distance){distance=hit.d;height=a[2]+(b[2]-a[2])*hit.u}
  }
  y+=(height-y)*(1-smooth((distance-1.05)/2.2))
  const base=1-smooth((Math.hypot(x-13,z-48)-2.5)/1.35)
  return y+(12.05-y)*base
}
export function dockHeight(x,z){
  const hit=nearestLine(x,z,[8,54],[1,50])
  return hit.d<=1.05 ? 10.75-.62*hit.u : null
}
export function walkHeight(x,z){return Math.max(ground(x,z),dockHeight(x,z)??-30)}
export function homeToWorld(p){return [p[0]+HOME.x,p[1]+HOME.y,p[2]+HOME.z]}
export function worldToHome(p){return [p[0]-HOME.x,p[1]-HOME.y,p[2]-HOME.z]}
