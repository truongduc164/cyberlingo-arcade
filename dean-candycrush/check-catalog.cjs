const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const storage=new Map(),context={localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
vm.createContext(context);
for(const f of ['catalog.js','orders.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
const data=vm.runInContext('({catalog:helmetCatalog,dispatch:Dispatch,wave:specialWave})',context);
const {catalog,dispatch,wave}=data;
const ids=dispatch.approved;
assert.equal(new Set(ids.map(i=>catalog[i].recordId)).size,ids.length);
for(const id of ids){
 const row=catalog[id];assert.ok(fs.existsSync(path.join(__dirname,row.photo)));
 for(const field of ['en','zh','model'])if(row[field]){
  const audio=fs.readFileSync(path.join(__dirname,'speech',row.sku+'-'+field+'.wav'));
  assert.equal(audio.toString('ascii',0,4),'RIFF');assert.ok(audio.length>1000);
 }
}
const seen=new Set();
for(let n=0;n<ids.length;n++){
 const id=dispatch.order(n+12).goals[0][0];assert.ok(!seen.has(id));seen.add(id);dispatch.record(id,{seen:1+n});
}
dispatch.recall(ids[0],'listen_zh',true);dispatch.recall(ids[0],'listen_en',false);
const r=JSON.parse(storage.get('eon_study_v1'))[catalog[ids[0]].recordId];assert.equal(r.listen_zh.step,1);assert.equal(r.listen_en.step,0);
const board=Array.from({length:49},(_,i)=>100+i);
for(const i of [8,9,10,11])board[i]=1;
const stripe=wave(board,[8,9,10,11],new Map(),[9],false);
assert.equal(stripe.placements.get(9),'row');assert.equal(stripe.removed.length,3);
for(const i of [9,16,23])board[i]=1;
const crate=wave(board,[8,9,10,11,16,23],new Map(),[9],true);
assert.equal(crate.placements.get(9),'crate');assert.equal(crate.removed.length,5);
const corner=wave(board,[0,1,2],new Map([[0,'crate'],[1,'row']]),[],true);
assert.equal(new Set(corner.removed).size,9);
console.log(ids.length+' eligible variants reachable, photos/audio present, SRS and special pieces pass');
