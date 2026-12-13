import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localTime, makeCatalog, pace, StandError, startsInWindows, unpackReply } from '../stand/mydoc.mjs';
import { createSingleTrial, confirmsJournal } from '../stand/trial.mjs';

const fakeNow=Date.parse('2026-12-12T19:01:12Z');
const on='2026-12-21';
const selection={branch:5,service:200,doctor:42,day:on,time:'10:00'};
const identity={branch:5,patient:19,phone:'70000000000'};

test('MyDoc HTTP 200 does not imply successful booking, raw server text stays private',()=>{
  for (const [status,payload,code] of [
    [200,'{"IsSuccess":false,"Error":"Выбранное время уже занято. private"}','slot_taken'],
    [200,'{"IsSuccess":false,"Error":"private"}','rejected'],[200,'<html>private','invalid_response'],
    [401,'private','access'],[403,'private','access'],[429,'private','busy'],[307,'private','server'],
  ]) assert.throws(()=>unpackReply(status,payload),e=>e.code===code && !String(e).includes('private'));
  assert.deepEqual(unpackReply(200,'{"IsSuccess":true,"Data":[]}').Data,[]);
});

test('per-subscriber interval survives parallel UI calls and a failed read',async()=>{
  let tick=0; const begins=[];
  const queue=pace(async n=>{begins.push(tick);tick+=17;if(n===2)throw new StandError('network');return n},2100,()=>tick,async ms=>{tick+=ms});
  const r=await Promise.allSettled([queue(1),queue(2),queue(3)]);
  assert.deepEqual(begins,[0,2117,4234]);
  assert.deepEqual(r.map(v=>v.status),['fulfilled','rejected','fulfilled']);
});

test('free windows use Almaty dates, whole appointments, future times and no duplicates',()=>{
  assert.equal(localTime(fakeNow),'2026-12-13T00:01:12');
  const win=[{from:0,to:3600},{from:1800,to:3600},{from:4000,to:4600},{from:-15,to:88000}];
  assert.deepEqual(startsInWindows('2026-12-12',win,1800,fakeNow),[]);
  assert.deepEqual(startsInWindows('2026-12-13',win,1800,fakeNow),['00:30']);
  assert.deepEqual(startsInWindows(on,[{from:30600,to:39600}],2400,fakeNow),['08:30','09:10','09:50']);
  assert.deepEqual(startsInWindows('2026-02-31',win,30,fakeNow),[]);
  assert.deepEqual(startsInWindows(on,win,0,fakeNow),[]);
});

function fake({postFail=false,journalFail=false,wrongReceipt=false,collision=false,wrongDoctor=false,wrongPatient=false}={}){
  const calls=[];let created=false,cancelled=false,claims=0;
  async function request(method,endpoint,params={},body){
    calls.push({method,endpoint,params,body});
    const result=Data=>({Data,IsSuccess:true});
    if(endpoint==='branches')return result([{id:5,name:'MD',director:'private',bin:'private'}]);
    if(endpoint==='bookingservices')return result({services:[
      {branch_id:5,id:200,slots_count:1,isonline:1,status:1,name:'Example',cost:5100,duration:1200},
      {branch_id:3,id:300,slots_count:1,isonline:1,status:1,name:'Foreign'},
      {branch_id:5,id:201,slots_count:1,isonline:0,status:1,name:'Private'}]});
    if(endpoint==='bookingstaff')return result([{id:42,fullname:'Doctor A',duration:1200,cost:4600,other:'private'}]);
    if(endpoint==='bookingavailability')return result({master_id:wrongDoctor?47:42,min_duration:1800,service_ids:[200],
      date:on,available_dates:[on],slots:[{from:36000,to:38700}]});
    if(endpoint==='patients')return result([{id:wrongPatient?20:19,phone:identity.phone,branch_id:5,online_access:1}]);
    if(endpoint==='countries')return result([{id:7,code:'KZ',prefix:'7'}]);
    if(endpoint==='patientsources')return result([{id:4,name:'Интернет'}]);
    if(endpoint==='journal' && !params.id)return result(collision?[{id:3}]:[]);
    if(endpoint==='journal'){
      if(!cancelled && journalFail)throw new StandError('network');
      if(!created||params.rec_status!==Number(!cancelled))return result([]);
      return result([{id:30,patient_id:19,master_id:42,branch_id:5,rec_status:Number(!cancelled),
        day:Date.parse(on+'T00:00:00+05:00')/1000,timefrom:Date.parse(on+'T10:00:00+05:00')/1000,details:[{service_id:200,detail_status:1}]}]);
    }
    if(method==='POST'&&endpoint==='appointments'){
      created=true;
      if(postFail)throw new StandError('network');
      return result({id:30,patient_id:wrongReceipt?77:19,master_id:42,day:on,time_from:'10:00',is_new_patient:false,token:'private'});
    }
    if(method==='DELETE'&&endpoint==='appointments/30'){cancelled=true;return result({id:30,status:0})}
    throw Error('Unexpected request');
  }
  const catalog=makeCatalog(request,()=>fakeNow);
  const trial=createSingleTrial({request,catalog,identity,now:()=>fakeNow,claim:()=>{claims++}});
  return {calls,catalog,trial,claims:()=>claims};
}

test('catalog removes private fields and inaccessible services, rejects foreign doctors and dates',async()=>{
  const {catalog,calls}=fake();
  await Promise.all([catalog.branches(),catalog.branches()]);
  assert.equal(calls.length,1);
  assert.deepEqual(await catalog.branches(),[{id:5,name:'MD'}]);
  assert.deepEqual((await catalog.services(5)).map(x=>x.id),[200]);
  await assert.rejects(catalog.services(6),{code:'access'});
  await assert.rejects(catalog.staff(5,300),{code:'access'});
  await assert.rejects(catalog.schedule(5,200,43),{code:'access'});
  await assert.rejects(catalog.schedule(5,200,42,'2026-02-30'),{code:'invalid'});
  const a=await catalog.schedule(5,200,42,on);
  assert.deepEqual(a.times,['10:00']);
  assert.equal(a.duration,1800);assert.equal(a.price,4600);
  assert.equal(JSON.stringify(await catalog.staff(5,200)).includes('private'),false);
  await assert.rejects(fake({wrongDoctor:true}).catalog.schedule(5,200,42,on),{code:'invalid_response'});
});

test('one exact test booking uses the assigned patient and dictionary values then releases only its own slot',async()=>{
  const {calls,trial,claims}=fake();
  const done=await trial.run(selection);
  assert.deepEqual(done,{created:true,active:true,cancelled:true,archived:true,absent:true,released:true});
  const p=calls.find(c=>c.method==='POST');
  assert.deepEqual(p.body,{branch_id:5,master_id:42,service_ids:'200',day:on,time_from:'10:00',country_id:7,source:4,cl_id:19});
  assert.deepEqual(calls.filter(c=>c.method==='DELETE').map(c=>c.endpoint),['appointments/30']);
  assert.equal(claims(),1);
  assert.equal(JSON.stringify(done).includes('private'),false);
  await assert.rejects(trial.run(selection),{code:'already_used'});
  assert.equal(calls.filter(c=>c.method==='POST').length,1);
});

test('a lost reply or an inconsistent receipt never triggers another POST or an unrelated cancellation',async()=>{
  for (const problem of [{postFail:true},{wrongReceipt:true}]) {
    const {trial,calls}=fake(problem);
    await assert.rejects(trial.run(selection),{code:'uncertain'});
    await assert.rejects(trial.run(selection),{code:'already_used'});
    assert.equal(calls.filter(c=>c.method==='POST').length,1);
    assert.equal(calls.filter(c=>c.method==='DELETE').length,0);
  }
  const pair=fake();
  await Promise.allSettled([pair.trial.run(selection),pair.trial.run(selection)]);
  assert.equal(pair.claims(),1);
  assert.equal(pair.calls.filter(c=>c.method==='POST').length,1);
});

test('failed journal read still cleans up a confirmed receipt, mismatches never create visits',async()=>{
  const {trial}=fake({journalFail:true});
  const result=await trial.run(selection);assert.equal(result.active,false);assert.equal(result.cancelled,true);
  for(const reason of [{collision:true},{wrongPatient:true}]){
    const f=fake(reason);
    await assert.rejects(f.trial.run(selection));
    assert.equal(f.claims(),0);
    assert.ok(f.calls.every(x=>x.method==='GET'));
  }
  assert.equal(confirmsJournal([],{},{}),false);
});
