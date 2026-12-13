import { useEffect, useRef, useState } from 'react';
import { useDemoWorkspace } from './DemoWorkspace';
import { formFor } from './protocolForm';
import { ProtocolBody } from './ProtocolBody';
import { AppState, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { branches, clinicOf, demoPatientName, formatVisitDate, services,
  type BranchId, type Doctor, type Protocol, type ProtocolFields, type Slot, type Visit,
} from './demo';
import type { ClinicRecord } from './clinicRecords';
import { FilterChoices, RecordList } from './MedicalRecords';
import { FeedbackButton, MotionSection } from './Motion';
import { color } from './theme';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';
import { DownloadText } from './DownloadText';
import { publishedText } from './visitText';
import { VisitCard } from './VisitCard';

export function DoctorSchedule({
  doctor,
  visits,
  branchId,
  open,
}: {
  doctor: Doctor;
  visits: Visit[];
  branchId: BranchId;
  open: (visitId: string) => void;
}) {
  const [date, setDate] = useState<string>();
  const [filter, setFilter] = useState<'all' | 'active' | 'drafts' | 'closed'>('all');
  const dates = new Map<string, Slot>();
  for (const visit of visits) dates.set(visit.slot.date, visit.slot);
  const orderedDates = [...dates.keys()].sort();
  const day = date ? visits.filter(visit => visit.slot.date === date) : visits;
  const shown = day.filter(visit => {
    if (filter === 'drafts') return visit.protocol?.status === 'draft';
    const active = visit.phase === 'scheduled' || visit.phase === 'in-progress';
    if (filter === 'active') return active;
    return filter === 'all' || !active;
  })
    .sort((left, right) => {
      const leftClosed = left.phase === 'completed' || left.phase === 'cancelled';
      const rightClosed = right.phase === 'completed' || right.phase === 'cancelled';
      return Number(leftClosed) - Number(rightClosed) ||
        left.slot.date.localeCompare(right.slot.date) || left.slot.time.localeCompare(right.slot.time);
    });
  const homeBranch = branches.find(branch => branch.id === doctor.branchId);
  const specialty = services.find(service => service.id === doctor.serviceId)?.name;
  if (branchId !== doctor.branchId || !homeBranch) return <EmptyState title="Расписание недоступно" detail="Проверьте профиль врача." />;
  const activeCount = day.filter(visit => visit.phase === 'scheduled' || visit.phase === 'in-progress').length;
  const drafts = day.filter(visit => visit.protocol?.status === 'draft').length;
  return (
    <>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">Расписание врача</Text>
        <Text style={typography.muted}>{specialty} · {clinicOf(homeBranch.id).title}</Text>
      </View>
      {orderedDates.length > 0 && (
        <View style={styles.stack}>
          <Text style={typography.subtitle} accessibilityRole="header">Дата приёма</Text>
          <ScrollView horizontal contentContainerStyle={styles.dates} keyboardShouldPersistTaps="handled">
            <DateChoice label="Все даты" selected={!date} onPress={() => setDate(undefined)} />
            {orderedDates.map(value => {
              const slot = dates.get(value);
              return slot && (
                <DateChoice
                  key={value}
                  label={formatVisitDate(slot)}
                  selected={date === value}
                  onPress={() => setDate(value)}
                />
              );
            })}
          </ScrollView>
        </View>
      )}
      {visits.length > 0 && (
        <FilterChoices
          label="Приёмы"
          options={[
            { value: 'all', label: 'Все · ' + day.length },
            { value: 'active', label: 'В работе · ' + activeCount },
            { value: 'drafts', label: 'Черновики · ' + drafts },
            { value: 'closed', label: 'Архив · ' + (day.length - activeCount) },
          ]}
          selected={filter}
          choose={setFilter}
        />
      )}
      <MotionSection key={(date ?? 'all') + filter} style={styles.stack}>
      {shown.length === 0 && (
        <EmptyState title={visits.length ? 'Здесь нет приёмов' : 'В расписании нет приёмов'}
          detail={visits.length ? 'Выберите другую дату или фильтр.' : 'После записи пациента приём появится здесь.'} />
      )}
      {shown.map(visit => (
        <VisitCard
          key={visit.id}
          visit={visit}
          status={visit.protocol?.status === 'draft' ? 'Черновик' : undefined}
          doctorView
        >
          {visit.phase !== 'cancelled' && (
            <ActionButton label="Открыть протокол" variant="secondary" onPress={() => open(visit.id)} />
          )}
        </VisitCard>
      ))}
      </MotionSection>
    </>
  );
}

function DateChoice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <FeedbackButton
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.date, selected && styles.dateSelected]}
    >
      <Text style={[typography.label, selected && styles.dateText]}>{label}</Text>
    </FeedbackButton>
  );
}

export function ProtocolEditor({
  visit,
  history,
  records,
  openRecord,
  back,
  start,
  save,
  autoSave,
  focusReport,
}: {
  visit: Visit;
  history: Visit[];
  records: readonly ClinicRecord[];
  openRecord: (recordId: string) => void;
  back: () => void;
  start: () => void;
  save: (fields: ProtocolFields, status: Protocol['status']) => void;
  autoSave: (fields: ProtocolFields) => void;
  focusReport: () => void;
}) {
  const { mode,saveStatus }=useDemoWorkspace();
  const [showHistory, setShowHistory] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [fields, setFields] = useState<ProtocolFields>(() => ({
    reason: visit.protocol?.reason ?? '',
    instructions: visit.protocol?.instructions ?? '',
    observation: visit.protocol?.observation ?? '',
    conclusion: visit.protocol?.conclusion ?? '',
    recommendations: visit.protocol?.recommendations ?? '',
  }));
  const [preview, setPreview] = useState(false);
  const template = formFor(visit.slot);
  const published = visit.protocol?.status === 'published';
  const required = template.entries.filter(row => row.required);
  const filled = required.filter(row => fields[row.id]?.trim()).length;
  const ready = filled === required.length;
  const nonempty = template.entries.some(row => fields[row.id]?.trim());
  const pending = useRef<ProtocolFields | null>(null);
  const lastSave = useRef(autoSave);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => { lastSave.current = autoSave; }, [autoSave]);

  function clearPending() {
    clearTimeout(timer.current);
    pending.current = null;
  }

  function flush() {
    const draft = pending.current;
    clearPending();
    if (draft) lastSave.current(draft);
  }

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') flush(); });
    return () => { sub.remove(); flush(); };
  }, []);

  function change(next: ProtocolFields) {
    if (published) return;
    clearPending();
    setPreview(false);
    setFields(next);
    if (template.entries.some(row => next[row.id]?.trim())) {
      pending.current = next;
      timer.current = setTimeout(flush, 550);
    }
  }

  function fillExample() {
    change({
      ...(template.entries.some(row => row.id === 'reason') ? { reason: 'Плановая демонстрационная консультация.' } : {}),
      observation: 'На приёме обсудили результаты прошлого визита.',
      instructions: 'В учебном примере назначений нет.',
      conclusion: 'Консультация завершена. Копия заключения доступна в медкарте.',
      recommendations: 'При следующем визите покажите врачу результаты предыдущего приёма.',
    });
  }

  function submit(status: Protocol['status']) {
    clearPending();
    setPreview(false);
    save(fields, status);
  }

  const changed = template.entries.some(row => (fields[row.id]?.trim() ?? '') !== (visit.protocol?.[row.id] ?? ''));
  function review(next: boolean) {
    Keyboard.dismiss();
    flush();
    setPreview(next);
    focusReport();
  }

  return (
    <>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">Протокол приёма</Text>
        <Text style={typography.muted}>{demoPatientName} · {formatVisitDate(visit.slot)}, {visit.slot.time}</Text>
      </View>
      <VisitCard visit={visit} doctorView>
        {visit.phase === 'scheduled' && <ActionButton label="Начать приём" variant="secondary" onPress={start} />}
      </VisitCard>
      {visit.phase === 'scheduled' ? (
        <Text style={typography.muted}>Перед началом можно посмотреть историю пациента и доступные документы.</Text>
      ) : published && visit.protocol ? (
        <>
          <ActionButton label="К расписанию" onPress={back} />
          <Card>
            <Tag>Опубликовано</Tag>
            <Text style={typography.subtitle}>{template.name}</Text>
            <ProtocolBody slot={visit.slot} fields={visit.protocol} />
            <DownloadText filename={'mydoc-conclusion-' + visit.id.replace(/[^a-z0-9-]/gi, '-') + '.txt'} contents={publishedText(visit)} />
          </Card>
        </>
      ) : preview ? (
        <MotionSection key="review" direction={1}>
          <Card>
            <Text style={typography.subtitle} accessibilityRole="header">Что увидит пациент</Text>
            <ProtocolBody slot={visit.slot} fields={fields} />
            <Text style={typography.small}>После публикации редактирование закроется.</Text>
            <ActionButton label="Опубликовать заключение" disabled={!ready} onPress={() => submit('published')} />
            <ActionButton label="Вернуться к редактированию" variant="secondary" onPress={() => review(false)} />
          </Card>
        </MotionSection>
      ) : (
        <MotionSection key="edit" direction={-1}>
          <Card>
            <Text style={typography.subtitle} accessibilityRole="header">{template.name}</Text>
            <Tag tone="amber">
              {mode==='temporary'?'Временный черновик':saveStatus==='failed'?'На устройстве не сохранено':
                (changed && nonempty)||saveStatus==='writing' ? 'Сохраняем черновик…' : visit.protocol ? 'Черновик сохранён' : 'Новый протокол'}
            </Tag>
            <Text style={typography.small}>Заполнено обязательных полей {filled} из {required.length}. Вводите только вымышленные данные.</Text>
            {!nonempty && <ActionButton label="Подставить демопример" variant="secondary" onPress={fillExample} />}
            {template.entries.map(row => (
              <View key={row.id} style={styles.stack}>
                <View style={styles.fieldHeading}>
                  <Text style={typography.label}>{row.label}{row.required ? ' *' : ''}</Text>
                  <Text style={typography.small}>{fields[row.id]?.length ?? 0} / 400</Text>
                </View>
                <TextInput accessibilityLabel={row.label} style={styles.input} placeholder={row.hint}
                  placeholderTextColor={color.muted} value={fields[row.id] ?? ''} multiline maxLength={400}
                  onChangeText={value => change({ ...fields, [row.id]: value })} />
              </View>
            ))}
            <Text style={typography.small} accessibilityLiveRegion="polite">
              {!nonempty && visit.protocol ? 'Пустая форма не заменит сохранённый черновик.' :
                ready ? 'Проверьте текст перед публикацией.' : 'Для публикации заполните поля со звёздочкой.'}
            </Text>
            <ActionButton label="Проверить заключение" disabled={!ready} onPress={() => review(true)} />
            <ActionButton label="Сохранить черновик" variant="secondary" disabled={!nonempty} onPress={() => submit('draft')} />
          </Card>
        </MotionSection>
      )}
      <ActionButton
        label={showHistory ? 'Скрыть историю пациента' : 'История пациента'}
        variant="secondary"
        onPress={() => setShowHistory(open => !open)}
      />
      {showHistory && (
        <MotionSection style={styles.stack}>
          {history.length === 0 && (
            <EmptyState title="Нет предыдущих приёмов" detail="Здесь появятся завершённые приёмы пациента в этом филиале." />
          )}
          {history.map(previous => (
            <VisitCard key={previous.id} visit={previous} doctorView status="Завершён">
              {previous.protocol && <ProtocolBody slot={previous.slot} fields={previous.protocol} />}
            </VisitCard>
          ))}
        </MotionSection>
      )}
      <ActionButton
        label={showRecords ? 'Скрыть анализы и документы' : 'Анализы и документы'}
        variant="secondary"
        onPress={() => setShowRecords(open => !open)}
      />
      {showRecords && (
        <MotionSection>
          <RecordList records={records} open={openRecord} />
        </MotionSection>
      )}
      {!published && <ActionButton label="К расписанию" variant="secondary" onPress={back} />}
    </>
  );
}

const styles = StyleSheet.create({
  fieldHeading: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'space-between', flexWrap: 'wrap' },
  heading: { gap: 5 },
  stack: { gap: 8 },
  dates: { gap: 6 },
  date: {
    minHeight: 44, paddingHorizontal: 11, justifyContent: 'center',
    borderRadius: 10, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface,
  },
  dateSelected: { backgroundColor: color.accent, borderColor: color.accent },
  dateText: { color: color.white },
  input: {
    color: color.text, backgroundColor: color.background, borderColor: color.line, borderWidth: 1,
    borderRadius: 10, minHeight: 77, padding: 12, fontSize: 15, lineHeight: 21, textAlignVertical: 'top',
  },
});
