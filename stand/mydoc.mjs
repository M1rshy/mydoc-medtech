// Server-only adapter for the MyDoc REST 1.1 test environment. Never import in the app.
import https from 'node:https';
import { setTimeout as delay } from 'node:timers/promises';

export class StandError extends Error {
  constructor(code) { super(code); this.name = 'StandError'; this.code = code; }
}
export function requireValue(ok, code = 'invalid_response') {
  if (!ok) throw new StandError(code);
}
export function positive(n) { return typeof n === 'number' && Number.isSafeInteger(n) && n > 0; }
export function validDay(day) {
  if (typeof day !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(day)) return false;
  const d = new Date(day + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === day;
}
export function localTime(millis) { return new Date(millis + 18_000_000).toISOString().slice(0,19); }
const clock = s => String(Math.floor(s/3600)).padStart(2,'0') + ':' + String(Math.floor(s%3600/60)).padStart(2,'0');
const label = (s, fallback='') => typeof s === 'string' ? s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,130) || fallback : fallback;
const money = x => Number.isFinite(x) && x >= 0 ? x : null;
const asArray = x => { requireValue(Array.isArray(x)); return x; };

// Explicit allowlist. No generic forwarding of URLs, query strings, headers or bodies from phones.
const allowedReads = new Set(['branches','bookingservices','bookingstaff','bookingavailability',
  'countries','patientsources','patients','journal']);
export function unpackReply(status, body) {
  if (status === 401 || status === 403) throw new StandError('access');
  if (status === 429) throw new StandError('busy');
  if (status === 404) throw new StandError('missing');
  requireValue(status === 200,'server');
  let value;
  try { value=JSON.parse(body); } catch { throw new StandError('invalid_response'); }
  if (value?.IsSuccess === false) {
    const err = String(value.Error || '');
    if (/занят|свободн|нет подходящ|пересека/i.test(err)) throw new StandError('slot_taken');
    if (/нет доступа|не разреш|доступ к онлайн/i.test(err)) throw new StandError('access');
    throw new StandError('rejected');
  }
  requireValue(value?.IsSuccess === true && 'Data' in value);
  return value;
}

function requestJson(token, method, endpoint, params = {}, json) {
  requireValue((method === 'GET' && allowedReads.has(endpoint)) ||
    (method === 'POST' && endpoint === 'appointments') ||
    (method === 'DELETE' && /^appointments\/[1-9]\d*$/.test(endpoint)), 'forbidden');
  if (endpoint === 'patients') requireValue(positive(params.id) || /^7\d{10}$/.test(params.phone), 'forbidden');
  if (endpoint === 'journal') requireValue(positive(params.patient_id) && positive(params.branch_id) && (positive(params.id) || validDay(params.day)), 'forbidden');
  const search = new URLSearchParams(params).toString();
  const body = json === undefined ? undefined : Buffer.from(JSON.stringify(json));
  const headers = { Authorization: token, Accept: 'application/json', 'User-Agent':'MyDoc-MedTech-Test/0.10' };
  if (body) Object.assign(headers,{'Content-Type':'application/json','Content-Length':body.length});
  return new Promise((resolve,reject) => {
    const fail = () => reject(new StandError('network'));
    const req = https.request({
      method, hostname:'api.my-doc.kz', port:443, protocol:'https:', agent:false,
      path:'/api/' + endpoint + (search ? '?' + search : ''), headers,
      rejectUnauthorized:true, minVersion:'TLSv1.2', signal:AbortSignal.timeout(15000),
    }, res => {
      const chunks=[];
      let count=0;
      res.on('data', piece => {
        count+=piece.length;
        if (count > 2_000_000) { res.destroy(); fail(); return; }
        chunks.push(piece);
      });
      res.on('error',fail);
      res.on('end',() => {
        try { resolve(unpackReply(res.statusCode, Buffer.concat(chunks).toString('utf8'))); }
        catch (e) { reject(e instanceof StandError ? e : new StandError('invalid_response')); }
      });
    });
    req.on('error',fail);
    req.end(body);
  });
}

// Starts are serialized per subscriber, including failed requests. Never retry a POST.
export function pace(send, interval = 2100, now = () => performance.now(), wait = delay) {
  let tail = Promise.resolve(), earliest=0, queued=0;
  return (...args) => {
    if (queued >= 12) return Promise.reject(new StandError('busy'));
    queued++;
    const task = tail.then(async () => {
      const ms = earliest-now();
      if (ms>0) await wait(Math.ceil(ms));
      try { return await send(...args); }
      finally { earliest=now()+interval; queued--; }
    });
    tail=task.catch(()=>{});
    return task;
  };
}
export function myDocRequest(token) {
  requireValue(typeof token==='string' && /^[\x21-\x7E]{10,2048}$/.test(token),'configuration');
  return pace((method,endpoint,params,body) => requestJson(token,method,endpoint,params,body));
}

export function startsInWindows(day, windows, duration, now = Date.now()) {
  if (!validDay(day) || !positive(duration) || duration>86400) return [];
  const out=new Set();
  const date=localTime(now);
  const step=Math.ceil(duration/60)*60;
  for (const win of asArray(windows)) {
    const { from, to } = win;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from<0 || to>86400 || to<=from) continue;
    for (let t=Math.ceil(from/60)*60; t+duration<=to; t+=step) {
      const time=clock(t);
      if (day+'T'+time+':00'>date) out.add(time);
    }
  }
  return [...out].sort();
}

export function makeCatalog(request, now=Date.now) {
  const cache=new Map();
  const ttl=75000;
  async function read(key, force, fn) {
    const old=cache.get(key);
    if (old && (old.running || (!force && old.until>now()))) return old.value;
    const record={running:true,value:Promise.resolve().then(fn)};
    cache.set(key,record);
    try {
      const value=await record.value;
      record.running=false;
      record.until=now()+ttl;
      return value;
    } catch(e){ if(cache.get(key)===record)cache.delete(key); throw e; }
  }
  const branches=(force=false)=>read('b',force,async()=>{
    const result=[];
    for(let page=1;page<=12;page++){
      const r=await request('GET','branches',{page,limit:50});
      for (const b of asArray(r.Data)) if (positive(b.id) && !result.some(x=>x.id===b.id)) {
        result.push({id:b.id,name:label(b.name,label(b.short_name,'Филиал '+b.id))});
      }
      if (!r.Pagination || page>=Number(r.Pagination.TotalPages) || r.Data.length===0) break;
      requireValue(page<12,'too_many');
    }
    return result;
  });
  async function services(branch,force=false) {
    requireValue(positive(branch) && (await branches()).some(b=>b.id===branch),'access');
    return read('s/'+branch,force,async()=>{
      const {Data}=await request('GET','bookingservices',{branch_id:branch});
      const rows=Array.isArray(Data)&&Data.length===0?[]:asArray(Data?.services);
      return rows.filter(s=>s.branch_id===branch && positive(s.id) && Number(s.isonline)===1 &&
        Number(s.status)===1 && positive(s.slots_count))
        .map(s=>({id:s.id,name:label(s.name,'Услуга '+s.id),price:money(s.minCost??s.cost),maxPrice:money(s.maxCost??s.cost),
          duration:positive(s.duration)?s.duration:0,windows:s.slots_count,firstDate:validDay(s.first_date)?s.first_date:null}));
    });
  }
  async function staff(branch,service,force=false) {
    requireValue(positive(service) && (await services(branch)).some(s=>s.id===service),'access');
    return read('d/'+branch+'/'+service,force,async()=>{
      const {Data}=await request('GET','bookingstaff',{branch_id:branch,service_ids:String(service)});
      return asArray(Data).filter(d=>positive(d.id)).map(d=>({
        id:d.id,name:label(d.fullname,'Специалист '+d.id),position:label(d.position,'Специалист'),
        duration:positive(d.duration)?d.duration:0,price:money(d.cost),
      }));
    });
  }
  async function schedule(branch,service,doctor,day) {
    requireValue(positive(doctor) && (day===undefined||validDay(day)),'invalid');
    const person=(await staff(branch,service)).find(d=>d.id===doctor);
    requireValue(person,'access');
    const item=(await services(branch)).find(s=>s.id===service);
    requireValue(item,'access');
    const params={branch_id:branch,service_ids:String(service),staff_id:doctor,...(day?{datetime:day}:{})};
    const {Data:d}=await request('GET','bookingavailability',params);
    requireValue(d && d.master_id===doctor && Array.isArray(d.service_ids) && d.service_ids.length===1 && Number(d.service_ids[0])===service);
    requireValue(!day || !d.date || day===d.date);
    const date=d.date===null?null:(validDay(d.date)?d.date:null);
    const stamp=now();
    const dates=[...new Set(asArray(d.available_dates).filter(x=>validDay(x) && x>=localTime(stamp).slice(0,10)))].sort();
    const duration=Math.max(person.duration||item.duration,positive(d.min_duration)?d.min_duration:0);
    return {branch,service,doctor,date,dates,duration,price:person.price??item.price,
      times:date && dates.includes(date)?startsInWindows(date,d.slots,duration,stamp):[],checked:localTime(stamp)};
  }
  return { branches, services, staff, schedule };
}
