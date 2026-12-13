import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createPair, secureReceiver, catalogRouter } from '../stand/server.mjs';
import { parsePair, seal, openPacket } from '../src/standWire.ts';
import plugin from '../plugins/withStand.cjs';
const pair=createPair('192.168.1.15');
const send=(query,at=Date.now())=>seal(pair,'in',randomBytes(24),{at,query});
const read=body=>openPacket(pair,'out',body);

test('pairing accepts one private host only and rejects links, paths and non-LAN addresses',()=>{
  assert.deepEqual(parsePair('MYDOC1:'+pair.ip+':'+pair.code),pair);
  for(const host of ['8.8.8.8','192.168.99.999','127.0.0.1','192.168.1.15/','172.32.1.1','10.0.1.1:9']){
    assert.equal(parsePair('MYDOC1:'+host+':'+pair.code),null);
    assert.throws(()=>createPair(host));
    assert.throws(()=>plugin.networkXml(host));
  }
  assert.ok(!plugin.networkXml().includes('Permitted="true"'));
  assert.equal(plugin.networkXml(pair.ip).split('Permitted="true"').length,2);
});

test('read-only catalogue has no generic proxy, patient search or appointment creation', async()=>{
  const run=catalogRouter({branches:()=>[{id:5,name:'Test'}]});
  assert.equal((await run({action:'branches'})).trialBranch,null);
  assert.deepEqual(await run({action:'status'}),{state:'read_only'});
  for(const data of [{action:'patients'},{action:'branches',url:'https://invalid.test'},
    {action:'trial',branch:5,service:2,doctor:1,day:'2031-11-10',time:'10:00'},
    {action:'times',branch:5,service:3,doctor:1,day:'2031-02-30'}]){
    await assert.rejects(()=>run(data));
  }
});

test('authenticated request is fresh, direction-bound, correlated and cannot be replayed',async()=>{
  let count=0;
  const receive=secureReceiver(pair,async()=>++count);
  const body=send({action:'branches'});
  const result=await receive(body);
  assert.deepEqual(read(result),{rid:body.slice(0,48),data:1});
  assert.throws(()=>openPacket(pair,'in',result));
  assert.throws(()=>openPacket(createPair(pair.ip),'out',result));
  assert.equal(read(await receive(body)).error,'busy');
  assert.equal(read(await receive(send({},Date.now()-150000))).error,'expired');
  await assert.rejects(()=>receive(body.slice(0,-1)+(body.endsWith('1')?'0':'1')));
  assert.equal(count,1);
});

test('internal exception details stay on the server',async()=>{
  const receive=secureReceiver(pair,async()=>{throw Error('private-test-data')});
  const out=read(await receive(send({action:'branches'})));
  assert.deepEqual(Object.keys(out).sort(),['error','rid']);
  assert.equal(out.error,'server');
});
