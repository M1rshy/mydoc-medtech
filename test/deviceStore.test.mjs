import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createDemo,bookSlot,saveProtocol} from '../src/demo.ts';
import {encodeDemo,decodeDemo} from '../src/demoSnapshot.ts';
import {deviceStore} from '../src/deviceStore.ts';

function sample(){
  const booked=bookSlot(createDemo(),'patient','md-t-17-1000').data;
  return saveProtocol(booked,{role:'doctor',doctorId:'sokolova'},'md','md-t-17-1000',
    {observation:'Тестовый черновик',conclusion:''},'draft').data;
}
test('read failure and in-memory use do not overwrite a previously saved draft',async()=>{
  let blocked=true,raw=encodeDemo(sample()),writes=0;
  const s=deviceStore({async getItem(){if(blocked)throw Error();return raw},async setItem(k,v){writes++;raw=v}},()=>{});
  assert.equal((await s.load()).mode,'unavailable');
  s.temporary();await s.save(createDemo());await s.retry();assert.equal(writes,0);
  blocked=false;
  const r=await s.load();assert.equal(r.mode,'ready');assert.equal(r.data.visits[0].protocol.observation,'Тестовый черновик');
});
test('old, unknown and malformed snapshots are never silently replaced',async()=>{
  for (const raw of ['{','{"version":999}']) {
    let count=0;
    const s=deviceStore({async getItem(){return raw},async setItem(){count++}},()=>{});
    assert.equal((await s.load()).mode,'damaged');await s.save(createDemo());assert.equal(count,0);
  }
});
test('retry writes the latest unsaved revision including a draft after device storage recovers',async()=>{
  let raw=null,fail=true;const states=[];
  const s=deviceStore({async getItem(){return raw},async setItem(k,v){if(fail)throw Error();raw=v}},x=>states.push(x));
  await s.load();
  await s.save(sample());assert.equal(states.at(-1),'failed');assert.equal(raw,null);
  fail=false;await s.retry();assert.equal(states.at(-1),'idle');
  assert.equal(decodeDemo(raw).visits[0].protocol.status,'draft');
});
test('a slow obsolete write cannot override the latest save or show a stale success',async()=>{
  let raw=null,finish;const states=[];
  const s=deviceStore({async getItem(){return raw},async setItem(k,v){
    if(!finish)await new Promise(r=>{finish=r});raw=v;
  }},x=>states.push(x));
  await s.load();
  const first=s.save(createDemo());
  await new Promise(r=>setImmediate(r));
  const last=s.save(sample());finish();
  await Promise.all([first,last]);
  assert.equal(states.filter(x=>x==='idle').length,1);
  assert.equal(decodeDemo(raw).visits[0].protocol.status,'draft');
});
