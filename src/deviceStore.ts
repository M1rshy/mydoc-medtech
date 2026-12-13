import { createDemo, type DemoData } from './demo.ts';
import { decodeDemo, encodeDemo } from './demoSnapshot.ts';

export const storageKey='mydoc.medtech.demo.v1';
type Device = {getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
export type SaveStatus='idle'|'writing'|'failed';
type ReadResult={mode:'ready';data:DemoData}|{mode:'unavailable'|'damaged'};

// Never replace an unreadable saved workspace with an initial sample.
export function deviceStore(device:Device,report:(s:SaveStatus)=>void) {
  let writable=false, revision=0, tail=Promise.resolve(), latest:string|undefined;
  async function load():Promise<ReadResult>{
    writable=false;
    let raw;
    try { raw=await device.getItem(storageKey); }
    catch { return {mode:'unavailable'}; }
    try {
      const data=raw===null? createDemo():decodeDemo(raw);
      writable=true;
      return {mode:'ready',data};
    } catch { return {mode:'damaged'}; }
  }
  function submit(snapshot:string) {
    if (!writable) return tail;
    const ticket=++revision;
    latest=snapshot;
    report('writing');
    tail=tail.then(async()=>{
      if(ticket!==revision)return;
      try {
        await device.setItem(storageKey,snapshot);
        if(ticket===revision){latest=undefined;report('idle');}
      }catch { if(ticket===revision) report('failed'); }
    });
    return tail;
  }
  return {load, save:(data:DemoData)=>submit(encodeDemo(data)),
    retry:()=> latest===undefined?tail:submit(latest),
    temporary:()=>{writable=false;},
  };
}
