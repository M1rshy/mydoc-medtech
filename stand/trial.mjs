// A controlled one-off check on an explicitly authorized test clinic.
// A phone never supplies a patient identifier, credentials, journal id, source or country.
import {localTime,positive,requireValue,StandError,validDay} from './mydoc.mjs';

function only(rows,predicate,code) {
  const matches=Array.isArray(rows)?rows.filter(predicate):[];
  requireValue(matches.length===1,code);
  return matches[0];
}
const digits=s=>String(s||'').replace(/\D/g,'');
function apiDay(value) {
  if (validDay(value)) return value;
  return Number.isSafeInteger(Number(value)) && String(value).length===10 ? localTime(Number(value)*1000).slice(0,10) : '';
}
function apiTime(value) {
  if (/^\d\d:\d\d(:\d\d)?$/.test(String(value))) return String(value).slice(0,5);
  if (!Number.isSafeInteger(Number(value))) return '';
  if (String(value).length===10) return localTime(Number(value)*1000).slice(11,16);
  if (Number(value)>=0 && Number(value)<86400) return new Date(Number(value)*1000).toISOString().slice(11,16);
  return '';
}
export function confirmsJournal(rows,receipt,input,active) {
  if (!Array.isArray(rows) || rows.length!==1) return false;
  const j=rows[0];
  return j.id===receipt.id && j.branch_id===input.branch_id && j.patient_id===input.cl_id &&
    j.master_id===input.master_id && Number(j.rec_status)===(active?1:0) &&
    apiDay(j.day)===input.day && apiTime(j.timefrom)===input.time_from &&
    (!active || (Array.isArray(j.details) && j.details.some(d=>String(d.service_id)===input.service_ids && Number(d.detail_status)!==0)));
}

export function createSingleTrial({request,catalog,identity,claim,record=()=>{},now=Date.now}) {
  // Identity must be supplied independently by the trusted host after checking the test account.
  requireValue(positive(identity?.patient) && positive(identity.branch) && /^7\d{10}$/.test(identity.phone) &&
    typeof claim==='function','configuration');
  let state='idle', report;
  const branch=identity.branch;
  const denied=()=>requireValue(state==='idle','already_used');
  async function preflight(selection) {
    denied();
    requireValue(selection.branch===branch && positive(selection.service) && positive(selection.doctor) &&
      validDay(selection.day) && selection.day>=localTime(now()).slice(0,10) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(selection.time),'invalid');
    const {service,doctor,day,time}=selection;
    const {Data:list}=await request('GET','patients',{id:identity.patient,branch_id:branch,limit:2});
    requireValue(Array.isArray(list) && list.length===1,'patient_unverified');
    const patient=only(list,p=>p.id===identity.patient && p.branch_id===branch && digits(p.phone)===identity.phone &&
      Number(p.online_access)===1,'patient_unverified');
    const {Data:places}=await request('GET','countries',{code:'KZ'});
    const country=only(places,c=>c.code==='KZ' && String(c.prefix)==='7' && positive(c.id),'country');
    const {Data:origins}=await request('GET','patientsources',{page:1,limit:50});
    const source=only(origins,s=>positive(s.id) &&
      (positive(identity.source)?s.id===identity.source:/интернет|мобильное приложение|онлайн.?запись|веб.?сайт/iu.test(s.name || '')),'source');
    const existing=await request('GET','journal',{patient_id:patient.id,branch_id:branch,day,rec_status:1});
    requireValue(Array.isArray(existing.Data) && existing.Data.length===0,'day_in_use');
    const schedule=await catalog.schedule(branch,service,doctor,day);
    requireValue(schedule.date===day && schedule.times.includes(time),'slot_taken');
    return {branch_id:branch,master_id:doctor,service_ids:String(service),day,time_from:time,
      country_id:country.id,source:source.id,cl_id:patient.id};
  }
  async function run(selection) {
    const input=await preflight(selection);
    denied();
    state='submitting';
    try {
      await claim(); // The host owns a one-use permit. Consume it BEFORE the only POST.
      const {Data:r}=await request('POST','appointments',{},input);
      requireValue(positive(r?.id) && r.patient_id===input.cl_id && r.master_id===input.master_id &&
        r.day===input.day && apiTime(r.time_from)===input.time_from && r.is_new_patient===false,'unverified_receipt');
      state='created';
      const id=r.id, query={id,branch_id:branch,patient_id:input.cl_id};
      let active=false, cancelled=false, archived=false, released=false, absent=false;
      try {
        record({id,branch,status:'created'});
        const before=await request('GET','journal',{...query,rec_status:1});
        active=confirmsJournal(before.Data,r,input,true);
      } catch {
        // A failed journal read must never leave a successful trial booking active.
        active=false;
      } finally {
        // Delete only the exact new receipt. Never delete by a guessed ID or a journal search.
        const {Data:cancel}=await request('DELETE','appointments/'+id,{branch_id:branch});
        cancelled=cancel?.id===id && Number(cancel.status)===0;
        requireValue(cancelled,'cancel_unverified');
        state='cancelled';
        record({id,branch,status:'cancelled'});
      }
      const after=await request('GET','journal',{...query,rec_status:0});
      archived=confirmsJournal(after.Data,r,input,false);
      const remaining=await request('GET','journal',{...query,rec_status:1});
      absent=Array.isArray(remaining.Data) && remaining.Data.length===0;
      const schedule=await catalog.schedule(branch,selection.service,selection.doctor,selection.day);
      released=schedule.times.includes(input.time_from);
      state='finished';
      report={created:true,active,cancelled,archived,absent,released};
      return report;
    } catch (e) {
      if (state==='submitting')state=['access','slot_taken','rejected'].includes(e.code)?'rejected':'uncertain';
      if (state==='created')throw new StandError('cancel_unverified');
      if (state==='cancelled')throw new StandError('journal_unverified');
      if (state==='uncertain')throw new StandError('uncertain');
      throw e;
    }
  }
  return {branch,preflight,run,status:()=>({state,report})};
}
