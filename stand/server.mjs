// Server-only LAN adapter. The subscriber token is used only for fixed HTTPS requests to MyDoc.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { openPacket, privateIP, pairingChars, seal } from '../src/standWire.ts';
import { positive, requireValue, StandError, validDay } from './mydoc.mjs';

export function createPair(ip) {
  requireValue(privateIP(ip) && pairingChars.length===32,'local_network');
  const code=Array.from(randomBytes(20),n=>pairingChars[n%32]).join('');
  return {ip,code};
}
const codes=new Set(['invalid','missing','unavailable','server','network','access','rejected','busy','slot_taken',
  'day_in_use','uncertain','cancel_unverified','journal_unverified','patient_unverified','invalid_response','already_used','expired']);
export function catalogRouter(catalog,trial) {
  return async input=>{
    requireValue(input && typeof input==='object' && !Array.isArray(input),'invalid');
    const {action,branch,service,doctor,day,time,refresh}=input;
    const shape={
      branches:['refresh'],services:['branch','refresh'],staff:['branch','service','refresh'],
      times:['branch','service','doctor','day'],trial:['branch','service','doctor','day','time'],status:[],
    };
    requireValue(typeof action==='string' && Object.hasOwn(shape,action) &&
      Object.keys(input).every(k=>k==='action' || shape[action].includes(k)),'invalid');
    for (const f of ['branch','service','doctor']) if(shape[action].includes(f)) requireValue(positive(input[f]),'invalid');
    requireValue(refresh===undefined || typeof refresh==='boolean','invalid');
    requireValue(day===undefined || validDay(day),'invalid');
    switch(action){
      case 'branches':return {items:await catalog.branches(refresh),trialBranch:trial?.status().state==='idle'?trial.branch:null};
      case 'services':return catalog.services(branch,refresh);
      case 'staff':return catalog.staff(branch,service,refresh);
      case 'times':return catalog.schedule(branch,service,doctor,day);
      case 'status':return trial?.status() ?? {state:'read_only'};
      case 'trial':
        requireValue(trial && branch===trial.branch && typeof time==='string' && validDay(day),'access');
        return trial.run({branch,service,doctor,day,time});
    }
    throw new StandError('invalid');
  };
}

export function secureReceiver(pair,dispatch,clock=Date.now) {
  const recent=new Map();
  return async body=>{
    const msg=openPacket(pair,'in',body);
    const rid=body.slice(0,48);
    const reply=d=>seal(pair,'out',randomBytes(24),{rid,...d});
    const now=clock();
    if (!msg || !Number.isSafeInteger(msg.at) || Math.abs(now-msg.at)>120_000) return reply({error:'expired'});
    for(const [id,until] of recent)if(until<now)recent.delete(id);
    if(recent.has(rid) || recent.size>=1024)return reply({error:'busy'});
    recent.set(rid,now+245_000);
    try { return reply({data:await dispatch(msg.query)}); }
    catch(e){return reply({error:e instanceof StandError && codes.has(e.code)?e.code:'server'});}
  };
}

export function bridgeServer(pair,dispatch) {
  const receive=secureReceiver(pair,dispatch);
  const touched=new Map();
  const server=createServer({maxHeaderSize:4096,requestTimeout:10000,headersTimeout:6000},async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','text/plain');
    res.setHeader('X-Content-Type-Options','nosniff');
    const reject=code=>{res.writeHead(code);res.end();};
    const ip=req.socket.remoteAddress;
    if (!ip || !privateIP(ip))return reject(403);
    if(req.method!=='POST'||req.url!=='/catalog'||req.headers['content-type']?.split(';')[0]!=='text/plain')return reject(404);
    const now=Date.now();
    for (const [key,entry] of touched) if(entry.until<=now)touched.delete(key);
    const budget=touched.get(ip)??{until:now+10000,count:0};
    if((!touched.has(ip) && touched.size>=200) || ++budget.count>15)return reject(429);
    touched.set(ip,budget);
    let size=0;
    const chunks=[];
    try{
      for await(const c of req){
        size+=c.length;
        if(size>4096){reject(413);return;}
        chunks.push(c);
      }
      const response=await receive(Buffer.concat(chunks).toString('utf8'));
      res.end(response);
    }catch{if(!res.headersSent)reject(400);}
  });
  server.maxConnections=12;
  return server;
}
