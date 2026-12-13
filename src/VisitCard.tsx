import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { appointmentPrice, branches, clinicOf, demoPatientName, doctorFor, formatVisitDate, services, visitTime, type Visit } from './demo';
import { Card, Tag, typography } from './ui';
import { Portrait } from './Portrait';
import { color } from './theme';

const phaseLabels = {
  scheduled: 'Запланирован',
  'in-progress': 'Идёт приём',
  completed: 'Завершён',
  cancelled: 'Отменён',
} as const;

export function VisitCard({
  visit,
  status = phaseLabels[visit.phase],
  doctorView = false,
  children,
}: {
  visit: Visit;
  status?: string;
  doctorView?: boolean;
  children?: ReactNode;
}) {
  const doctor = doctorFor(visit.slot);
  const branch = branches.find(candidate => candidate.id === doctor.branchId);
  const service = services.find(candidate => candidate.id === doctor.serviceId);
  return (
    <Card>
      <View style={styles.row}>
        <Portrait id={doctorView ? 'patient' : doctor.id} name={doctorView ? demoPatientName : doctor.name} style={styles.avatar} />
        <View style={styles.copy}>
          <Text style={typography.label}>{doctorView ? demoPatientName : doctor.name}</Text>
          <Text style={typography.small}>{clinicOf(doctor.branchId).title}</Text>
          <Text style={typography.small}>{service?.name} · {service?.durationMinutes} мин</Text>
        </View>
        <Tag tone={visit.phase === 'cancelled' ? 'neutral' : status === 'Черновик' || visit.phase === 'in-progress' ? 'amber' : 'green'}>{status}</Tag>
      </View>
      <Text style={[typography.label, styles.date]}>{formatVisitDate(visit.slot)}, {visitTime(visit.slot)}</Text>
      {!doctorView && visit.phase === 'scheduled' && <Text style={typography.small}>{branch?.address} · {appointmentPrice(doctor).toLocaleString('ru-KZ')} ₸</Text>}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  avatar: { width: 42, height: 45, borderRadius: 13 },
  copy: { flex: 1, minWidth: 112, gap: 3 },
  date: { alignSelf: 'flex-start', color: color.accent, backgroundColor: color.accentTint, borderRadius: 13, paddingHorizontal: 10, paddingVertical: 6 },
});
