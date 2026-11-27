// Pass through the overlaid plaster, wainscot, base and chair rails at the east threshold.
// Clipping operates after the original indirect light is bound, retaining its per-vertex order.
import * as T from 'three'
import { architecture, scene, M, box, cylinder, v, line } from './studio.js'

export const DOOR = Object.freeze({ x:4.38, z:1.80, halfWidth:.68, height:2.36 })
export const inDoorway = z => Math.abs(z-DOOR.z) < DOOR.halfWidth-.14

export function openCoastDoor(renderer) {
  renderer.localClippingEnabled = true
  const {x,z,halfWidth,height} = DOOR
  // clipIntersection cuts the common negative half-space of all five planes.
  const planes = [new T.Plane(v(-1,0,0),4.02),new T.Plane(v(0,-1,0),-.008),
    new T.Plane(v(0,1,0),-height),new T.Plane(v(0,0,-1),z-halfWidth),
    new T.Plane(v(0,0,1),-(z+halfWidth))]
  const jamb = new T.Box3(v(4.03,-.01,z-halfWidth),v(4.59,height,z+halfWidth))
  for (const mesh of architecture.children) {
    if (!mesh.geometry || mesh.material===M.floor) continue
    mesh.geometry.computeBoundingBox()
    if (!mesh.geometry.boundingBox.intersectsBox(jamb)) continue
    mesh.material.clippingPlanes=planes
    mesh.material.clipIntersection=true
    mesh.material.clipShadows=true
    mesh.material.needsUpdate=true
  }
  const trim = new T.Group()
  scene.add(trim)
  const fresh = source => {
    const material = source.clone()
    material.clippingPlanes=null
    return material
  }
  const wood=fresh(M.wood), oak=fresh(M.darkwood), brass=fresh(M.brass), green=fresh(M.rail)
  green.color.setHex(0x44635a)
  for (const side of [-1,1]) {
    const post=z+side*halfWidth
    box(x, height/2, post, .36,height,.095,oak,.014,trim)
    box(x-.19,height/2,post+side*.035,.046,height,.13,wood,.012,trim)
  }
  box(x,height,z,.37,.12,2*halfWidth+.12,oak,.012,trim)
  box(x-.20,height+.024,z,.048,.15,2*halfWidth+.21,wood,.011,trim)
  box(x,.014,z,.48,.031,halfWidth*2,wood,.007,trim)
  box(x-.24,.027,z,.035,.026,halfWidth*2,brass,.004,trim)

  // A painted panel door, folded against the room wall on three brass hinges.
  const leaf=new T.Group()
  leaf.position.set(x-.21,0,z+halfWidth-.028)
  leaf.rotation.y=-.12
  trim.add(leaf)
  const width=1.29
  box(0,1.14,width/2,.065,2.25,width,green,.015,leaf)
  for(const side of [-1,1]) {
    const face=side*.042
    for (const [h,panelHeight] of [[.5,.7],[1.57,1.07]]) {
      box(face,h,width/2,.018,panelHeight+.066,width-.19,oak,.009,leaf)
      box(face+side*.008,h,width/2,.02,panelHeight,width-.25,green,.008,leaf)
    }
    box(face+side*.02,1.005,width-.13,.025,.18,.06,brass,.008,leaf)
    line(v(face+side*.02,1.03,width-.13),v(face+side*.084,1.03,width-.13),.015,brass,leaf)
    line(v(face+side*.084,1.03,width-.13),v(face+side*.084,1.025,width-.24),.014,brass,leaf)
  }
  for (const y of [.24,1.12,2.05]) cylinder(0,y,.008,.013,.013,.102,brass,14,leaf)
}
