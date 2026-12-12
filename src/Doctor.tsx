import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { branches, demoPatientName, formatVisitDate, protocolTemplateName, services,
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
        <Text style={typography.muted}>{specialty} · {homeBranch.name} · {homeBranch.description}</Text>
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
}: {
  visit: Visit;
  history: Visit[];
  records: readonly ClinicRecord[];
  openRecord: (recordId: string) => void;
  back: () => void;
  start: () => void;
  save: (fields: ProtocolFields, status: Protocol['status']) => void;
  autoSave: (fields: ProtocolFields) => void;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [fields, setFields] = useState<ProtocolFields>(() => ({
    observation: visit.protocol?.observation ?? '',
    conclusion: visit.protocol?.conclusion ?? '',
    recommendations: visit.protocol?.recommendations ?? '',
  }));
  const [preview, setPreview] = useState(false);
  const { observation, conclusion, recommendations } = fields;
  const published = visit.protocol?.status === 'published';
  const ready = Boolean(observation.trim() && conclusion.trim());
  const nonempty = Boolean(observation.trim() || conclusion.trim() || recommendations?.trim());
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
    if (next.observation.trim() || next.conclusion.trim() || next.recommendations?.trim()) {
      pending.current = next;
      timer.current = setTimeout(flush, 550);
    }
  }

  function fillExample() {
    change({
      observation: 'Демонстрационный приём завершён.',
      conclusion: 'Пациент может открыть этот результат в своём кабинете.',
      recommendations: 'При следующем визите покажите врачу результаты предыдущего приёма.',
    });
  }

  function submit(status: Protocol['status']) {
    clearPending();
    setPreview(false);
    save(fields, status);
  }

  const changed = observationsDiffer(fields, visit.protocol);

  return (
    <>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">Протокол приёма</Text>
        <Text style={typography.muted}>{demoPatientName} · {formatVisitDate(visit.slot)}, {visit.slot.time}</Text>
      </View>
      <VisitCard visit={visit} doctorView>
        {visit.phase === 'scheduled' && <ActionButton label="Начать приём" variant="secondary" onPress={start} />}
      </VisitCard>
      <Card>
        <Text style={typography.label}>Шаблон «{protocolTemplateName}»</Text>
        <Tag tone={published ? 'green' : 'amber'}>
          {published ? 'Опубликован' : changed && nonempty ? 'Сохраняем черновик…' : visit.protocol ? 'Черновик сохранён' : 'Новый протокол'}
        </Tag>
        <View style={styles.stack}>
          <Text style={typography.label}>Ход приёма</Text>
          <TextInput
            accessibilityLabel="Ход приёма"
            style={styles.input}
            placeholder="Что произошло на демоприёме"
            placeholderTextColor={color.muted}
            value={observation}
            editable={!published}
            multiline
            maxLength={400}
            onChangeText={value => change({ ...fields, observation: value })}
          />
        </View>
        <View style={styles.stack}>
          <Text style={typography.label}>Заключение</Text>
          <TextInput
            accessibilityLabel="Заключение"
            style={styles.input}
            placeholder="Что увидит пациент"
            placeholderTextColor={color.muted}
            value={conclusion}
            editable={!published}
            multiline
            maxLength={400}
            onChangeText={value => change({ ...fields, conclusion: value })}
          />
        </View>
        {(!published || recommendations) && (
          <View style={styles.stack}>
            <Text style={typography.label}>Рекомендации</Text>
            <TextInput
              accessibilityLabel="Рекомендации"
              style={styles.input}
              placeholder="Необязательное поле"
              placeholderTextColor={color.muted}
              value={recommendations}
              editable={!published}
              multiline
              maxLength={400}
              onChangeText={value => change({ ...fields, recommendations: value })}
            />
          </View>
        )}
        {published ? (
          <DownloadText filename={'mydoc-conclusion-' + visit.id.replace(/[^a-z0-9-]/gi, '-') + '.txt'} contents={publishedText(visit)} />
        ) : (
          <View style={styles.stack}>
            <Text style={typography.small} accessibilityLiveRegion="polite">
              {!nonempty && visit.protocol ? 'Пустая форма не заменит сохранённый черновик.' :
                'Черновик сохраняется автоматически на этом устройстве. Используйте только вымышленные данные.'}
            </Text>
            {!nonempty && <ActionButton label="Подставить демопример" variant="secondary" onPress={fillExample} />}
            {!preview && (
              <>
                <ActionButton label="Сохранить черновик" variant="secondary" disabled={!nonempty} onPress={() => submit('draft')} />
                <ActionButton label="Проверить заключение" disabled={!ready} onPress={() => { flush(); setPreview(true); }} />
              </>
            )}
            {preview && (
              <MotionSection style={styles.preview}>
                <Text style={typography.subtitle} accessibilityRole="header">Что увидит пациент</Text>
                <Text style={typography.label}>Ход приёма</Text>
                <Text style={typography.body}>{observation.trim()}</Text>
                <Text style={typography.label}>Заключение</Text>
                <Text style={typography.body}>{conclusion.trim()}</Text>
                {!!recommendations?.trim() && <>
                  <Text style={typography.label}>Рекомендации</Text>
                  <Text style={typography.body}>{recommendations.trim()}</Text>
                </>}
                <Text style={typography.small}>После публикации редактирование закроется.</Text>
                <ActionButton label="Опубликовать заключение" disabled={!ready} onPress={() => submit('published')} />
                <ActionButton label="Вернуться к редактированию" variant="secondary" onPress={() => setPreview(false)} />
              </MotionSection>
            )}
          </View>
        )}
      </Card>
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
              <Text style={typography.body}>{previous.protocol?.conclusion}</Text>
              {!!previous.protocol?.recommendations && <Text style={typography.muted}>{previous.protocol.recommendations}</Text>}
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
      <ActionButton label="К расписанию" variant="secondary" onPress={back} />
    </>
  );
}

function observationsDiffer(fields: ProtocolFields, stored: Protocol | null): boolean {
  return fields.observation.trim() !== (stored?.observation ?? '') ||
    fields.conclusion.trim() !== (stored?.conclusion ?? '') ||
    (fields.recommendations?.trim() ?? '') !== (stored?.recommendations ?? '');
}

const styles = StyleSheet.create({
  preview: { backgroundColor: color.background, borderRadius: 16, padding: 12, gap: 8 },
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
