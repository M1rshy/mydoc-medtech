import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Animated, BackHandler, StyleSheet, Text, View } from 'react-native';
import {
  appointmentPrice, availableSlots, branches, clinicOf, doctorFor, doctors, earliestAvailableSlot, formatDate, formatVisitDate, services, visitTime,
  type DemoData, type ServiceId, type Slot, type Visit,
} from './demo';
import { BookingCalendar } from './BookingCalendar';
import { findBookingDoctors, type BookingPreset, type ClinicScope } from './bookingCatalog';
import { DoctorCard, DoctorOverview, SearchField } from './DiscoveryControls';
import { FeedbackButton, MotionSection, useAnimatedPosition } from './Motion';
import { color } from './theme';
import { ActionButton, Card, Choice, EmptyState, typography } from './ui';

const stepLabels = ['Услуга и филиал', 'Врач и время', 'Подтверждение'] as const;
const clinicOptions = [{ id: 'all', name: 'Все клиники' }, ...branches] as const;
type Step = 0 | 1 | 2;

export function Booking({ data, existingVisit, preset, cancel, backRef, confirm, scrollToTop }: {
  data: DemoData;
  existingVisit?: Visit;
  preset?: BookingPreset;
  cancel: () => void;
  backRef: RefObject<() => void>;
  confirm: (slotId: string) => void;
  scrollToTop: () => void;
}) {
  const existingDoctor = existingVisit ? doctorFor(existingVisit.slot) : undefined;
  const firstDoctor = existingDoctor ?? doctors.find(item => item.id === preset?.doctorId);
  const firstClinic = firstDoctor?.branchId ?? preset?.branchId ?? 'all';
  const firstService = firstDoctor?.serviceId ?? preset?.serviceId ?? null;
  const firstQuery = preset?.query ?? '';
  const entryStep = firstService || existingVisit ? 1 : 0;
  const [step, setStep] = useState<Step>(entryStep);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const [branchId, setBranchId] = useState<ClinicScope>(firstClinic);
  const [serviceId, setServiceId] = useState<ServiceId | null>(firstService);
  const [doctorId, setDoctorId] = useState(() => firstDoctor?.id ??
    findBookingDoctors(firstClinic, firstQuery).find(item => item.serviceId === firstService)?.id ?? '');
  const [slotId, setSlotId] = useState('');
  const [date, setDate] = useState('');
  const [query, setQuery] = useState(firstQuery);

  const service = services.find(candidate => candidate.id === serviceId);
  const fit = existingDoctor ? [existingDoctor] : findBookingDoctors(branchId, query);
  const serviceOptions = services.filter(candidate => fit.some(item => item.serviceId === candidate.id));
  const matchingDoctors = fit.filter(candidate => candidate.serviceId === serviceId);
  const doctor = matchingDoctors.find(candidate => candidate.id === doctorId);
  const branch = branches.find(candidate => candidate.id === doctor?.branchId);
  const openSlots = doctor ? availableSlots(data, doctor.id, existingVisit?.id) : [];
  const chosenSlot = openSlots.find(candidate => candidate.id === slotId);
  const activeDate = openSlots.some(slot => slot.date === date) ? date : openSlots[0]?.date;
  const daySlots = openSlots.filter(slot => slot.date === activeDate);
  const nearest = step === 1 && !existingVisit ? earliestAvailableSlot(data, matchingDoctors) : undefined;

  function goTo(next: Step) {
    setDirection(next < step ? -1 : 1);
    setStep(next);
    scrollToTop();
  }

  function chooseDoctor(id: string) {
    setDoctorId(id);
    setSlotId('');
    setDate('');
  }

  function openSchedule() {
    chooseDoctor(matchingDoctors[0]?.id ?? '');
    goTo(1);
  }

  function pickNearest(slot: Slot) {
    setDoctorId(slot.doctorId);
    setSlotId(slot.id);
    setDate(slot.date);
    goTo(2);
  }

  useLayoutEffect(() => {
    backRef.current = back;
    return () => { backRef.current = cancel; };
  });

  useFocusEffect(useCallback(() => {
    if (step === entryStep) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setDirection(-1);
      setStep(step === 2 ? 1 : 0);
      scrollToTop();
      return true;
    });
    return () => subscription.remove();
  }, [step, entryStep, scrollToTop]));

  function back() {
    if (step === 2) goTo(1);
    else if (step !== entryStep) goTo(0);
    else cancel();
  }

  return (
    <View style={styles.stack}>
      <View style={styles.heading}>
        <Text style={typography.title} accessibilityRole="header">
          {existingVisit ? 'Перенос приёма' : step === 1 && doctor ? 'Выберите дату и время' : 'Запись на приём'}
        </Text>
        <BookingProgress current={step - entryStep + 1} total={stepLabels.length - entryStep} label={stepLabels[step]} />
      </View>
      <MotionSection key={step} direction={direction} style={styles.stack}>
        {step === 0 && (
          <>
            <SearchField value={query} change={value => { setQuery(value); setServiceId(null); }} />
            <View style={styles.group}>
              <Text style={typography.subtitle} accessibilityRole="header">Клиника и филиал</Text>
              <View style={styles.times}>
                {clinicOptions.map(clinic => (
                  <Selection
                    key={clinic.id}
                    label={clinic.id === 'all' ? clinic.name : clinicOf(clinic.id).title}
                    selected={branchId === clinic.id}
                    choose={() => { setBranchId(clinic.id); setServiceId(null); }}
                  />
                ))}
              </View>
            </View>
            <View style={styles.group}>
              <Text style={typography.subtitle} accessibilityRole="header">Услуга</Text>
              {serviceOptions.length === 0 && (
                <EmptyState title="Ничего не найдено" detail="Измените поиск или выберите другой филиал." />
              )}
              {serviceOptions.map(candidate => {
                const names = query.trim() ? fit.filter(item => item.serviceId === candidate.id).map(item => item.name) : [];
                const duration = 'Первичный приём · ' + candidate.durationMinutes + ' мин';
                return (
                  <Choice
                    key={candidate.id}
                    title={candidate.name}
                    detail={names.length === 1 ? names[0] + ' · ' + duration : duration}
                    selected={serviceId === candidate.id}
                    onPress={() => setServiceId(candidate.id)}
                  />
                );
              })}
            </View>
            <ActionButton label="Показать расписание" disabled={!service} onPress={openSchedule} />
          </>
        )}

        {step === 1 && (
          <>
            {existingVisit && (
              <Card>
                <Text style={typography.label}>Текущая запись</Text>
                <Text style={typography.body}>{formatVisitDate(existingVisit.slot)}, {existingVisit.slot.time}</Text>
                <Text style={typography.muted}>{doctor?.name} · {branch?.name}</Text>
              </Card>
            )}
            {doctor && <DoctorOverview doctor={doctor} data={data} />}
            {activeDate ? (
              <>
                <BookingCalendar
                  slots={openSlots}
                  date={activeDate}
                  choose={day => {
                    setDate(day);
                    if (chosenSlot?.date !== day) setSlotId('');
                  }}
                />
                <Card>
                  <View style={styles.timeHeading}>
                    <Text style={typography.label}>{existingVisit ? 'Новое время' : 'Доступное время'}</Text>
                    <Text style={typography.small}>{formatDate(activeDate)}</Text>
                  </View>
                  <View style={styles.times}>
                    {daySlots.map(slot => (
                      <Selection
                        key={slot.id}
                        label={slot.time}
                        accessibilityLabel={formatVisitDate(slot) + ', ' + slot.time}
                        selected={slotId === slot.id}
                        choose={() => { setSlotId(slot.id); setDate(slot.date); }}
                      />
                    ))}
                  </View>
                </Card>
              </>
            ) : (
              <EmptyState
                title="Свободного времени нет"
                detail={existingVisit ? 'Текущая запись сохраняется.' : 'Выберите другого врача, филиал или услугу.'}
              />
            )}
            <ActionButton label="Продолжить" disabled={!chosenSlot} onPress={() => goTo(2)} />
            {nearest && (
              <View style={styles.nearest}>
                <Text style={typography.label}>Ближайшее свободное время</Text>
                <Text style={typography.body}>{formatVisitDate(nearest)}, {nearest.time} · {doctorFor(nearest).name}</Text>
                <Text style={typography.small}>{clinicOf(doctorFor(nearest).branchId).title} · {appointmentPrice(doctorFor(nearest)).toLocaleString('ru-KZ')} ₸</Text>
                <ActionButton compact variant="secondary" label="Выбрать ближайшее время" onPress={() => pickNearest(nearest)} />
              </View>
            )}
            {!existingVisit && matchingDoctors.length > 1 && (
              <View style={styles.group}>
                <Text style={typography.subtitle} accessibilityRole="header">Врачи и клиники</Text>
                {matchingDoctors.map(candidate => (
                  <DoctorCard
                    key={candidate.id}
                    doctor={candidate}
                    data={data}
                    selected={doctorId === candidate.id}
                    open={() => { chooseDoctor(candidate.id); scrollToTop(); }}
                  />
                ))}
              </View>
            )}
          </>
        )}

        {step === 2 && (
          <Card>
            <Text style={typography.subtitle}>{service?.name} · {doctor && clinicOf(doctor.branchId).title}</Text>
            <Text style={typography.body}>{doctor?.name} · {service?.durationMinutes} мин</Text>
            {existingVisit && (
              <Text style={typography.muted}>Текущее время · {formatVisitDate(existingVisit.slot)}, {existingVisit.slot.time}</Text>
            )}
            {chosenSlot && <Text style={typography.label}>{formatVisitDate(chosenSlot)}, {visitTime(chosenSlot)}</Text>}
            <Text style={typography.muted}>{branch?.address}</Text>
            {doctor && (
              <Text style={typography.body}>Стоимость в демо · {appointmentPrice(doctor).toLocaleString('ru-KZ')} ₸</Text>
            )}
            <Text style={typography.small}>Только на этом устройстве. Запись в клинике не создаётся, оплата не списывается.</Text>
            {!chosenSlot && <Text style={typography.muted}>Время занято. Вернитесь и выберите другое.</Text>}
            <ActionButton
              label={existingVisit ? 'Подтвердить перенос' : 'Подтвердить демозапись'}
              disabled={!chosenSlot}
              onPress={() => { if (chosenSlot) confirm(chosenSlot.id); }}
            />
          </Card>
        )}

        <ActionButton
          label={step === entryStep ? existingVisit ? 'К моим визитам' : 'В кабинет' : 'Назад'}
          variant="secondary"
          onPress={back}
        />
      </MotionSection>
    </View>
  );
}

function BookingProgress({ current, total, label }: { current: number; total: number; label: string }) {
  const [width, setWidth] = useState(0);
  const progress = useAnimatedPosition(current / total, 255);
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  const description = 'Шаг ' + current + ' из ' + total + ' · ' + label;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: current, text: description }}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={description}
    >
      <Text style={typography.muted}>{description}</Text>
      <View style={styles.progressTrack} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Animated.View
            style={[styles.progressFill, { transform: [{ translateX }] }]}
          />
        )}
      </View>
    </View>
  );
}

function Selection({
  label,
  accessibilityLabel,
  selected,
  choose,
}: {
  label: string;
  accessibilityLabel?: string;
  selected: boolean;
  choose: () => void;
}) {
  return (
    <FeedbackButton
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={choose}
      style={[styles.choice, selected && styles.choiceSelected]}
    >
      <Text style={[typography.label, selected && styles.choiceLabelSelected]}>{label}</Text>
    </FeedbackButton>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 15 },
  heading: { gap: 5 },
  progressTrack: { height: 5, marginTop: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: color.line },
  progressFill: { ...StyleSheet.absoluteFill, pointerEvents: 'none', borderRadius: 4, backgroundColor: color.accent },
  group: { gap: 8 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  nearest: { padding: 16, gap: 7, borderRadius: 15, backgroundColor: color.accentTint },
  choice: {
    minWidth: 70, minHeight: 46, paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 1, borderColor: color.line, borderRadius: 21, alignItems: 'center',
    justifyContent: 'center', backgroundColor: color.surface,
  },
  choiceSelected: { backgroundColor: color.accent, borderColor: color.accent },
  choiceLabelSelected: { color: color.white },
});
