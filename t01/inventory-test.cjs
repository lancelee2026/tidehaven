const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..'),dev=path.join(root,'work/t01/reef')
const testBuild=path.join(root,'work/t01/catch-log.cjs')
require(path.join(dev,'node_modules/esbuild')).buildSync({
  entryPoints:[path.join(dev,'apps/blue-hour/studies/reef-canyon/catch-log.ts')],
  outfile:testBuild,platform:'node',format:'cjs',bundle:true
})
const {CatchLog}=require(testBuild)
const store=new Map([['blue-hour.snorkel.v1','original-save-sentinel']])
let unavailable=false
global.localStorage={getItem:key=>store.get(key)??null,setItem:(key,v)=>{
  if(unavailable)throw Error('Simulated storage failure')
  store.set(key,v)
}}
;(async()=>{
  const log=new CatchLog();await log.load()
  const first={id:'s1',kind:'scallop'}
  assert(log.land(first,false,0));const score=log.score
  assert.equal(log.land(first,false,0),undefined);assert.equal(log.score,score)
  assert.equal(log.transferToBoat(false),0);assert.equal(log.bagSize,1)
  unavailable=true;assert.equal(log.transferToBoat(true),0);assert.equal(log.bagSize,1);assert.equal(log.cargoSize,0)
  unavailable=false;assert.equal(log.transferToBoat(true),1);assert.equal(log.transferToBoat(true),0)
  assert.equal(log.score,score);assert.equal(log.canLand(first),false)
  for(let i=2;i<50;i++){
    if(!log.bagFull)assert(log.land({id:'s'+i,kind:'scallop'},false,0))
    if(log.bagFull&&log.cargoSize<31)log.transferToBoat(true,31)
  }
  assert(log.bagFull);assert.equal(log.cargoSize,31)
  assert.equal(log.land({id:'s99',kind:'scallop'},false,0),undefined)
  const total=log.bagSize+log.cargoSize
  assert.equal(log.transferToBoat(true),1)
  assert.equal(log.cargoSize,32);assert.equal(log.transferToBoat(true),0)
  const restored=new CatchLog();await restored.load()
  assert.equal(restored.bagSize+restored.cargoSize,total);assert.equal(restored.score,log.score)
  const k='tidehaven.t01.harvest.v1', good=store.get(k);store.set(k,'broken')
  const bad=new CatchLog();await bad.load();assert(!bad.canSave);assert.equal(bad.transferToBoat(true),0)
  assert.equal(store.get(k),'broken');store.set(k,good)
  assert.equal(store.get('blue-hour.snorkel.v1'),'original-save-sentinel')
  console.log(JSON.stringify({passed:true,firstScore:score,cargo:restored.cargoSize,bag:restored.bagSize,total,score:restored.score},null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
