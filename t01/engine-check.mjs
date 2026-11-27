import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const directory=resolve('work/t01/reef/apps/blue-hour/studies/reef-canyon')
const engine=await readFile(resolve(directory,'engine.ts'),'utf8')
const snippets=[...engine.matchAll(/chunk\.indexOf\('([^']+)'/g)].map(x=>x[1])
const versions=[]
for(const project of ['reef/apps/blue-hour','home']){
 const {ShaderChunk,REVISION}=await import(pathToFileURL(resolve('work/t01',project,'node_modules/three/build/three.module.js')).href)
 const shadow=ShaderChunk.shadowmap_pars_fragment
 versions.push({revision:REVISION,insertions:snippets.map(token=>({token,offset:shadow.indexOf(token)})),raw2DDepthCompare:shadow.includes('float texture2DCompare(')})
}
await writeFile('qa/t01/engine-probe.json',JSON.stringify(versions,null,2))
if(!versions[0].insertions.every(x=>x.offset>=0))throw Error('Reef baseline source mismatch')
console.log(versions)
