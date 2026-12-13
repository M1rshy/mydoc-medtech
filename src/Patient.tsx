import { ProtocolBody } from './ProtocolBody';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import {
  cancelledVisits, demoPatientName, doctorFor, formatVisitDate, upcomingVisits, visitHistory,
  type BranchId, type Protocol, type Visit,
} from './demo';
import { CalendarButton } from './CalendarButton';
import { Portrait } from './Portrait';
import { linkedRecords, patientRecords, type RecordKind } from './clinicRecords';
import { ClinicPicker, type PatientScopeProps } from './ClinicPicker';
import { FilterChoices, RecordList } from './MedicalRecords';
import { MotionSection } from './Motion';
import { DownloadText } from './DownloadText';
import { publishedText } from './visitText';
import { color } from './theme';
import { ActionButton, Card, EmptyState, typography } from './ui';
import { VisitCard } from './VisitCard';

export function PatientVisits({
  visits,
  start,
  reschedule,
  cancel,
  showResult,
  repeat,
  scope,
  setScope,
}: PatientScopeProps & {
  visits: Visit[];
  start: (scope: RecordScope) => void;
  repeat: (doctorId: string) => void;
  reschedule: (visitId: string) => void;
  cancel: (visitId: string) => void;
  showResult: (visitId: string) => void;
}) {
  const scoped = visits.filter(visit => scope === 'all' || doctorFor(visit.slot).branchId === scope);
  const upcoming = upcomingVisits(scoped);
  const history = visitHistory(scoped);
  const cancelled = cancelledVisits(scoped);

  return (
    <>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">Мои визиты</Text>
      </View>
      <ClinicPicker scope={scope} setScope={setScope} />
      <Text style={typography.subtitle} accessibilityRole="header">Предстоящие</Text>
      {upcoming.length === 0 && (
        <EmptyState title="Нет предстоящих записей" detail="Свободное время можно выбрать при записи." />
      )}
      {upcoming.map(visit => (
        <VisitCard key={visit.id} visit={visit}>
          {visit.phase === 'scheduled' && (
            <>
              <CalendarButton key={visit.slot.id} visit={visit} />
              <ActionButton label="Перенести приём" variant="secondary" onPress={() => reschedule(visit.id)} />
              <ActionButton label="Отменить запись" variant="secondary" onPress={() => cancel(visit.id)} />
            </>
          )}
        </VisitCard>
      ))}
      <ActionButton label="Новая запись" variant="secondary" onPress={() => start(scope)} />
      <Text style={typography.subtitle} accessibilityRole="header">История приёмов</Text>
      {history.length === 0 && (
        <EmptyState title="Нет завершённых приёмов" detail="После визита запись появится здесь." />
      )}
      {history.map(visit => (
        <VisitCard key={visit.id} visit={visit} status="Завершён">
          <ActionButton label="Открыть в медкарте" variant="secondary" onPress={() => showResult(visit.id)} />
          <ActionButton label="Записаться повторно" variant="light" onPress={() => repeat(visit.slot.doctorId)} />
        </VisitCard>
      ))}
      {cancelled.length > 0 && (
        <>
          <Text style={typography.subtitle} accessibilityRole="header">Отменённые</Text>
          {cancelled.map(visit => (
            <VisitCard key={visit.id} visit={visit}>
              <ActionButton label="Выбрать другое время" variant="secondary" onPress={() => repeat(visit.slot.doctorId)} />
            </VisitCard>
          ))}
        </>
      )}
    </>
  );
}

type RecordTab = 'conclusion' | RecordKind;
type RecordScope = BranchId | 'all';

const recordTabs: readonly { value: RecordTab; label: string }[] = [
  { value: 'conclusion', label: 'Заключения' },
  { value: 'lab', label: 'Анализы' },
  { value: 'document', label: 'Документы' },
  { value: 'media', label: 'Снимки и видео' },
];

export function PatientRecord({
  visits,
  open,
  openRecord,
  scope,
  setScope,
}: PatientScopeProps & {
  visits: Visit[];
  open: (visitId: string) => void;
  openRecord: (recordId: string) => void;
}) {
  const [tab, setTab] = useState<RecordTab>('conclusion');
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const published = visitHistory(visits).filter(visit => scope === 'all' || doctorFor(visit.slot).branchId === scope);

  function chooseTab(next: RecordTab) {
    if (next === tab) return;
    setDirection(recordTabs.findIndex(item => item.value === next) > recordTabs.findIndex(item => item.value === tab) ? 1 : -1);
    setTab(next);
  }

  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Медкарта</Text>
      <FilterChoices label="Раздел" options={recordTabs} selected={tab} choose={chooseTab} />
      <ClinicPicker scope={scope} setScope={setScope} />
      <MotionSection key={tab + scope} direction={direction} style={styles.recordList}>
        {tab === 'conclusion' ? (
          published.length ? published.map(visit => (
            <VisitCard key={visit.id} visit={visit} status="Опубликован">
              <ActionButton label="Читать заключение" variant="secondary" onPress={() => open(visit.id)} />
            </VisitCard>
          )) : (
            <EmptyState title="Заключений пока нет" detail="Здесь появятся результаты, опубликованные врачом." />
          )
        ) : (
          <RecordList records={patientRecords(scope, tab)} open={openRecord} />
        )}
      </MotionSection>
    </>
  );
}

export function ConclusionDetails({
  visit,
  protocol,
  openRecord,
  back,
}: {
  visit: Visit;
  protocol: Protocol;
  openRecord:(id:string)=>void;
  back: () => void;
}) {
  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Заключение врача</Text>
      <VisitCard visit={visit} status="Опубликован" />
      <Card>
        <ProtocolBody slot={visit.slot} fields={protocol} />
      </Card>
      <DownloadText filename={'mydoc-conclusion-' + visit.id.replace(/[^a-z0-9-]/gi, '-') + '.txt'} contents={publishedText(visit)} />
      {linkedRecords(visit).length>0 && <>
        <Text style={typography.subtitle}>Файлы этого приёма</Text>
        <RecordList records={linkedRecords(visit)} open={openRecord}/>
      </>}
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

export function PatientProfile({
  contactEmail,
  save,
  reset,
  openFinance,
}: {
  contactEmail: string;
  save: (email: string) => string | undefined;
  reset: () => void;
  openFinance: () => void;
}) {
  const [email, setEmail] = useState(contactEmail);
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Профиль</Text>
      <Card>
        <View style={styles.profileHeading}>
          <Portrait id="patient" name={demoPatientName} style={styles.profilePortrait} />
          <Text style={typography.subtitle}>{demoPatientName}</Text>
        </View>
        <Text style={typography.muted}>Демонстрационная карточка пациента</Text>
        <Text style={typography.label}>Адрес для связи</Text>
        <TextInput
          accessibilityLabel="Адрес для связи"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          maxLength={120}
          placeholder="name@example.com"
          placeholderTextColor={color.muted}
          value={email}
          onChangeText={value => {
            setEmail(value);
            setNote(undefined);
          }}
        />
        {note && (
          <Text accessibilityLiveRegion="polite" style={[typography.small, note.error && styles.error]}>
            {note.text}
          </Text>
        )}
        <ActionButton
          label="Сохранить адрес"
          disabled={email.trim() === contactEmail}
          onPress={() => {
            const error = save(email);
            if (!error) setEmail(email.trim());
            setNote(error ? { text: error, error: true } : { text: 'Адрес сохранён в демо.' });
          }}
        />
      </Card>
      <ActionButton label="Платежи и бонусы" variant="secondary" onPress={openFinance} />
      <Card>
        <Text style={typography.label}>Данные демонстрации</Text>
        <Text style={typography.muted}>
          {confirmReset ? 'Записи, черновики, уведомления, избранное и адрес вернутся к исходному состоянию.' : 'Можно вернуть исходные записи для нового показа.'}
        </Text>
        {confirmReset ? (
          <>
            <ActionButton
              label="Подтвердить сброс демо"
              variant="danger"
              onPress={() => {
                reset();
                setEmail('');
                setNote({ text: 'Демоданные сброшены.' });
                setConfirmReset(false);
              }}
            />
            <ActionButton label="Оставить демоданные" variant="secondary" onPress={() => setConfirmReset(false)} />
          </>
        ) : (
          <ActionButton label="Сбросить демоданные" variant="secondary" onPress={() => setConfirmReset(true)} />
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 5, marginBottom: 4 },
  recordList: { gap: 12 },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profilePortrait: { width: 52, height: 52, borderRadius: 20 },
  input: {
    minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1, borderColor: color.line, color: color.text, fontSize: 16,
  },
  error: { color: color.danger },
});
