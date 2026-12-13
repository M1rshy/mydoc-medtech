import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Animated, Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator, type NativeStackNavigationProp, type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { PlayfairDisplay_700Bold_Italic } from '@expo-google-fonts/playfair-display/700Bold_Italic';
import { Feather } from '@react-native-vector-icons/feather';
import { AccessScreen } from './src/AccessScreen';
import { Booking } from './src/Booking';
import type { BookingPreset, ClinicScope } from './src/bookingCatalog';
import { doctorRecords, patientRecords } from './src/clinicRecords';
import { DemoWorkspaceProvider, useDemoWorkspace } from './src/DemoWorkspace';
import { DoctorSchedule, ProtocolEditor } from './src/Doctor';
import { LiveSchedule } from './src/LiveSchedule';
import { RestoreWorkspace, SaveNotice } from './src/StorageNotice';
import { Help, type HelpDestination } from './src/Help';
import { ClinicWalletView, FilterChoices, RecordDetails } from './src/MedicalRecords';
import { MotionProvider, MotionSection, useReducedMotion } from './src/Motion';
import { ConclusionDetails, PatientProfile, PatientRecord, PatientVisits } from './src/Patient';
import { PatientHome } from './src/PatientHome';
import { Portrait } from './src/Portrait';
import { PatientUpdates } from './src/PatientUpdates';
import { ScheduleInbox } from './src/ScheduleInbox';
import { SwipeTabs } from './src/SwipeTabs';
import { VisitCard } from './src/VisitCard';
import {
  bookSlot, cancelVisit, clinicOf, demoPatientName, doctorBranches, doctorFor, doctorPatientHistory, doctors, doctorVisits, markPatientUpdatesRead, patientVisits, rescheduleVisit, saveProtocol, startVisit,
  markScheduleRead, scheduleUpdates, toggleFavorite, updateContact, type BranchId, type Mutation, type Role,
} from './src/demo';
import { color, font } from './src/theme';
import { ActionButton, EmptyState, RoleTabs, Segment, Tag, typography } from './src/ui';

type PatientTab = 'home' | 'visits' | 'record' | 'profile';
type Notice = { text: string; error?: boolean };
type RecordViewer = { role: 'patient' } | { role: 'doctor'; branchId: BranchId; visitId: string };
type Routes = {
  Access: undefined;
  Patient: { tab?: PatientTab; notice?: Notice; scope?: ClinicScope } | undefined;
  Doctor: undefined;
  Stand: undefined;
  Booking: { visitId?: string; preset?: BookingPreset } | undefined;
  CancelVisit: { visitId: string };
  Result: { visitId: string };
  RecordFile: { recordId: string; viewer: RecordViewer };
  Finance: { branch?: BranchId } | undefined;
  PatientUpdates: undefined;
  DoctorUpdates: undefined;
  Help: undefined;
  Protocol: { visitId: string; branchId: BranchId };
};
type FrameNavigation = Pick<NativeStackNavigationProp<Routes>, 'push'>;
type ScreenProps<Screen extends keyof Routes> = NativeStackScreenProps<Routes, Screen>;
type Scroll = ComponentRef<typeof ScrollView>;

const icon = require('./assets/icon.png');
const Stack = createNativeStackNavigator<Routes>();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: color.background, primary: color.accent } };
const patientTabs = [
  { key: 'home', label: 'Главная', icon: 'home' },
  { key: 'visits', label: 'Приёмы', icon: 'calendar' },
  { key: 'record', label: 'Медкарта', icon: 'folder' },
  { key: 'profile', label: 'Профиль', icon: 'user' },
] as const;

export default function App() {
  const [loaded, fontError] = useFonts({ Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold, PlayfairDisplay_700Bold_Italic });
  if (!loaded && !fontError) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.loading}>
          <Image source={icon} style={styles.loadingIcon} accessible={false} />
          <ActivityIndicator color={color.accent} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <MotionProvider>
        <DemoWorkspaceProvider>
          <Navigator />
        </DemoWorkspaceProvider>
      </MotionProvider>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const reduced = useReducedMotion();
  const { ready, session, mode } = useDemoWorkspace();
  if (mode === 'unavailable' || mode === 'damaged') return <RestoreWorkspace />;
  if (!ready) {
    return (
      <SafeAreaView style={styles.loading}>
        <Image source={icon} style={styles.loadingIcon} accessible={false} />
        <ActivityIndicator color={color.accent} />
        <Text style={typography.muted} accessibilityLiveRegion="polite">Загружаем кабинет</Text>
      </SafeAreaView>
    );
  }

  return (
    <NavigationContainer theme={theme} documentTitle={{ formatter: options => options?.title ? options.title + ' · MyDoc' : 'MyDoc' }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: styles.safe,
          animation: reduced ? 'none' : 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        {session ? (
          <Stack.Group navigationKey={session.role === 'doctor' ? 'doctor:' + session.doctorId : 'patient'}>
            {session.role === 'patient' ? (
              <>
                <Stack.Screen name="Patient" component={PatientScreen} options={{ title: 'Кабинет пациента' }} />
                <Stack.Screen name="Stand" component={StandScreen} options={{ title: 'Расписание MyDoc',gestureEnabled:false }} />
                <Stack.Screen name="Booking" component={BookingScreen} options={{ title: 'Запись на приём' }} />
                <Stack.Screen name="CancelVisit" component={CancelScreen} options={{ title: 'Отмена записи' }} />
                <Stack.Screen name="Result" component={ResultScreen} options={{ title: 'Заключение врача' }} />
                <Stack.Screen name="Finance" component={FinanceScreen} options={{ title: 'Платежи и бонусы' }} />
                <Stack.Screen name="PatientUpdates" component={PatientUpdatesScreen} options={{ title: 'Уведомления' }} />
              </>
            ) : (
              <>
                <Stack.Screen name="Doctor" component={DoctorScreen} options={{ title: 'Расписание врача' }} />
                <Stack.Screen name="DoctorUpdates" component={DoctorUpdatesScreen} options={{ title: 'Изменения расписания' }} />
                <Stack.Screen name="Protocol" component={ProtocolScreen} options={{ title: 'Протокол приёма' }} />
              </>
            )}
            <Stack.Screen name="RecordFile" component={RecordFileScreen} options={{ title: 'Документ медкарты' }} />
            <Stack.Screen name="Help" component={HelpScreen} options={{ title: 'Помощь' }} />
          </Stack.Group>
        ) : (
          <Stack.Screen name="Access" component={AccessScreen} options={{ title: 'Вход' }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function PatientScreen({ route, navigation }: ScreenProps<'Patient'>) {
  const workspace = useDemoWorkspace();
  const scrolls = useRef<Partial<Record<PatientTab, Scroll | null>>>({});
  const tab = route.params?.tab ?? 'home';
  const index = patientTabs.findIndex(item => item.key === tab);
  const position = useRef(new Animated.Value(index)).current;
  const scope = route.params?.scope ?? 'all';
  const reduced = useReducedMotion();
  const setScope = (next: ClinicScope) => navigation.setParams({ scope: next, notice: undefined });
  const filter = { scope, setScope };
  const visits = patientVisits(workspace.data);
  useLayoutEffect(() => {
    if (!route.params?.notice) return;
    const frame = requestAnimationFrame(() => scrolls.current[tab]?.scrollTo({ y: 0, animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [tab, route.params?.notice]);

  useLayoutEffect(() => {
    for (const ref of Object.values(scrolls.current)) ref?.scrollTo({ y: 0, animated: false });
  }, [scope]);

  const book = (preset?: BookingPreset) => navigation.push('Booking', preset ? { preset } : undefined);
  const reschedule = (visitId: string) => navigation.push('Booking', { visitId });

  function choose(next: PatientTab) {
    Keyboard.dismiss();
    if (next === tab) scrolls.current[tab]?.scrollTo({ y: 0, animated: !reduced });
    else navigation.setParams({ tab: next, notice: undefined });
  }

  return (
    <Frame
      role="patient"
      navigation={navigation}
      paged
      footer={<PatientTabBar selected={tab} choose={choose} position={position} />}
      updates={{
        open: () => navigation.push('PatientUpdates'),
        unread: workspace.data.patientUpdates.filter(update => !update.read).length,
      }}
    >
      <SwipeTabs index={index} position={position} select={next => choose(patientTabs[next].key)}>
        {patientTabs.map(({ key }) => (
          <ScrollView
            key={key}
            automaticallyAdjustKeyboardInsets
            ref={node => { scrolls.current[key] = node; }}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollsToTop={tab === key}
            directionalLockEnabled
          >
            <View style={styles.main}>
              <SaveNotice />
              {key === tab && route.params?.notice && (
                <Text accessibilityLiveRegion="polite" style={[styles.feedback, route.params.notice.error && styles.error]}>
                  {route.params.notice.text}
                </Text>
              )}
              {key === 'home' && (
                <PatientHome
                  {...filter}
                  data={workspace.data}
                  visits={visits}
                  start={book}
                  openStand={()=>navigation.push('Stand')}
                  connected={!!workspace.pair}
                  favorite={doctorId => workspace.run(data => toggleFavorite(data, workspace.session, doctorId))}
                  showVisits={() => choose('visits')}
                  showRecord={visitId => navigation.push('Result', { visitId })}
                  reschedule={reschedule}
                />
              )}
              {key === 'visits' && (
                <PatientVisits
                  {...filter}
                  visits={visits}
                  start={branchId => book({ branchId })}
                  repeat={doctorId => book({ doctorId })}
                  reschedule={reschedule}
                  cancel={visitId => navigation.push('CancelVisit', { visitId })}
                  showResult={visitId => navigation.push('Result', { visitId })}
                />
              )}
              {key === 'record' && (
                <PatientRecord
                  {...filter}
                  visits={visits}
                  open={visitId => navigation.push('Result', { visitId })}
                  openRecord={recordId => navigation.push('RecordFile', { recordId, viewer: { role: 'patient' } })}
                />
              )}
              {key === 'profile' && (
                <PatientProfile
                  contactEmail={workspace.data.contactEmail}
                  save={email => {
                    const result = workspace.run(data => updateContact(data, email));
                    return result.ok ? undefined : result.message;
                  }}
                  reset={() => { workspace.reset(); setScope('all'); }}
                  openFinance={() => navigation.push('Finance', { branch: scope === 'all' ? undefined : scope })}
                />
              )}
            </View>
          </ScrollView>
        ))}
      </SwipeTabs>
    </Frame>
  );
}

function DoctorScreen({ navigation }: ScreenProps<'Doctor'>) {
  const { data, session, changeBranch } = useDemoWorkspace();
  const assigned = doctorBranches(session);
  const doctor = session?.role === 'doctor' ? doctors.find(item => item.id === session.doctorId) : undefined;
  if (!doctor) return null;
  const branchId = doctor.branchId;
  const changes = scheduleUpdates(data, session);
  return (
    <Frame
      role="doctor"
      navigation={navigation}
      updates={{
        open: () => navigation.push('DoctorUpdates'),
        unread: changes.filter(item => !item.read).length,
      }}
    >
      {assigned.length > 1 && (
        <FilterChoices
          label="Мои клиники"
          options={assigned.map(item => ({ value: item.id, label: clinicOf(item.id).title }))}
          selected={branchId}
          choose={changeBranch}
        />
      )}
      <DoctorSchedule
        doctor={doctor}
        visits={doctorVisits(data, session, branchId)}
        branchId={branchId}
        open={visitId => navigation.push('Protocol', { branchId, visitId })}
      />
    </Frame>
  );
}

function DoctorUpdatesScreen({ navigation }: ScreenProps<'DoctorUpdates'>) {
  const { data, session, run } = useDemoWorkspace();
  if (session?.role !== 'doctor') return null;
  const doctor = doctors.find(item => item.id === session.doctorId);
  if (!doctor) return null;
  const markRead = (id?: number) => run(current => markScheduleRead(current, session, id));
  return (
    <Frame role="doctor" navigation={navigation} detail={{ title: 'Уведомления', back: navigation.goBack }}>
      <ScheduleInbox
        changes={scheduleUpdates(data, session)}
        markRead={markRead}
        open={change => {
          if (!change.read) markRead(change.id);
          navigation.push('Protocol', { branchId: doctor.branchId, visitId: change.visit.id });
        }}
        back={navigation.goBack}
      />
    </Frame>
  );
}

function StandScreen({navigation}:ScreenProps<'Stand'>){
  const {pair,setPair}=useDemoWorkspace();
  const scroll=useRef<Scroll>(null);
  const back=useRef<()=>void>(navigation.goBack);
  return (
    <Frame role="patient" navigation={navigation} scroll={scroll} showHelp={false}
      detail={{title:'Расписание MyDoc',back:()=>back.current()}}>
      <LiveSchedule pair={pair} setPair={setPair} close={navigation.goBack} setBack={f=>{back.current=f;}}
        top={()=>requestAnimationFrame(()=>scroll.current?.scrollTo({y:0,animated:false}))}/>
    </Frame>
  );
}

function BookingScreen({ route, navigation }: ScreenProps<'Booking'>) {
  const { data, run } = useDemoWorkspace();
  const reduced = useReducedMotion();
  const scroll = useRef<Scroll>(null);
  const [notice, setNotice] = useState<Notice>();
  const back = useRef<() => void>(navigation.goBack);
  const visitId = route.params?.visitId;
  const existing = patientVisits(data).find(visit => visit.id === visitId && visit.phase === 'scheduled');

  function confirm(slotId: string) {
    const result = run(current => visitId ? rescheduleVisit(current, 'patient', visitId, slotId) : bookSlot(current, 'patient', slotId));
    if (!result.ok) {
      setNotice({ text: result.message, error: true });
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
      return;
    }
    const recorded = result.data.visits.find(item => item.slot.id === slotId && item.phase === 'scheduled');
    const previous = navigation.getState().routes.find(item => item.name === 'Patient');
    const priorScope = previous?.params && 'scope' in previous.params ? previous.params.scope : undefined;
    navigation.popTo('Patient', {
      tab: 'visits',
      scope: priorScope && priorScope !== 'all' && recorded ? doctorFor(recorded.slot).branchId : 'all',
      notice: { text: visitId ? 'Приём перенесён. Новое время в списке визитов.' : 'Демозапись подтверждена.' },
    });
  }

  return (
    <Frame role="patient" navigation={navigation} notice={notice} scroll={scroll} detail={{ title: visitId ? 'Перенос приёма' : 'Запись на приём', back: () => back.current() }}>
      {visitId && !existing ? (
        <Unavailable title="Перенос недоступен" detail="Перенести можно запланированный визит." back={navigation.goBack} />
      ) : (
        <Booking
          data={data}
          existingVisit={existing}
          preset={route.params?.preset}
          cancel={navigation.goBack}
          backRef={back}
          confirm={confirm}
          scrollToTop={() => scroll.current?.scrollTo({ y: 0, animated: false })}
        />
      )}
    </Frame>
  );
}

function CancelScreen({ route, navigation }: ScreenProps<'CancelVisit'>) {
  const { data, run } = useDemoWorkspace();
  const [notice, setNotice] = useState<Notice>();
  const { visitId } = route.params;
  const visit = patientVisits(data).find(candidate => candidate.id === visitId && candidate.phase === 'scheduled');
  return (
    <Frame role="patient" navigation={navigation} notice={notice} detail={{ title: 'Отмена записи', back: navigation.goBack }}>
      {visit ? (
        <>
          <Text style={typography.title} accessibilityRole="header">Отмена записи</Text>
          <VisitCard visit={visit} />
          <Text style={typography.body}>После отмены время снова станет доступно для записи.</Text>
          <ActionButton
            label="Подтвердить отмену"
            variant="danger"
            onPress={() => {
              const result = run(current => cancelVisit(current, 'patient', visitId));
              if (!result.ok) {
                setNotice({ text: result.message, error: true });
                return;
              }
              navigation.popTo('Patient', { tab: 'visits', notice: { text: 'Запись отменена.' } }, { merge: true });
            }}
          />
          <ActionButton label="Оставить запись" variant="secondary" onPress={navigation.goBack} />
        </>
      ) : (
        <Unavailable title="Отмена недоступна" detail="Проверьте актуальный статус визита." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function ResultScreen({ route, navigation }: ScreenProps<'Result'>) {
  const { data } = useDemoWorkspace();
  const visit = patientVisits(data).find(item => item.id === route.params.visitId);
  return (
    <Frame role="patient" navigation={navigation} detail={{ title: 'Заключение', back: navigation.goBack }}>
      {visit?.protocol?.status === 'published' ? (
        <ConclusionDetails visit={visit} protocol={visit.protocol} back={navigation.goBack}
          openRecord={recordId=>navigation.push('RecordFile',{recordId,viewer:{role:'patient'}})} />
      ) : (
        <Unavailable title="Заключение недоступно" detail="Готовые заключения появляются в медкарте после публикации." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function RecordFileScreen({ route, navigation }: ScreenProps<'RecordFile'>) {
  const { data, session } = useDemoWorkspace();
  const { recordId, viewer } = route.params;
  if (!session) return null;
  const records = session.role === viewer.role
    ? viewer.role === 'patient' ? patientRecords('all') : doctorRecords(data, session, viewer.branchId, viewer.visitId)
    : [];
  const record = records.find(item => item.id === recordId);

  return (
    <Frame role={session.role} navigation={navigation} detail={{ title: 'Медкарта', back: navigation.goBack }}>
      {record ? (
        <RecordDetails record={record} back={navigation.goBack} />
      ) : (
        <Unavailable title="Файл недоступен" detail="Проверьте выбранный филиал и статус приёма." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function FinanceScreen({ route, navigation }: ScreenProps<'Finance'>) {
  return (
    <Frame role="patient" navigation={navigation} detail={{ title: 'Платежи и бонусы', back: navigation.goBack }}>
      <ClinicWalletView initial={route.params?.branch} back={navigation.goBack} />
    </Frame>
  );
}

function PatientUpdatesScreen({ navigation }: ScreenProps<'PatientUpdates'>) {
  const { data, run } = useDemoWorkspace();
  return (
    <Frame role="patient" navigation={navigation} detail={{ title: 'Уведомления', back: navigation.goBack }}>
      <PatientUpdates
        updates={data.patientUpdates}
        markAllRead={() => run(current => markPatientUpdatesRead(current, 'patient'))}
        open={update => {
          if (!update.read) run(current => markPatientUpdatesRead(current, 'patient', update.id));
          if (update.kind === 'published') {
            navigation.push('Result', { visitId: update.visitId });
          } else {
            navigation.popTo('Patient', { tab: 'visits', scope: doctorFor(update.slot).branchId });
          }
        }}
        back={navigation.goBack}
      />
    </Frame>
  );
}

function HelpScreen({ navigation }: ScreenProps<'Help'>) {
  const { session } = useDemoWorkspace();
  if (!session) return null;
  const { role } = session;

  function open(target: HelpDestination) {
    if (target === 'schedule') {
      navigation.popTo('Doctor');
    } else if (target === 'finance') {
      if (navigation.getState().routes.some(item => item.name === 'Finance')) {
        navigation.popTo('Finance');
      } else {
        navigation.replace('Finance');
      }
    } else {
      navigation.popTo('Patient', { tab: target }, { merge: true });
    }
  }

  return (
    <Frame role={role} navigation={navigation} showHelp={false} detail={{ title: 'Помощь', back: navigation.goBack }}>
      <Help role={role} open={open} back={navigation.goBack} />
    </Frame>
  );
}

function ProtocolScreen({ route, navigation }: ScreenProps<'Protocol'>) {
  const { data, run, session } = useDemoWorkspace();
  const [notice, setNotice] = useState<Notice>();
  const reportScroll = useRef<Scroll>(null);
  const reduced = useReducedMotion();
  const { branchId, visitId } = route.params;
  const visit = doctorVisits(data, session, branchId).find(candidate => candidate.id === visitId && candidate.phase !== 'cancelled');

  function report(result: Mutation, text: string) {
    setNotice(result.ok ? { text } : { text: result.message, error: true });
    if (!result.ok || result.data.visits.find(item => item.id === visitId)?.phase === 'completed') {
      reportScroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  return (
    <Frame role="doctor" navigation={navigation} scroll={reportScroll} notice={notice} detail={{ title: 'Протокол приёма', back: navigation.goBack }}>
      {visit ? (
        <ProtocolEditor
          key={visit.id}
          visit={visit}
          history={doctorPatientHistory(data, session, branchId, visitId)}
          records={doctorRecords(data, session, branchId, visitId)}
          openRecord={recordId => navigation.push('RecordFile', { recordId, viewer: { role: 'doctor', branchId, visitId } })}
          back={() => navigation.popTo('Doctor')}
          start={() => report(run(current => startVisit(current, session, branchId, visitId)), 'Приём начат.')}
          focusReport={() => {
            setNotice(undefined);
            requestAnimationFrame(() => reportScroll.current?.scrollTo({ y: 0, animated: !reduced }));
          }}
          autoSave={fields => {
            const draft = run(current => saveProtocol(current, session, branchId, visitId, fields, 'draft'));
            if (!draft.ok) setNotice({ text: draft.message, error: true });
          }}
          save={(fields, status) => report(
            run(current => saveProtocol(current, session, branchId, visitId, fields, status)),
            status === 'draft' ? 'Черновик сохранён.' : 'Заключение опубликовано в медкарте пациента.',
          )}
        />
      ) : (
        <Unavailable title="Приём недоступен" detail="Вернитесь к расписанию выбранного филиала." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function Frame({
  role,
  navigation,
  notice,
  scroll,
  footer,
  updates,
  detail,
  paged = false,
  showHelp = true,
  children,
}: {
  role: Role;
  navigation: FrameNavigation;
  notice?: Notice;
  scroll?: Ref<Scroll>;
  footer?: ReactNode;
  updates?: { open: () => void; unread: number };
  detail?: { title: string; back: () => void };
  paged?: boolean;
  showHelp?: boolean;
  children: ReactNode;
}) {
  const { session, signOut } = useDemoWorkspace();
  if (session?.role !== role) return null;
  const doctor = session.role === 'doctor' ? doctors.find(item => item.id === session.doctorId) : undefined;
  const personName = doctor?.name ?? demoPatientName;

  return (
    <SafeAreaView style={styles.safe}>
      <LinearGradient colors={[color.surface, color.background, color.surface]} style={styles.background} />
      <View style={styles.headerBar}>
        <View style={styles.header}>
          {detail ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Назад"
                onPress={detail.back}
                style={({ pressed }) => [styles.headerButton, pressed && styles.segmentPressed]}
              >
                <Feather name="arrow-left" size={20} color={color.accent} accessible={false} />
              </Pressable>
              <Text style={styles.headerTitle} numberOfLines={2}>{detail.title}</Text>
            </>
          ) : (
            <View style={styles.identity}>
              <Portrait id={doctor?.id ?? 'patient'} name={personName} style={styles.headerPortrait} />
              <View style={styles.identityCopy}>
                <Text style={typography.small}>{role === 'patient' ? 'Добро пожаловать' : 'Кабинет врача'}</Text>
                <Text style={typography.label} numberOfLines={1}>{personName}</Text>
              </View>
            </View>
          )}
          <View style={styles.headerActions}>
            <Tag tone="amber">Демо</Tag>
            {updates && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={updates.unread ? 'Уведомления. Непрочитанных: ' + updates.unread : 'Уведомления'}
                onPress={updates.open}
                style={({ pressed }) => [styles.headerButton, pressed && styles.segmentPressed]}
              >
                <Feather name="bell" size={20} color={color.accent} accessible={false} />
                {updates.unread > 0 && <View style={styles.unreadDot} />}
              </Pressable>
            )}
            {showHelp && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Помощь"
                onPress={() => navigation.push('Help')}
                style={({ pressed }) => [styles.headerButton, pressed && styles.segmentPressed]}
              >
                <Feather name="help-circle" size={21} color={color.accent} accessible={false} />
              </Pressable>
            )}
          </View>
        </View>
        {!detail && (
          <View style={styles.roleBar}>
            <RoleTabs role={role} choose={next => { if (role !== next) signOut(next); }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={role === 'doctor' ? 'Сменить врача' : 'Выйти из кабинета'}
              onPress={() => signOut(role)}
              style={({ pressed }) => [styles.exit, pressed && styles.segmentPressed]}
            >
              <Feather name="log-out" size={15} color={color.accent} accessible={false} />
              <Text style={typography.small}>{role === 'doctor' ? 'Сменить врача' : 'Выйти'}</Text>
            </Pressable>
          </View>
        )}
      </View>
      {paged ? children : (
      <ScrollView automaticallyAdjustKeyboardInsets ref={scroll} style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <MotionSection style={styles.main} animate={Platform.OS === 'web'}>
          <SaveNotice />
          {notice && (
            <Text accessibilityLiveRegion="polite" style={[styles.feedback, notice.error && styles.error]}>
              {notice.text}
            </Text>
          )}
          {children}
        </MotionSection>
      </ScrollView>
      )}
      {footer}
    </SafeAreaView>
  );
}

function Unavailable({ title, detail, back }: { title: string; detail: string; back: () => void }) {
  return (
    <>
      <EmptyState title={title} detail={detail} />
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

function PatientTabBar({ selected, choose, position }: { selected: PatientTab; choose: (tab: PatientTab) => void; position: Animated.Value }) {
  const [width, setWidth] = useState(0);
  const tabWidth = width / patientTabs.length;
  const translateX = position.interpolate({ inputRange: [0, patientTabs.length - 1], outputRange: [0, tabWidth * (patientTabs.length - 1)], extrapolate: 'clamp' });

  return (
    <View style={styles.tabBar}>
      <View style={styles.tabs}>
        <View style={styles.tabItems} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
          {tabWidth > 4 && (
            <Animated.View
              style={[styles.tabIndicator, { width: tabWidth - 4, transform: [{ translateX }] }]}
            />
          )}
          {patientTabs.map(tab => (
            <Segment
              key={tab.key}
              label={tab.label}
              icon={tab.icon}
              selected={tab.key === selected}
              onPress={() => choose(tab.key)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.surface },
  background: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  loading: { flex: 1, backgroundColor: color.background, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingIcon: { width: 68, height: 68, borderRadius: 17 },
  headerBar: { backgroundColor: color.surface, borderBottomWidth: 1, borderBottomColor: color.line },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 7,
    width: '100%', maxWidth: 676, alignSelf: 'center', paddingHorizontal: 16,
    paddingTop: 9, paddingBottom: 6,
  },
  identity: { flexDirection: 'row', gap: 8, alignItems: 'center', flex: 1, minWidth: 0 },
  identityCopy: { flex: 1, minWidth: 0 },
  headerTitle: { flex: 1, color: color.text, fontFamily: font.bold, fontSize: 15, textAlign: 'center' },
  headerPortrait: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: color.line },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerButton: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.surface, borderColor: color.line, borderWidth: 1,
  },
  unreadDot: {
    position: 'absolute', top: 7, right: 8, width: 8, height: 8,
    borderRadius: 4, backgroundColor: color.accent, borderColor: color.background, borderWidth: 1,
  },
  roleBar: {
    width: '100%', maxWidth: 676, alignSelf: 'center', paddingHorizontal: 16,
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    columnGap: 12, rowGap: 5, paddingBottom: 10,
  },
  exit: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 6 },
  segmentPressed: { opacity: 0.76 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 14, paddingTop: 13, paddingBottom: 22, alignItems: 'center' },
  main: { gap: 14, width: '100%', maxWidth: 644 },
  stack: { gap: 14 },
  tabBar: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 6 },
  tabs: {
    alignSelf: 'center', width: '100%', maxWidth: 410, paddingVertical: 4, paddingHorizontal: 3,
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 29,
    boxShadow: '0 7px 22px rgba(117, 73, 87, 0.11)',
  },
  tabItems: { flexDirection: 'row' },
  tabIndicator: {
    position: 'absolute', top: 0, bottom: 0, left: 2, pointerEvents: 'none',
    borderRadius: 21, backgroundColor: color.accentTint,
  },
  feedback: {
    backgroundColor: color.accentTint, color: color.accent, fontSize: 14, lineHeight: 21,
    paddingHorizontal: 13, paddingVertical: 10, borderRadius: 10,
  },
  error: { backgroundColor: color.amberBackground, color: color.danger },
});
