import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import { LinearGradient } from 'expo-linear-gradient';
import { appointmentPrice, availableSlots, branches, clinicOf, earliestAvailableSlot, formatVisitDate, services, type DemoData, type Doctor } from './demo';
import { FeedbackButton } from './Motion';
import { Portrait } from './Portrait';
import { color, font } from './theme';
import { Tag, typography } from './ui';

export function SearchField({ value, change, submit }: {
  value: string;
  change: (value: string) => void;
  submit?: () => void;
}) {
  return (
    <View style={styles.search}>
      <Feather name="search" size={19} color={color.muted} accessible={false} />
      <TextInput
        accessibilityLabel="Поиск врача или услуги"
        placeholder="Врач, услуга, клиника…"
        placeholderTextColor={color.muted}
        style={styles.input}
        value={value}
        onChangeText={change}
        autoCorrect={false}
        returnKeyType={submit ? 'search' : 'done'}
        onSubmitEditing={submit}
      />
      {value.length > 0 && (
        <FeedbackButton accessibilityRole="button" accessibilityLabel="Очистить поиск" onPress={() => change('')} style={styles.clear}>
          <Feather name="x-circle" size={18} color={color.accent} accessible={false} />
        </FeedbackButton>
      )}
      {submit && (
        <FeedbackButton
          accessibilityRole="button"
          accessibilityLabel="Подобрать врача"
          onPress={submit}
          style={styles.filter}
        >
          <Feather name="sliders" size={18} color={color.white} accessible={false} />
        </FeedbackButton>
      )}
    </View>
  );
}

export function DoctorCard({ doctor, data, open, selected, favorite }: {
  doctor: Doctor;
  data: DemoData;
  open: () => void;
  selected?: boolean;
  favorite?: () => void;
}) {
  const branch = branches.find(item => item.id === doctor.branchId);
  const service = services.find(item => item.id === doctor.serviceId);
  const next = earliestAvailableSlot(data, [doctor]);
  const clinic = branch?.name ?? doctor.branchId;
  const saved = data.favoriteDoctorIds.includes(doctor.id);
  return (
    <View>
    <FeedbackButton
      accessibilityRole="button"
      accessibilityLabel={doctor.name + ', ' + clinic + ', ' + (service?.name ?? '')}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={open}
      style={[styles.doctorCard, selected && styles.selected]}
    >
      <LinearGradient
        colors={[color.surface, selected ? color.accentTint : color.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.doctorContents}
      >
        <Portrait id={doctor.id} name={doctor.name} style={styles.thumb} />
        <View style={styles.copy}>
          <Text style={typography.label}>{doctor.name}</Text>
          <Text style={typography.small}>{clinicOf(doctor.branchId).title}</Text>
          <Text style={typography.small}>{service?.name} · {appointmentPrice(doctor).toLocaleString('ru-KZ')} ₸</Text>
          <Tag tone={next ? 'green' : 'neutral'}>
            {next ? formatVisitDate(next) + ' · ' + next.time : 'Нет свободных окон'}
          </Tag>
        </View>
        {favorite ? <View style={{ width: 26 }} /> :
          <Feather name={selected ? 'check-circle' : 'chevron-right'} size={18} color={color.accent} accessible={false} />}
      </LinearGradient>
    </FeedbackButton>
    {favorite && (
      <View style={styles.favoriteCorner}>
        <FeedbackButton
          accessibilityRole="button"
          accessibilityLabel={(saved ? 'Убрать из избранного · ' : 'Добавить в избранное · ') + doctor.name + ' · ' + clinic}
          accessibilityState={{ selected: saved }}
          style={[styles.favorite, saved && styles.favoriteActive]}
          onPress={favorite}
        >
          <Feather name="star" size={19} color={saved ? color.white : color.accent} accessible={false} />
        </FeedbackButton>
      </View>
    )}
    </View>
  );
}

export function DoctorOverview({ doctor, data }: { doctor: Doctor; data: DemoData }) {
  const clinic = branches.find(item => item.id === doctor.branchId);
  const service = services.find(item => item.id === doctor.serviceId);
  const times = [
    { label: 'Длительность', value: service ? service.durationMinutes + ' мин' : '—' },
    { label: 'Филиал', value: clinic?.name ?? doctor.branchId },
    { label: 'Свободно', value: String(availableSlots(data, doctor.id).length) },
  ];
  return (
    <LinearGradient
      colors={[color.surface, color.accentTint, color.rose]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.overview}
    >
      <View style={styles.overviewTop}>
        <View style={styles.copy}>
          <Text style={typography.small}>{clinic?.description}</Text>
          <Text style={styles.editorial}>{doctor.name}</Text>
          {service && <Tag tone="neutral">{service.name}</Tag>}
          <Text style={typography.label}>{appointmentPrice(doctor).toLocaleString('ru-KZ')} ₸</Text>
        </View>
        <Portrait id={doctor.id} name={doctor.name} style={styles.largePortrait} />
      </View>
      <View style={styles.stats}>
        {times.map(item => (
          <View style={styles.stat} key={item.label}>
            <Text style={styles.statLabel}>{item.label}</Text>
            <Text style={typography.label}>{item.value}</Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  favoriteCorner: { position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center', pointerEvents: 'box-none' },
  favorite: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  favoriteActive: { backgroundColor: color.accent },
  clear: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  search: {
    minHeight: 56, flexDirection: 'row', gap: 10, alignItems: 'center', paddingLeft: 15, paddingRight: 5,
    borderWidth: 1, borderColor: color.line, borderRadius: 25, backgroundColor: color.surface,
    boxShadow: '0 5px 18px rgba(117, 73, 87, 0.05)',
  },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: font.regular, fontSize: 14, color: color.text },
  filter: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 18, backgroundColor: color.accent,
  },
  doctorCard: { borderRadius: 22, overflow: 'hidden', borderColor: color.line, borderWidth: 1 },
  selected: { borderColor: color.accent },
  doctorContents: { padding: 12, flexDirection: 'row', gap: 11, alignItems: 'center' },
  thumb: { width: 68, height: 76, borderRadius: 15, borderColor: color.white, borderWidth: 1 },
  copy: { flex: 1, minWidth: 0, gap: 5 },
  overview: { borderRadius: 25, borderColor: color.line, borderWidth: 1, padding: 14, gap: 13 },
  overviewTop: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  editorial: { fontFamily: font.editorial, color: color.text, fontSize: 25, lineHeight: 31, paddingRight: 5 },
  largePortrait: { width: 106, height: 116, borderRadius: 17, borderColor: color.white, borderWidth: 2 },
  stats: { flexDirection: 'row', gap: 6 },
  stat: {
    flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 14,
    backgroundColor: color.surface, paddingHorizontal: 3, paddingVertical: 9, gap: 3,
  },
  statLabel: { fontFamily: font.semibold, color: color.muted, fontSize: 10, textAlign: 'center' },
});
