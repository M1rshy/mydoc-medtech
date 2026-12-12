import { StyleSheet, Text, View } from 'react-native';
import { branches, doctorFor, formatVisitDate, type PatientUpdate } from './demo';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';

const titles: Record<PatientUpdate['kind'], string> = {
  booked: 'Визит подтверждён',
  rescheduled: 'Визит перенесён',
  cancelled: 'Визит отменён',
  published: 'Заключение опубликовано',
};

export function PatientUpdates({ updates, open, markAllRead, back }: {
  updates: readonly PatientUpdate[];
  open: (update: PatientUpdate) => void;
  markAllRead: () => void;
  back: () => void;
}) {
  const unread = updates.some(update => !update.read);
  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Уведомления</Text>
      {unread && <ActionButton label="Отметить все прочитанными" variant="secondary" onPress={markAllRead} />}
      {updates.length === 0 && (
        <EmptyState title="Пока нет уведомлений" detail="Здесь появятся изменения визитов и новые заключения врача." />
      )}
      {updates.map(update => {
        const doctor = doctorFor(update.slot);
        const clinic = branches.find(branch => branch.id === doctor.branchId);
        return (
          <Card key={update.id}>
            <View style={styles.row}>
              <Text style={[typography.label, styles.heading]}>{titles[update.kind]}</Text>
              {!update.read && <Tag tone="green">Новое</Tag>}
            </View>
            <Text style={typography.body}>Визит {formatVisitDate(update.slot)} в {update.slot.time}</Text>
            <Text style={typography.muted}>{doctor.name} · {clinic?.name ?? doctor.branchId}</Text>
            <ActionButton
              label={update.kind === 'published' ? 'Открыть заключение' : 'К визитам'}
              variant="secondary"
              onPress={() => open(update)}
            />
          </Card>
        );
      })}
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  heading: { flexShrink: 1 },
});
