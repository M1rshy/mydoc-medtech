import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import { useIsFocused } from '@react-navigation/native';
import { formatDate } from './demo';
import { FeedbackButton, MotionSection } from './Motion';
import { Pairing } from './Pairing';
import { askStand, type Site, type Service, type Doctor, type Calendar, type Report } from './standClient';
import type { Pair } from './standWire';
import { color, font } from './theme';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';

type Stage='sites'|'services'|'staff'|'day'|'check'|'confirm'|'receipt';
const cost=(amount:number|null,max?:number|null)=>amount===null?'Цена не указана':
  amount.toLocaleString('ru-KZ')+(max!=null&&max>amount?'–'+max.toLocaleString('ru-KZ'):'')+' ₸';
const duration=(seconds:number)=>seconds>0?' · '+Math.ceil(seconds/60)+' мин':'';
function Row({title,subtitle,choose}:{title:string;subtitle:string;choose:()=>void}) {
  return <FeedbackButton accessibilityRole="button" accessibilityLabel={title} onPress={choose} style={styles.row}>
    <View style={styles.copy}>
      <Text style={typography.label}>{title}</Text>
      <Text style={typography.small}>{subtitle}</Text>
    </View>
    <Feather name="chevron-right" size={20} color={color.accent} accessible={false}/>
  </FeedbackButton>;
}

export function LiveSchedule({pair,setPair,top,close,setBack}:{
  pair?:Pair; setPair:(p:Pair|undefined)=>void;top:()=>void;close:()=>void;setBack:(fn:()=>void)=>void;
}) {
  const [stage,setStage]=useState<Stage>('sites');
  const [dir,setDir]=useState<-1|1>(1);
  const [sites,setSites]=useState<Site[]>([]);
  const [services,setServices]=useState<Service[]>([]);
  const [staff,setStaff]=useState<Doctor[]>([]);
  const [site,selectSite]=useState<Site>();
  const [service,selectService]=useState<Service>();
  const [doctor,selectDoctor]=useState<Doctor>();
  const [day,setDay]=useState<Calendar>();
  const [time,setTime]=useState('');
  const [verified,setVerified]=useState(false);
  const [trialBranch,setTrialBranch]=useState<number|null>(null);
  const [receipt,setReceipt]=useState<Report>();
  const [filter,setFilter]=useState('');
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [probe,setProbe]=useState(false);
  const ticket=useRef(0);
  const sending=useRef(false);
  const latest=useRef<()=>void>(()=>{});
  const retry=useRef<()=>void>(()=>{});
  const focused=useIsFocused();

  function go(next:Stage,direction:1|-1=1){
    setDir(direction);setError('');setStage(next);top();
  }
  function reset(){
    ticket.current++;
    setBusy('');setError('');setPair(undefined);selectSite(undefined);setSites([]);
    setFilter('');setTrialBranch(null);setReceipt(undefined);setProbe(false);setTime('');go('sites',-1);
  }
  function back(){
    if(sending.current)return;
    ticket.current++;setBusy('');setError('');
    if(!pair||stage==='sites')close();
    else if(stage==='receipt'){go('sites',-1);setProbe(false);setReceipt(undefined);}
    else if(stage==='confirm')go('check',-1);
    else if(stage==='check'){setVerified(false);setTime('');go('day',-1);}
    else if(stage==='day')go('staff',-1);
    else if(stage==='staff')go('services',-1);
    else {setFilter('');go('sites',-1);}
  }
  useEffect(()=>{
    latest.current=back;
    setBack(()=>latest.current());
  });
  useEffect(()=>{
    if(!focused)return;
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{latest.current();return true;});
    return ()=>sub.remove();
  },[focused]);

  async function load<T>(label:string,query:()=>Promise<T>,done:(result:T)=>void){
    const id=++ticket.current;
    setError('');setBusy(label);top();
    retry.current=()=>void load(label,query,done);
    try{
      const result=await query();
      if(ticket.current===id)done(result);
    }catch(e){
      if(ticket.current===id)setError(e instanceof Error?e.message:'Не удалось получить ответ.');
    }finally{if(ticket.current===id)setBusy('');}
  }

  function loadSites(refresh=false){
    if(!pair)return;
    void load('Получаем филиалы',()=>askStand(pair,{action:'branches',refresh}),r=>{
      setSites(r.items);setTrialBranch(r.trialBranch);setFilter('');go('sites');
    });
  }
  useEffect(()=>{
    if(pair)loadSites();
    return ()=>{ticket.current++;};
  },[pair]);

  function loadServices(b:Site,refresh=false){
    if(!pair)return;
    void load('Ищем услуги в филиале',()=>askStand(pair,{action:'services',branch:b.id,refresh}),items=>{
      selectSite(b);setServices(items);setFilter('');go('services');
    });
  }
  function loadStaff(s:Service,refresh=false){
    if(!pair||!site)return;
    void load('Получаем специалистов',()=>askStand(pair,{action:'staff',branch:site.id,service:s.id,refresh}),items=>{
      selectService(s);setStaff(items);go('staff');
    });
  }
  function loadTimes(d:Doctor,selected?:string,check=false){
    if(!pair||!site||!service)return;
    setVerified(false);
    void load(check?'Ещё раз проверяем время':'Ищем свободные окна',()=>askStand(pair,{
      action:'times',branch:site.id,service:service.id,doctor:d.id,day:selected,
    }),r=>{
      selectDoctor(d);setDay(r);
      if(check&&r.times.includes(time)&&selected===r.date){
        setVerified(true);go('check');
      }else{
        setTime('');go('day');
        if(check)setError('Это время больше недоступно. Выберите другое окно.');
      }
    });
  }

  async function submitTrial(){
    if(!pair||!site||!service||!doctor||!day?.date||!time||site.id!==trialBranch||sending.current||probe)return;
    sending.current=true;
    setProbe(true);setTrialBranch(null);setReceipt(undefined);go('receipt');
    setBusy('Проверяем запись и отмену по журналу MyDoc');
    const id=++ticket.current;
    try {
      const report=await askStand(pair,{ action:'trial',branch:site.id,service:service.id,doctor:doctor.id,day:day.date,time });
      if(id===ticket.current)setReceipt(report);
    }catch(e){if(id===ticket.current)setError(e instanceof Error?e.message:'Проверьте журнал MyDoc.');}
    finally {sending.current=false;if(id===ticket.current)setBusy('');}
  }
  function checkStatus(){
    if(!pair)return;
    void load('Проверяем результат без повторной записи',()=>askStand(pair,{action:'status'}),s=>{
      if(s.report)setReceipt(s.report);
      else setError(s.state==='cancelled'?'Отмена подтверждена, проверяем журнал.':s.state==='rejected'?'Стенд отклонил создание записи.':'Проверьте журнал на компьютере. Новая запись не отправлена.');
    });
  }
  const hasTrial=site && trialBranch===site.id;
  const matches=services.filter(s=>filter.toLocaleLowerCase('ru').trim().split(/\s+/).every(w=>s.name.toLocaleLowerCase('ru').includes(w)));
  const verifiedReport=receipt&&Object.values(receipt).every(Boolean);
  const which=stage==='sites'?'Выберите филиал':stage==='services'?'Услуги':stage==='staff'?'Специалисты':stage==='day'?'Дата и время':
    stage==='receipt'?'Результат проверки':stage==='confirm'?'Подтвердите проверку':'Выбранное время';
  return (
    <>
      <View style={styles.line}>
        <Tag tone={pair && sites.length?'green':'neutral'}>Тестовый API MyDoc</Tag>
        {pair && sites.length>0 && <Tag tone="amber">{trialBranch?'Контрольная запись':'Просмотр'}</Tag>}
      </View>
      {!pair ? <Pairing connect={setPair}/> : busy ? (
        <Card>
          <ActivityIndicator color={color.accent}/>
          <Text accessibilityLiveRegion="polite" style={typography.label}>{busy}</Text>
          <Text style={typography.muted}>{sending.current?'Не закрывайте приложение. Проверка может занять около минуты.':'Между запросами к MyDoc проходит минимум две секунды.'}</Text>
        </Card>
      ) : (
        <>
          {!!error && <Card>
            <Text accessibilityRole="alert" style={[typography.body,{color:color.danger}]}>{error}</Text>
            {stage==='receipt'?<ActionButton label="Проверить статус" onPress={checkStatus}/>:
              <ActionButton label="Обновить данные" onPress={()=>retry.current()}/>}
          </Card>}
          {sites.length>0 && <MotionSection key={stage} direction={dir} style={styles.group}>
            <Text accessibilityRole="header" style={typography.title}>{which}</Text>
            {stage==='sites' && <>
              <Text style={typography.muted}>Доступные филиалы тестовой системы. Учебные записи на устройстве отображаются отдельно.</Text>
              {sites.map((b,i)=><Row key={b.id} title={b.name} subtitle={'Филиал '+(i+1)+' · онлайн-услуги'} choose={()=>loadServices(b)}/>)}
              <ActionButton label="Обновить филиалы" variant="secondary" onPress={()=>loadSites(true)}/>
            </>}
            {stage!=='sites' && site && <View style={styles.summary}>
              <Text style={typography.label}>{site.name}</Text>
              {stage!=='services'&&service&&<Text style={typography.muted}>{service.name}</Text>}
              {['day','check','confirm','receipt'].includes(stage)&&doctor&&<Text style={typography.label}>{doctor.name}</Text>}
            </View>}
            {stage==='services' && site && <>
              {services.length>3 && <TextInput placeholder="Поиск услуги" accessibilityLabel="Поиск услуги" value={filter} autoCorrect={false}
                clearButtonMode="while-editing" onChangeText={setFilter} style={styles.input} placeholderTextColor={color.muted}/>}
              {!matches.length && <EmptyState title={services.length?'Ничего не найдено':'Нет доступных услуг'}
                detail={services.length?'Измените название услуги.':'Выберите другой филиал или обновите список.'}/>}
              {matches.map(s=><Row key={s.id} title={s.name} subtitle={cost(s.price,s.maxPrice)+duration(s.duration)} choose={()=>loadStaff(s)}/>)}
              <ActionButton label="Обновить услуги" variant="secondary" onPress={()=>loadServices(site,true)}/>
            </>}
            {stage==='staff' && service && <>
              {!staff.length && <EmptyState title="Нет свободных специалистов" detail="Вернитесь к выбору услуги или обновите список."/>}
              {staff.map(d=><Row key={d.id} title={d.name} subtitle={d.position+' · '+cost(d.price??service.price)+duration(d.duration||service.duration)}
                choose={()=>loadTimes(d)}/>)}
              <ActionButton label="Обновить специалистов" variant="secondary" onPress={()=>loadStaff(service,true)}/>
            </>}
            {stage==='day' && day && doctor && <>
              <Text style={typography.small}>Время Казахстана · UTC+5 · Обновлено {day.checked.slice(11,16)}</Text>
              <View style={styles.line}>
                {day.dates.map(date=><FeedbackButton key={date} accessibilityRole="button" accessibilityState={{selected:day.date===date}}
                  onPress={()=>loadTimes(doctor,date)} style={[styles.choice,day.date===date&&styles.active]}>
                  <Text style={[typography.label,day.date===date&&styles.white]}>{formatDate(date)}</Text>
                </FeedbackButton>)}
              </View>
              <Text style={typography.subtitle}>Свободное время</Text>
              {!day.times.length && <EmptyState title="На эту дату времени нет" detail="Выберите другой доступный день или обновите расписание."/>}
              <MotionSection key={day.date??'empty'} style={styles.line}>
                {day.times.map(value=><FeedbackButton key={value} accessibilityRole="button" accessibilityLabel={'Начало в '+value} style={styles.slot}
                  onPress={()=>{setVerified(false);setTime(value);go('check');}}>
                  <Text style={[typography.label,{color:color.accent}]}>{value}</Text>
                </FeedbackButton>)}
              </MotionSection>
              <Text style={typography.small}>Варианты рассчитаны по свободным интервалам MyDoc с учётом длительности услуги.</Text>
              <ActionButton label="Обновить расписание" variant="secondary" onPress={()=>loadTimes(doctor,day.date??undefined)}/>
            </>}
            {(stage==='check'||stage==='confirm')&&day?.date&&doctor&&<Card>
              <Text style={typography.subtitle}>{formatDate(day.date)}, {time}</Text>
              <Text style={typography.label}>{cost(day.price)+duration(day.duration)}</Text>
              <Text style={typography.small}>Казахстан · UTC+5</Text>
              {stage==='check' ? <>
                {verified && <Tag>Время свободно на {day.checked.slice(11,19)}</Tag>}
                <Text style={typography.body}>{hasTrial?'Разрешена одна проверка на согласованном стенде.':'В режиме просмотра запись не создаётся. Окно остаётся свободным для других участников.'}</Text>
                <ActionButton label="Проверить доступность" onPress={()=>loadTimes(doctor,day.date??undefined,true)}/>
                {hasTrial && verified && <ActionButton label="К контрольной записи" onPress={()=>go('confirm')}/>}
              </> : <>
                <Text style={typography.body}>Сервер создаст одну запись для согласованной тестовой карточки, сверит журнал и сразу отменит эту же запись. Возможны уведомления тестовой системы.</Text>
                <ActionButton label="Создать, сверить и отменить" disabled={!hasTrial||probe} onPress={()=>void submitTrial()}/>
              </>}
            </Card>}
            {stage==='receipt'&&receipt&&<Card>
              <Text style={typography.subtitle}>{verifiedReport?'Проверка пройдена':'Проверьте журнал на компьютере'}</Text>
              <Text style={typography.body}>{receipt.active?'Запись найдена в журнале.':'Активная запись не подтверждена.'}</Text>
              <Text style={typography.body}>{receipt.cancelled?'MyDoc подтвердил отмену.':'Отмена требует проверки.'}</Text>
              <Text style={typography.body}>{receipt.archived&&receipt.absent?'В активных записях визита нет.':'Статус в журнале требует проверки.'}</Text>
              <Text style={typography.body}>{receipt.released?'Время снова свободно.':'Освобождение времени не подтверждено.'}</Text>
            </Card>}
          </MotionSection>}
          {!error && stage==='sites' && !sites.length && <EmptyState title="Нет доступных филиалов" detail="Проверьте права тестового доступа на компьютере."/>}
          {stage!=='sites'&&<ActionButton label={stage==='receipt'?'К филиалам':'На шаг назад'} variant="secondary" onPress={back}/>}
          <ActionButton label="Отключить стенд" variant="light" onPress={reset}/>
        </>
      )}
    </>
  );
}

const styles=StyleSheet.create({
  line:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:7},
  group:{gap:12},
  summary:{borderLeftColor:color.accent,borderLeftWidth:3,paddingLeft:12,gap:4},
  copy:{flex:1,gap:5},
  row:{paddingHorizontal:15,paddingVertical:13,flexDirection:'row',alignItems:'center',gap:10,
    backgroundColor:color.surface,borderColor:color.line,borderWidth:1,borderRadius:17},
  choice:{minHeight:44,justifyContent:'center',paddingHorizontal:11,borderWidth:1,borderColor:color.line,backgroundColor:color.surface,borderRadius:14},
  slot:{minHeight:44,minWidth:72,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:color.accentTint,borderWidth:1,borderColor:color.rose},
  active:{backgroundColor:color.accent,borderColor:color.accent},
  white:{color:color.white},
  input:{minHeight:48,backgroundColor:color.surface,borderColor:color.line,borderWidth:1,borderRadius:14,paddingHorizontal:14,color:color.text,fontFamily:font.regular,fontSize:16},
});
