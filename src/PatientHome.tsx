import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import { LinearGradient } from 'expo-linear-gradient';
import { branches, doctorFor, doctors, formatVisitDate, services, upcomingVisits, visitHistory, type DemoData, type Visit } from './demo';
import { findBookingDoctors, type BookingPreset, type ClinicScope } from './bookingCatalog';
import { DoctorCard, SearchField } from './DiscoveryControls';
import { FeedbackButton, MotionSection } from './Motion';
import { Portrait } from './Portrait';
import { color, font } from './theme';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';

const scopes = [{ id: 'all', name: 'Все филиалы' }, ...branches] as const;

export function PatientHome({ data, visits, start, showVisits, showRecord, reschedule, favorite }: {
  data: DemoData;
  visits: Visit[];
  start: (preset?: BookingPreset) => void;
  showVisits: () => void;
  showRecord: (visitId: string) => void;
  reschedule: (visitId: string) => void;
  favorite: (doctorId: string) => void;
}) {
  const { width } = useWindowDimensions();
  const [scope, setScope] = useState<ClinicScope>('all');
  const [query, setQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const scoped = visits.filter(visit => scope === 'all' || doctorFor(visit.slot).branchId === scope);
  const next = upcomingVisits(scoped)[0];
  const latest = visitHistory(scoped)[0];
  const matching = findBookingDoctors(scope, query);
  const matches = onlySaved ? matching.filter(doctor => data.favoriteDoctorIds.includes(doctor.id)) : matching;
  const featured = next ? doctorFor(next.slot) : matches[0] ?? doctors.find(item => item.branchId === scope) ?? doctors[0];
  const featuredBranch = branches.find(item => item.id === featured.branchId);
  const featuredService = services.find(item => item.id === featured.serviceId);
  const book = () => start({ branchId: scope });
  const search = () => start({ branchId: scope, query });

  return (
    <>
      <SearchField value={query} change={setQuery} submit={search} />
      {!query.trim() && <>
      <LinearGradient
        colors={[color.surface, color.accentTint, color.rose]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroContent}>
          <Text style={styles.kicker}>{next ? 'Ближайший приём' : 'Запись к врачу'}</Text>
          <Text accessibilityRole="header" style={styles.editorial}>{featured.name}</Text>
          {next ? (
            <View style={styles.heroTags}>
              <Tag tone="neutral">{formatVisitDate(next.slot)}, {next.slot.time}</Tag>
              <Tag tone="neutral">{featuredBranch?.name} · {featuredService?.name}</Tag>
            </View>
          ) : (
            <Text style={typography.small}>{featuredService?.name} · {featuredBranch?.name} · {featuredService?.durationMinutes} мин</Text>
          )}
          <ActionButton compact label={next ? 'К приёмам' : 'Записаться на приём'} onPress={next ? showVisits : () => start({ doctorId: featured.id })} />
          {next?.phase === 'scheduled' && (
            <ActionButton compact label="Перенести" variant="secondary" onPress={() => reschedule(next.id)} />
          )}
        </View>
        <Portrait id={featured.id} name={featured.name} style={[styles.heroPortrait, width < 365 && styles.narrowPortrait]} />
      </LinearGradient>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={typography.subtitle}>Специальности</Text>
          <FeedbackButton accessibilityRole="button" style={styles.textButton} onPress={book}>
            <Text style={styles.link}>Все услуги</Text>
          </FeedbackButton>
        </View>
        <View style={styles.tiles}>
          {services.map(service => (
            <View key={service.id} style={[styles.tileCell, width >= 660 && styles.quarter]}>
              <FeedbackButton
                accessibilityRole="button"
                onPress={() => start({ branchId: scope, serviceId: service.id })}
                style={styles.tile}
              >
                <View style={styles.tileIcon}>
                  <Feather name={service.id === 'cardiology' ? 'heart' : 'activity'} size={22} color={color.accent} accessible={false} />
                </View>
                <Text style={typography.label}>{service.name}</Text>
                <Text style={typography.small}>{service.durationMinutes} мин</Text>
              </FeedbackButton>
            </View>
          ))}
          {branches.map(branch => (
            <View key={branch.id} style={[styles.tileCell, width >= 660 && styles.quarter]}>
              <FeedbackButton
                accessibilityRole="button"
                accessibilityState={{ selected: scope === branch.id }}
                onPress={() => setScope(scope === branch.id ? 'all' : branch.id)}
                style={[styles.tile, scope === branch.id && styles.tileSelected]}
              >
                <View style={styles.tileIcon}>
                  <Feather name="map-pin" size={22} color={color.accent} accessible={false} />
                </View>
                <Text style={typography.label}>Филиал {branch.name}</Text>
                <Text style={typography.small}>{branch.description}</Text>
              </FeedbackButton>
            </View>
          ))}
        </View>
      </View>

      </>}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={typography.subtitle}>{query.trim() ? 'Результаты поиска' : 'Врачи клиники'}</Text>
          <FeedbackButton accessibilityRole="button" style={styles.textButton} onPress={search}>
            <Text style={styles.link}>Выбрать время</Text>
          </FeedbackButton>
        </View>
        <View style={styles.chips}>
          {scopes.map(item => (
            <FeedbackButton
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: scope === item.id }}
              onPress={() => setScope(item.id)}
              style={[styles.chip, scope === item.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, scope === item.id && styles.chipActiveText]}>{item.name}</Text>
            </FeedbackButton>
          ))}
          <FeedbackButton
            accessibilityRole="button"
            accessibilityState={{ selected: onlySaved }}
            accessibilityLabel="Только избранные"
            onPress={() => setOnlySaved(value => !value)}
            style={[styles.chip, onlySaved && styles.chipActive]}
          >
            <Text style={[styles.chipText, onlySaved && styles.chipActiveText]}>Избранные · {data.favoriteDoctorIds.length}</Text>
          </FeedbackButton>
        </View>
        <MotionSection key={scope + String(onlySaved)} style={styles.section}>
        {matches.length ? matches.map(doctor => (
          <DoctorCard
            key={doctor.id}
            doctor={doctor}
            data={data}
            open={() => start({ doctorId: doctor.id })}
            favorite={() => favorite(doctor.id)}
          />
        )) : onlySaved ? (
          <>
            <EmptyState title="Избранных врачей здесь нет" detail="Нажмите на звезду рядом с именем врача, чтобы быстро найти его в следующий раз." />
            <ActionButton label="Показать всех врачей" variant="secondary" onPress={() => { setOnlySaved(false); setQuery(''); setScope('all'); }} />
          </>
        ) : <EmptyState title="Врачи не найдены" detail="Попробуйте другое имя, специальность или филиал." />}
        </MotionSection>
      </View>

      {latest && !query.trim() && (
        <Card>
          <View style={styles.result}>
            <View style={styles.tileIcon}>
              <Feather name="file-text" size={22} color={color.accent} accessible={false} />
            </View>
            <View style={styles.heroContent}>
              <Text style={typography.label}>Медицинские результаты</Text>
              <Text style={typography.small}>{doctorFor(latest.slot).name} · {formatVisitDate(latest.slot)}</Text>
            </View>
          </View>
          <ActionButton compact label="Читать заключение" variant="secondary" onPress={() => showRecord(latest.id)} />
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row', alignItems: 'center', gap: 11, padding: 15, borderRadius: 25,
    borderColor: color.line, borderWidth: 1, boxShadow: '0 8px 24px rgba(117, 73, 87, 0.08)',
  },
  heroContent: { flex: 1, minWidth: 0, gap: 7 },
  kicker: { fontFamily: font.bold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: color.accent },
  editorial: { fontFamily: font.editorial, color: color.text, fontSize: 27, lineHeight: 32, paddingRight: 4 },
  heroPortrait: { width: 128, height: 165, borderRadius: 19, borderWidth: 2, borderColor: color.white },
  narrowPortrait: { width: 91, height: 132 },
  heroTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  section: { gap: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  link: { color: color.accent, fontFamily: font.bold, fontSize: 13, textAlign: 'right' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  tileCell: { width: '50%', paddingHorizontal: 4, paddingBottom: 8 },
  quarter: { width: '25%' },
  tile: {
    minHeight: 111, gap: 5, alignItems: 'center', justifyContent: 'center', padding: 8,
    borderRadius: 21, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line,
  },
  tileSelected: { borderColor: color.accent, backgroundColor: color.background },
  tileIcon: {
    width: 43, height: 43, borderRadius: 15, alignItems: 'center',
    justifyContent: 'center', backgroundColor: color.accentTint, borderColor: color.line, borderWidth: 1,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 44, justifyContent: 'center', borderColor: color.line, borderWidth: 1,
    backgroundColor: color.surface, borderRadius: 22, paddingHorizontal: 13,
  },
  chipActive: { borderColor: color.accent, backgroundColor: color.accentTint },
  chipText: { color: color.muted, fontSize: 12, fontFamily: font.semibold },
  chipActiveText: { color: color.accent, fontFamily: font.bold },
  result: { flexDirection: 'row', alignItems: 'center', gap: 11 },
});
