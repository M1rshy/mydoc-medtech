import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { branches, demoPatientName, formatVisitDate, protocolTemplateName, services,
  type BranchId, type Doctor, type Protocol, type ProtocolFields, type Slot, type Visit,
} from './demo';
import type { ClinicRecord } from './clinicRecords';
import { RecordList } from './MedicalRecords';
import { FeedbackButton, MotionSection } from './Motion';
import { color } from './theme';
import { ActionButton, Card, Choice, EmptyState, Tag, typography } from './ui';
import { VisitCard } from './VisitCard';

export function DoctorSchedule({
  doctor,
  visits,
  branchId,
  choose,
  open,
}: {
  doctor: Doctor;
  visits: Visit[];
  branchId: BranchId;
  choose: (branchId: BranchId) => void;
  open: (visitId: string) => void;
}) {
  const [date, setDate] = useState<string>();
  const dates = new Map<string, Slot>();
  for (const visit of visits) dates.set(visit.slot.date, visit.slot);
  const orderedDates = [...dates.keys()].sort();
  const shown = (date ? visits.filter(visit => visit.slot.date === date) : [...visits])
    .sort((left, right) => {
      const leftClosed = left.phase === 'completed' || left.phase === 'cancelled';
      const rightClosed = right.phase === 'completed' || right.phase === 'cancelled';
      return Number(leftClosed) - Number(rightClosed) ||
        left.slot.date.localeCompare(right.slot.date) || left.slot.time.localeCompare(right.slot.time);
    });
  const allowed = branchId === doctor.branchId;
  const homeBranch = branches.find(branch => branch.id === doctor.branchId)?.name;
  const specialty = services.find(service => service.id === doctor.serviceId)?.name;

  return (
    <>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">Расписание врача</Text>
        <Text style={typography.muted}>{doctor.name} · {specialty}</Text>
      </View>
      <View style={styles.stack}>
        <Text style={typography.subtitle} accessibilityRole="header">Филиал</Text>
        {branches.map(branch => (
          <Choice
            key={branch.id}
            title={branch.name}
            detail={branch.description}
            selected={branch.id === branchId}
            onPress={() => {
              if (branchId !== branch.id) setDate(undefined);
              choose(branch.id);
            }}
          />
        ))}
      </View>
      {!allowed && (
        <EmptyState title="Расписание недоступно" detail={'У этого демоврача есть доступ к ' + homeBranch + '.'} />
      )}
      {allowed && orderedDates.length > 0 && (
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
      {allowed && shown.length === 0 && (
        <EmptyState title="В расписании нет приёмов" detail="Выберите другую дату или вернитесь к расписанию без фильтра." />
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
}: {
  visit: Visit;
  history: Visit[];
  records: readonly ClinicRecord[];
  openRecord: (recordId: string) => void;
  back: () => void;
  start: () => void;
  save: (fields: ProtocolFields, status: Protocol['status']) => void;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [observation, setObservation] = useState(visit.protocol?.observation ?? '');
  const [conclusion, setConclusion] = useState(visit.protocol?.conclusion ?? '');
  const published = visit.protocol?.status === 'published';
  const fields = { observation, conclusion };
  const ready = Boolean(observation.trim() && conclusion.trim());

  function fillExample() {
    setObservation('Демонстрационный приём завершён.');
    setConclusion('Пациент может открыть этот результат в своём кабинете.');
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
      <Card>
        <Text style={typography.label}>Шаблон «{protocolTemplateName}»</Text>
        <Tag tone={published ? 'green' : 'amber'}>
          {published ? 'Опубликован' : visit.protocol ? 'Черновик сохранён' : 'Новый протокол'}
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
            onChangeText={setObservation}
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
            onChangeText={setConclusion}
          />
        </View>
        {!published && (
          <View style={styles.stack}>
            <ActionButton label="Подставить демопример" variant="secondary" onPress={fillExample} />
            <ActionButton
              label="Сохранить черновик"
              variant="secondary"
              disabled={!observation.trim() && !conclusion.trim()}
              onPress={() => save(fields, 'draft')}
            />
            <ActionButton label="Опубликовать заключение" disabled={!ready} onPress={() => save(fields, 'published')} />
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

const styles = StyleSheet.create({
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
