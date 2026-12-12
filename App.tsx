import { useRef, useState, type ComponentProps, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { Booking } from './src/Booking';
import type { BookingPreset } from './src/bookingCatalog';
import { doctorRecords, patientRecords } from './src/clinicRecords';
import { DemoWorkspaceProvider, useDemoWorkspace } from './src/DemoWorkspace';
import { DoctorSchedule, ProtocolEditor } from './src/Doctor';
import { Help, type HelpDestination } from './src/Help';
import { ClinicWalletView, RecordDetails } from './src/MedicalRecords';
import { MotionProvider, MotionSection, useAnimatedPosition, useReducedMotion } from './src/Motion';
import { ConclusionDetails, PatientProfile, PatientRecord, PatientVisits } from './src/Patient';
import { PatientHome } from './src/PatientHome';
import { Portrait } from './src/Portrait';
import { PatientUpdates } from './src/PatientUpdates';
import { VisitCard } from './src/VisitCard';
import {
  bookSlot, cancelVisit, demoPatientName, doctorVisits, markPatientUpdatesRead, patientVisits, rescheduleVisit, saveProtocol, signedInDoctor, startVisit,
  updateContact, visitHistory, type BranchId, type Mutation, type Role,
} from './src/demo';
import { color, font } from './src/theme';
import { ActionButton, EmptyState, Tag, typography } from './src/ui';

type PatientTab = 'home' | 'visits' | 'record' | 'profile';
type Notice = { text: string; error?: boolean };
type RecordViewer = { role: 'patient' } | { role: 'doctor'; branchId: BranchId; visitId: string };
type Routes = {
  Patient: { tab?: PatientTab; notice?: Notice } | undefined;
  Doctor: undefined;
  Booking: { visitId?: string; preset?: BookingPreset } | undefined;
  CancelVisit: { visitId: string };
  Result: { visitId: string };
  RecordFile: { recordId: string; viewer: RecordViewer };
  Finance: undefined;
  PatientUpdates: undefined;
  Help: { role: Role };
  Protocol: { visitId: string; branchId: BranchId };
};
type FrameNavigation = Pick<NativeStackNavigationProp<Routes>, 'reset' | 'push'>;
type FeatherName = ComponentProps<typeof Feather>['name'];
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
  const { ready } = useDemoWorkspace();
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
        initialRouteName="Patient"
        screenOptions={{
          headerShown: false,
          contentStyle: styles.safe,
          animation: reduced ? 'none' : 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="Patient" component={PatientScreen} options={{ title: 'Кабинет пациента' }} />
        <Stack.Screen name="Doctor" component={DoctorScreen} options={{ title: 'Расписание врача' }} />
        <Stack.Screen name="Booking" component={BookingScreen} options={{ title: 'Запись на приём' }} />
        <Stack.Screen name="CancelVisit" component={CancelScreen} options={{ title: 'Отмена записи' }} />
        <Stack.Screen name="Result" component={ResultScreen} options={{ title: 'Заключение врача' }} />
        <Stack.Screen name="RecordFile" component={RecordFileScreen} options={{ title: 'Документ медкарты' }} />
        <Stack.Screen name="Finance" component={FinanceScreen} options={{ title: 'Платежи и бонусы' }} />
        <Stack.Screen name="PatientUpdates" component={PatientUpdatesScreen} options={{ title: 'Уведомления' }} />
        <Stack.Screen name="Help" component={HelpScreen} options={{ title: 'Помощь' }} />
        <Stack.Screen name="Protocol" component={ProtocolScreen} options={{ title: 'Протокол приёма' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function PatientScreen({ route, navigation }: ScreenProps<'Patient'>) {
  const workspace = useDemoWorkspace();
  const scroll = useRef<Scroll>(null);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const tab = route.params?.tab ?? 'home';
  const visits = patientVisits(workspace.data);
  const book = (preset?: BookingPreset) => navigation.push('Booking', preset ? { preset } : undefined);
  const reschedule = (visitId: string) => navigation.push('Booking', { visitId });

  function choose(next: PatientTab) {
    if (next !== tab) {
      setDirection(patientTabs.findIndex(item => item.key === next) > patientTabs.findIndex(item => item.key === tab) ? 1 : -1);
      navigation.setParams({ tab: next, notice: undefined });
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
  }

  return (
    <Frame
      role="patient"
      navigation={navigation}
      notice={route.params?.notice}
      scroll={scroll}
      footer={<PatientTabBar selected={tab} choose={choose} />}
      updates={{
        open: () => navigation.push('PatientUpdates'),
        unread: workspace.data.patientUpdates.filter(update => !update.read).length,
      }}
    >
      <MotionSection key={tab} direction={direction} style={styles.stack}>
        {tab === 'home' && (
          <PatientHome
            data={workspace.data}
            visits={visits}
            start={book}
            showVisits={() => choose('visits')}
            showRecord={() => choose('record')}
            reschedule={reschedule}
          />
        )}
        {tab === 'visits' && (
          <PatientVisits
            visits={visits}
            start={() => book()}
            reschedule={reschedule}
            cancel={visitId => navigation.push('CancelVisit', { visitId })}
            showResult={visitId => navigation.push('Result', { visitId })}
          />
        )}
        {tab === 'record' && (
          <PatientRecord
            visits={visits}
            open={visitId => navigation.push('Result', { visitId })}
            openRecord={recordId => navigation.push('RecordFile', { recordId, viewer: { role: 'patient' } })}
          />
        )}
        {tab === 'profile' && (
          <PatientProfile
            contactEmail={workspace.data.contactEmail}
            save={email => {
              const result = workspace.run(data => updateContact(data, email));
              return result.ok ? undefined : result.message;
            }}
            reset={workspace.reset}
            openFinance={() => navigation.push('Finance')}
          />
        )}
      </MotionSection>
    </Frame>
  );
}

function DoctorScreen({ navigation }: ScreenProps<'Doctor'>) {
  const { data } = useDemoWorkspace();
  const [branchId, setBranchId] = useState<BranchId>(signedInDoctor.branchId);
  return (
    <Frame role="doctor" navigation={navigation}>
      <DoctorSchedule
        visits={doctorVisits(data, branchId)}
        branchId={branchId}
        choose={setBranchId}
        open={visitId => navigation.push('Protocol', { branchId, visitId })}
      />
    </Frame>
  );
}

function BookingScreen({ route, navigation }: ScreenProps<'Booking'>) {
  const { data, run } = useDemoWorkspace();
  const scroll = useRef<Scroll>(null);
  const [notice, setNotice] = useState<Notice>();
  const visitId = route.params?.visitId;
  const existing = patientVisits(data).find(visit => visit.id === visitId && visit.phase === 'scheduled');

  function confirm(slotId: string) {
    const result = run(current => visitId ? rescheduleVisit(current, 'patient', visitId, slotId) : bookSlot(current, 'patient', slotId));
    if (!result.ok) {
      setNotice({ text: result.message, error: true });
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    navigation.popTo('Patient', {
      tab: 'visits',
      notice: { text: visitId ? 'Приём перенесён. Новое время в списке визитов.' : 'Демозапись подтверждена.' },
    });
  }

  return (
    <Frame role="patient" navigation={navigation} notice={notice} scroll={scroll} detail={{ title: visitId ? 'Перенос приёма' : 'Запись на приём', back: navigation.goBack }}>
      {visitId && !existing ? (
        <Unavailable title="Перенос недоступен" detail="Перенести можно запланированный визит." back={navigation.goBack} />
      ) : (
        <Booking
          data={data}
          existingVisit={existing}
          preset={route.params?.preset}
          cancel={navigation.goBack}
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
              navigation.popTo('Patient', { tab: 'visits', notice: { text: 'Запись отменена.' } });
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
        <ConclusionDetails visit={visit} protocol={visit.protocol} back={navigation.goBack} />
      ) : (
        <Unavailable title="Заключение недоступно" detail="Готовые заключения появляются в медкарте после публикации." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function RecordFileScreen({ route, navigation }: ScreenProps<'RecordFile'>) {
  const { data } = useDemoWorkspace();
  const { recordId, viewer } = route.params;
  const records = viewer.role === 'patient' ? patientRecords('all') : doctorRecords(data, viewer.branchId, viewer.visitId);
  const record = records.find(item => item.id === recordId);

  return (
    <Frame role={viewer.role} navigation={navigation} detail={{ title: 'Медкарта', back: navigation.goBack }}>
      {record ? (
        <RecordDetails record={record} back={navigation.goBack} />
      ) : (
        <Unavailable title="Файл недоступен" detail="Проверьте выбранный филиал и статус приёма." back={navigation.goBack} />
      )}
    </Frame>
  );
}

function FinanceScreen({ navigation }: ScreenProps<'Finance'>) {
  return (
    <Frame role="patient" navigation={navigation} detail={{ title: 'Платежи и бонусы', back: navigation.goBack }}>
      <ClinicWalletView back={navigation.goBack} />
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
            navigation.popTo('Patient', { tab: 'visits' });
          }
        }}
        back={navigation.goBack}
      />
    </Frame>
  );
}

function HelpScreen({ route, navigation }: ScreenProps<'Help'>) {
  const { role } = route.params;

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
      navigation.popTo('Patient', { tab: target });
    }
  }

  return (
    <Frame role={role} navigation={navigation} showHelp={false} detail={{ title: 'Помощь', back: navigation.goBack }}>
      <Help role={role} open={open} back={navigation.goBack} />
    </Frame>
  );
}

function ProtocolScreen({ route, navigation }: ScreenProps<'Protocol'>) {
  const { data, run } = useDemoWorkspace();
  const [notice, setNotice] = useState<Notice>();
  const { branchId, visitId } = route.params;
  const visits = doctorVisits(data, branchId);
  const visit = visits.find(candidate => candidate.id === visitId && candidate.phase !== 'cancelled');

  function report(result: Mutation, text: string) {
    setNotice(result.ok ? { text } : { text: result.message, error: true });
  }

  return (
    <Frame role="doctor" navigation={navigation} notice={notice} detail={{ title: 'Протокол приёма', back: navigation.goBack }}>
      {visit ? (
        <ProtocolEditor
          key={visit.id}
          visit={visit}
          history={visitHistory(visits).filter(candidate => candidate.id !== visit.id)}
          records={doctorRecords(data, branchId, visitId)}
          openRecord={recordId => navigation.push('RecordFile', { recordId, viewer: { role: 'doctor', branchId, visitId } })}
          back={navigation.goBack}
          start={() => report(run(current => startVisit(current, 'doctor', branchId, visitId)), 'Приём начат.')}
          save={(fields, status) => report(
            run(current => saveProtocol(current, 'doctor', branchId, visitId, fields, status)),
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
  showHelp?: boolean;
  children: ReactNode;
}) {
  const { storageWarning } = useDemoWorkspace();
  const personName = role === 'patient' ? demoPatientName : signedInDoctor.name;

  function choose(next: Role) {
    if (role !== next) {
      navigation.reset({ index: 0, routes: [{ name: next === 'patient' ? 'Patient' : 'Doctor' }] });
    }
  }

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
              <Portrait id={role === 'patient' ? 'patient' : signedInDoctor.id} name={personName} style={styles.headerPortrait} />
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
                onPress={() => navigation.push('Help', { role })}
                style={({ pressed }) => [styles.headerButton, pressed && styles.segmentPressed]}
              >
                <Feather name="help-circle" size={21} color={color.accent} accessible={false} />
              </Pressable>
            )}
          </View>
        </View>
        {!detail && (
          <View style={styles.roleBar}>
            <View style={styles.segmented}>
              <Segment label="Пациент" selected={role === 'patient'} onPress={() => choose('patient')} />
              <Segment label="Врач" selected={role === 'doctor'} onPress={() => choose('doctor')} />
            </View>
            <Text style={typography.small}>Вымышленные данные</Text>
          </View>
        )}
      </View>
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <MotionSection style={styles.main} animate={Platform.OS === 'web'}>
          {storageWarning && <Text accessibilityLiveRegion="polite" style={[styles.feedback, styles.error]}>{storageWarning}</Text>}
          {notice && (
            <Text accessibilityLiveRegion="polite" style={[styles.feedback, notice.error && styles.error]}>
              {notice.text}
            </Text>
          )}
          {children}
        </MotionSection>
      </ScrollView>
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

function PatientTabBar({ selected, choose }: { selected: PatientTab; choose: (tab: PatientTab) => void }) {
  const [width, setWidth] = useState(0);
  const index = patientTabs.findIndex(tab => tab.key === selected);
  const position = useAnimatedPosition(index);
  const tabWidth = width / patientTabs.length;
  const translateX = position.interpolate({ inputRange: [0, 1], outputRange: [0, tabWidth] });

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

function Segment({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: FeatherName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.segment, icon && styles.tab, selected && !icon && styles.segmentSelected, pressed && styles.segmentPressed,
      ]}
    >
      {icon && <Feather name={icon} size={17} color={selected ? color.accent : color.muted} accessible={false} />}
      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{label}</Text>
    </Pressable>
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
  segmented: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 23, backgroundColor: color.background },
  segment: {
    justifyContent: 'center', alignItems: 'center', minHeight: 44, paddingHorizontal: 12,
    paddingVertical: 6, borderRadius: 21,
  },
  tab: { flex: 1, minHeight: 53, gap: 3, paddingHorizontal: 4 },
  segmentSelected: { backgroundColor: color.accentTint },
  segmentText: { color: color.muted, fontSize: 12, fontFamily: font.semibold, textAlign: 'center' },
  segmentTextSelected: { color: color.accent, fontFamily: font.bold },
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
