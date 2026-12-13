import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { toQR } from 'toqr';
import { myDocRequest, makeCatalog, requireValue } from './mydoc.mjs';
import { createPair, catalogRouter, bridgeServer } from './server.mjs';
import { createSingleTrial } from './trial.mjs';
import { privateIP, standPort } from '../src/standWire.ts';

function findAddress(){
  const opts=Object.entries(networkInterfaces()).flatMap(([name,rows]) =>
    /vpn|vmware|virtualbox|radmin|wsl|hyper-v|vEthernet|loopback|tunnel|bluetooth|tailscale|zerotier/i.test(name)?[]:
      (rows??[]).filter(x=>x.family==='IPv4'&&!x.internal&&privateIP(x.address)).map(x=>x.address));
  const chosen=process.env.MYDOC_LAN_HOST || opts.find(ip=>ip.startsWith('192.168.')) || opts[0];
  requireValue(opts.includes(chosen),'local_network');
  return chosen;
}

function showTicket(pair) {
  const data='MYDOC1:'+pair.ip+':'+pair.code;
  const matrix=toQR(data,0);
  const n=Math.sqrt(matrix.length);
  const dark=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&matrix[y*n+x]===1;
  const lines=[];
  for(let y=-4;y<n+4;y+=2){
    let line='';
    for(let x=-4;x<n+4;x++)line+=['█','▄','▀',' '][Number(dark(x,y))+2*Number(dark(x,y+1))];
    lines.push(line);
  }
  console.log('\nОткройте «Расписание MyDoc» в приложении и отсканируйте код.\n');
  console.log(lines.join('\n'));
  console.log('\nАдрес компьютера  '+pair.ip+'\nКод подключения  '+pair.code.match(/.{4}/g).join('-'));
  console.log('Доступ действует 2 часа в этой сети. Не публикуйте QR и код подключения.');
  console.log('Для остановки нажмите Ctrl+C.');
}

async function main(){
  const token=process.env.MYDOC_SUBSCRIBER_TOKEN;
  delete process.env.MYDOC_SUBSCRIBER_TOKEN;
  if(!token){console.error('Задайте MYDOC_SUBSCRIBER_TOKEN только в процессе сервера.');process.exitCode=1;return;}
  const pair=createPair(findAddress());
  const request=myDocRequest(token);
  const catalog=makeCatalog(request);
  let trial;
  if(process.argv.includes('--one-test')){
    // This opt-in path must run on a trusted administrator terminal, not on the phone.
    requireValue(process.stdin.isTTY && process.stdout.isTTY,'configuration');
    const identity={branch:Number(process.env.MYDOC_TEST_BRANCH),patient:Number(process.env.MYDOC_TEST_PATIENT),
      phone:process.env.MYDOC_TEST_PHONE,source:Number(process.env.MYDOC_TEST_SOURCE)};
    const prompt=createInterface({input:process.stdin,output:process.stdout});
    const challenge=randomUUID().slice(0,6).toUpperCase();
    console.log('Только для согласованного тестового стенда. Подключённый телефон сможет создать ОДНУ запись и отменить её. Убедитесь, что пациент и его филиал проверены. Возможны уведомления MyDoc.');
    try {
      const answer=await prompt.question('Для разрешения введите '+challenge+' или Enter для отмены. ');
      if(answer!==challenge)return;
    } finally {prompt.close();}
    let spent=false;
    trial=createSingleTrial({request,catalog,identity,claim(){requireValue(!spent,'already_used');spent=true;},
      record({id,status}){
        // Keep the reference available to the operator for manual recovery only.
        if(status==='created') console.log('Создана тестовая запись №'+id+'. Подождите до завершения отмены.');
        else console.log('Отмена подтверждена сервером MyDoc.');
      }});
  }
  const branches=await catalog.branches();
  console.log('Филиалов на стенде MyDoc — '+branches.length+'. '+(trial?'Одна согласованная проверка.':'Режим просмотра. Запись отключена.'));
  const server=bridgeServer(pair,catalogRouter(catalog,trial));
  server.listen(standPort,pair.ip);
  await once(server,'listening');
  showTicket(pair);
  let closing=false;
  const stop=()=>{
    if(closing)return;
    if(['submitting','created','cancelled'].includes(trial?.status().state)){
      console.log('Дожидаюсь результата контрольной записи и отмены.');
      return;
    }
    closing=true;
    server.close();
  };
  const expiry=setTimeout(()=>{
    server.close();
    console.log('Время подключения истекло. Для нового кода перезапустите сервер.');
  },2*60*60*1000);
  expiry.unref();
  process.on('SIGINT',stop);
  process.on('SIGTERM',stop);
  await once(server,'close');
  clearTimeout(expiry);
}
main().catch(e=>{
  console.error(e?.code==='EADDRINUSE'?'Сервер на этом компьютере уже запущен. Откройте его окно с QR-кодом.':
    e?.code==='local_network'?'Подключите компьютер к локальной сети.':
    e?.code==='access'?'MyDoc отклонил доступ к стенду.':
    'Не удалось открыть стенд. Проверьте связь, настройки тестовой среды и повторите запуск.');
  process.exitCode=1;
});
