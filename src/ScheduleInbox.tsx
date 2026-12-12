import { StyleSheet, Text, View } from 'react-native';
import { branches, demoPatientName, doctorFor, formatVisitDate, type scheduleUpdates } from './demo';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';

type Change = ReturnType<typeof scheduleUpdates>[number];
const title = { booked: 'Новая запись', rescheduled: 'Пациент перенёс запись', cancelled: 'Пациент отменил запись' };

export function ScheduleInbox({ changes, open, markRead, back }: {
  changes: Change[];
  open: (change: Change) => void;
  markRead: (id?: number) => void;
  back: () => void;
}) {
  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Изменения расписания</Text>
      {changes.some(item => !item.read) && (
        <ActionButton label="Отметить все прочитанными" variant="secondary" onPress={() => markRead()} />
      )}
      {!changes.length && (
        <EmptyState title="Новых событий пока нет" detail="Здесь появятся записи к вам, переносы и отмены." />
      )}
      {changes.map(item => {
        const { slot, visit } = item;
        const branch = branches.find(entry => entry.id === doctorFor(slot).branchId);
        const cancelled = visit.phase === 'cancelled';
        const moved = visit.slot.id !== slot.id;
        return (
          <Card key={item.id}>
            <View style={styles.row}>
              <Text style={[typography.label, styles.heading]}>{title[item.kind]}</Text>
              {!item.read && <Tag>Новое</Tag>}
            </View>
            <Text style={typography.body}>{demoPatientName} · {branch?.name} · {formatVisitDate(slot)}, {slot.time}</Text>
            {cancelled && item.kind !== 'cancelled' && <Text style={typography.muted}>Позже запись отменили</Text>}
            {!cancelled && moved && (
              <Text style={typography.muted}>Сейчас в расписании · {formatVisitDate(visit.slot)}, {visit.slot.time}</Text>
            )}
            {!cancelled && (
              <ActionButton label="К протоколу" variant="secondary" onPress={() => open(item)} />
            )}
            {cancelled && !item.read && (
              <ActionButton label="Отметить прочитанным" variant="secondary" onPress={() => markRead(item.id)} />
            )}
          </Card>
        );
      })}
      <ActionButton label="К расписанию" variant="secondary" onPress={back} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { flexShrink: 1 },
});
