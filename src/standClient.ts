import { getRandomBytesAsync } from 'expo-crypto';
import { bytesToHex } from '@noble/ciphers/utils';
import { openPacket, seal, standPort, type Pair, type StandQuery } from './standWire';

export type Site = {id:number; name:string};
export type Service = Site & {price:number|null;maxPrice:number|null;duration:number;windows:number;firstDate:string|null};
export type Doctor = Site & {price:number|null;duration:number;position:string};
export type Calendar = {branch:number; service:number; doctor:number; date:string|null; dates:string[];
  duration:number; price:number|null; times:string[]; checked:string};
export type Report = {created:boolean;active:boolean;cancelled:boolean;archived:boolean;absent:boolean;released:boolean};
export type Status = {state:string;report?:Report};
export type ResultMap = {
  branches:{items:Site[];trialBranch:number|null};
  services:Service[]; staff:Doctor[]; times:Calendar; trial:Report; status:Status;
};

const messages:Record<string,string>={
  access:'Стенд не дал доступ к выбранным данным. Проверьте код и выбранный филиал.',
  rejected:'MyDoc не принял запрос. Данные на экране могли измениться.',
  network:'Нет ответа от MyDoc. Проверьте интернет на компьютере.',
  missing:'Запись на стенде больше не найдена.',
  expired:'Проверьте часы телефона и компьютера. Отсканируйте действующий QR-код.',
  invalid_response:'Ответ MyDoc не прошёл проверку. Обновите данные.',
  busy:'Стенд занят. Подождите несколько секунд и повторите проверку.',
  slot_taken:'Время уже занято. Обновите расписание и выберите другое окно.',
  day_in_use:'У тестового пациента в этот день уже есть визит.',
  uncertain:'Не удалось подтвердить создание. Повторная отправка отключена. Проверьте журнал MyDoc.',
  journal_unverified:'Отмена подтверждена. Не удалось завершить сверку журнала.',
  cancel_unverified:'Нужно проверить отмену на компьютере и в журнале MyDoc. Не отправляйте запрос повторно.',
  already_used:'Разрешение на контрольную запись уже использовано.',
  patient_unverified:'Тестовая карточка пациента не подтверждена.',
};
const offline='Проверьте, что телефон и компьютер в одной сети, а на компьютере открыт сервер расписания. При смене сети используйте Expo Go.';
const reconnect='Код не подходит или сервер перезапущен. Сканируйте QR из окна расписания MyDoc.';

export async function askStand<Q extends StandQuery>(pair:Pair, query:Q):Promise<ResultMap[Q['action']]> {
  const nonce=await getRandomBytesAsync(24);
  const body=seal(pair,'in',nonce,{at:Date.now(),query});
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),query.action==='trial'?130000:46000);
  let reply:{rid?:string;error?:string;data?:ResultMap[Q['action']]};
  try {
    const res=await fetch('http://'+pair.ip+':'+standPort+'/catalog',{
      method:'POST',headers:{'Content-Type':'text/plain'},body,credentials:'omit',redirect:'error',signal:controller.signal,
    });
    if (res.status===429)throw new Error(messages.busy);
    if (!res.ok)throw new Error(reconnect);
    try {
      reply=openPacket(pair,'out',await res.text()) as typeof reply;
      if(reply?.rid!==bytesToHex(nonce))throw Error();
    } catch { throw new Error(reconnect); }
  } catch(e) {
    if(query.action==='trial')throw new Error(messages.uncertain);
    throw new Error(e instanceof Error && [messages.busy,reconnect].includes(e.message)?e.message:offline);
  } finally {
    clearTimeout(timer);
  }
  if(reply.error || !reply.data) throw new Error(messages[reply.error??'']??'Стенд не смог обработать запрос. Обновите данные.');
  return reply.data;
}
