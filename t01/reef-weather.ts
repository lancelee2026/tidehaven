import * as T from 'three';

// Slanted rain trails live in world space. The drawing volume follows the eye
// on a repeating grid, so turning or walking does not drag the rain sideways.
export function rainField(scene: T.Scene) {
  const seeds: number[] = [], tips: number[] = [];
  let state = 82021;
  const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 3600; i++) {
    const x = rand(), y = rand(), z = rand();
    seeds.push(x,y,z,x,y,z);
    tips.push(0,1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(seeds,3));
  geometry.setAttribute('tip', new T.Float32BufferAttribute(tips,1));
  const uniforms = {clock:{value:0}, strength:{value:0}};
  const material = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      attribute float tip;
      uniform float clock,strength;
      varying float alpha;
      void main(){
        vec3 box=vec3(43.,21.,43.);
        vec3 wind=vec3(2.3,-12.7,-.8);
        vec3 cell=mod(position*box+wind*clock-cameraPosition+.5*box,box)-.5*box;
        vec3 base=cameraPosition+cell;
        vec3 p=base+wind*tip*(.010+.013*position.x);
        bool inside=abs(p.x)<4.55 && abs(p.z-72.)<3.8 && p.y<19.3;
        alpha=inside?0.:strength*.33*(1.-smoothstep(13.,20.,length(cell.xz)))*smoothstep(8.9,9.3,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float alpha;
      void main(){gl_FragColor=vec4(.54,.66,.75,alpha);}`,
  });
  const lines = new T.LineSegments(geometry,material);
  lines.frustumCulled=false;
  lines.renderOrder=6;
  scene.add(lines);
  return (time:number,night:number,dry:boolean) => {
    uniforms.clock.value=time;
    uniforms.strength.value=night;
    lines.visible=night>.01&&dry;
  };
}
