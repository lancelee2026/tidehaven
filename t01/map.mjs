import {writeFileSync} from 'node:fs'
import {ground,DOOR,QUAY,BERTH,SHALLOWS,TOWER,PATH,HOME} from './geo.js'
const anchors=[['守望屋',HOME.x,HOME.z,HOME.y],['东门',DOOR.x,DOOR.z,15],['灯塔',TOWER.x,TOWER.z,ground(TOWER.x,TOWER.z)],['栈桥头',QUAY.x,QUAY.z,10.13],['泊位',BERTH.x,BERTH.z,9],['浅礁',SHALLOWS.x,SHALLOWS.z,9]]
const X=x=>Math.round(310+x*12),Z=z=>Math.round(22+(z-32)*12)
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="670" height="700" viewBox="0 0 670 700"><rect width="100%" height="100%" fill="#477987"/>'
for(let x=-25;x<30;x+=.4)for(let z=32;z<88;z+=.4){
 const h=ground(x,z);if(h<3)continue
 const c=h<7?'#528791':h<9?'#7a9e9d':h<10?'#aaac95':h<12?'#93977c':h<14?'#79856d':'#687663'
 svg+=`<rect x="${X(x)}" y="${Z(z)}" width="5" height="5" fill="${c}"/>`
}
const pts=p=>p.map(([x,z])=>X(x)+','+Z(z)).join(' ')
svg+=`<polyline points="${pts(PATH)}" fill="none" stroke="#e5cdaa" stroke-width="5"/><polyline points="${pts([[10,55.5],[8,54],[1,50]])}" fill="none" stroke="#d9b780" stroke-width="6"/><rect x="${X(-4.35)}" y="${Z(68.35)}" width="104" height="88" fill="#574d42"/>`
for(const [name,x,z] of anchors){const px=X(x),py=Z(z),left=name==='泊位'||name==='守望屋';svg+=`<circle cx="${px}" cy="${py}" r="4" fill="#fff1cd"/><text x="${px+(left?-8:8)}" y="${py-7}" text-anchor="${left?'end':'start'}" font-size="16" font-family="sans-serif" fill="white" stroke="#273535" stroke-width="3" paint-order="stroke">${name}</text>`}
svg+='<text x="24" y="38" fill="white" font-size="19">↑ 北</text><path d="M25 657h120" stroke="white" stroke-width="3"/><text x="25" y="650" fill="white" font-size="16">10 m</text></svg>'
writeFileSync('qa/t01/海岸俯视图.svg',svg)
writeFileSync('qa/t01/锚点.csv','地点,x,z,基准高度y（米）\n'+anchors.map(a=>a.join(',')).join('\n')+'\n')
