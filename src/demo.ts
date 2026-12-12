export type Role = 'patient' | 'doctor';
export type DemoSession = { role: 'patient' } | { role: 'doctor'; doctorId: string };
export type BranchId = 'md' | 'md-2';
export type ServiceId = 'therapy' | 'cardiology';

export const branches = [
  { id: 'md', name: 'MD', description: 'Основной филиал', address: 'Демо · ул. Примерная, 1' },
  { id: 'md-2', name: 'MD-2', description: 'Второй филиал', address: 'Демо · ул. Примерная, 2' },
] as const;

export const services = [
  { id: 'therapy', name: 'Терапевт', durationMinutes: 30 },
  { id: 'cardiology', name: 'Кардиолог', durationMinutes: 40 },
] as const;

export type Doctor = {
  id: string;
  name: string;
  branchId: BranchId;
  serviceId: ServiceId;
};

export const doctors: readonly Doctor[] = [
  { id: 'sokolova', name: 'Анна Соколова', branchId: 'md', serviceId: 'therapy' },
  { id: 'omarov', name: 'Данияр Омаров', branchId: 'md', serviceId: 'cardiology' },
  { id: 'volkova', name: 'Ирина Волкова', branchId: 'md-2', serviceId: 'therapy' },
  { id: 'akhmetov', name: 'Мирас Ахметов', branchId: 'md-2', serviceId: 'cardiology' },
];

export type Slot = {
  id: string;
  doctorId: string;
  date: string;
  time: string;
};

const pastSlot: Slot = {
  id: 'visit-previous',
  doctorId: 'sokolova',
  date: '2026-12-09',
  time: '11:00',
};

export const slots: readonly Slot[] = [
  { id: 'md-t-17-1000', doctorId: 'sokolova', date: '2026-12-17', time: '10:00' },
  { id: 'md-t-17-1130', doctorId: 'sokolova', date: '2026-12-17', time: '11:30' },
  { id: 'md-t-18-1430', doctorId: 'sokolova', date: '2026-12-18', time: '14:30' },
  { id: 'md-c-18-1200', doctorId: 'omarov', date: '2026-12-18', time: '12:00' },
  { id: 'md-c-18-1500', doctorId: 'omarov', date: '2026-12-18', time: '15:00' },
  { id: 'md2-t-17-0930', doctorId: 'volkova', date: '2026-12-17', time: '09:30' },
  { id: 'md2-t-18-1030', doctorId: 'volkova', date: '2026-12-18', time: '10:30' },
  { id: 'md2-c-18-1330', doctorId: 'akhmetov', date: '2026-12-18', time: '13:30' },
  { id: 'md2-c-18-1450', doctorId: 'akhmetov', date: '2026-12-18', time: '14:50' },
  { id: 'md-t-21-0900', doctorId: 'sokolova', date: '2026-12-21', time: '09:00' },
  { id: 'md-c-21-0940', doctorId: 'omarov', date: '2026-12-21', time: '09:40' },
  { id: 'md2-t-22-1130', doctorId: 'volkova', date: '2026-12-22', time: '11:30' },
  { id: 'md2-c-23-1700', doctorId: 'akhmetov', date: '2026-12-23', time: '17:00' },
  { id: 'md-t-24-1500', doctorId: 'sokolova', date: '2026-12-24', time: '15:00' },
  { id: 'md2-t-25-1000', doctorId: 'volkova', date: '2026-12-25', time: '10:00' },
];

type PatientId = 'demo-patient';
const patientId: PatientId = 'demo-patient';

export const demoPatientName = 'Алия К.';
export const protocolTemplateName = 'Первичный приём';

export type ProtocolFields = {
  observation: string;
  conclusion: string;
  recommendations?: string;
};

export type Protocol = ProtocolFields & {
  status: 'draft' | 'published';
};

export type VisitPhase = 'scheduled' | 'in-progress' | 'completed' | 'cancelled';

export type Visit = {
  id: string;
  slot: Slot;
  patientId: PatientId;
  phase: VisitPhase;
  protocol: Protocol | null;
};

export const patientUpdateKinds = ['booked', 'rescheduled', 'cancelled', 'published'] as const;
export const patientUpdateLimit = 30;

export type PatientUpdate = {
  id: number;
  kind: typeof patientUpdateKinds[number];
  visitId: string;
  slot: Slot;
  read: boolean;
  doctorRead?: boolean;
};

export type DemoData = {
  visits: readonly Visit[];
  contactEmail: string;
  patientUpdates: readonly PatientUpdate[];
  favoriteDoctorIds: readonly string[];
};

export type Mutation = { ok: true; data: DemoData } | { ok: false; message: string };

export function createDemo(): DemoData {
  return {
    contactEmail: '',
    patientUpdates: [],
    favoriteDoctorIds: [],
    visits: [{
      id: pastSlot.id,
      slot: pastSlot,
      patientId,
      phase: 'completed',
      protocol: {
        status: 'published',
        observation: 'Тестовая запись о завершённом приёме.',
        conclusion: 'Демонстрационное заключение по приёму от 9 декабря.',
      },
    }],
  };
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', timeZone: 'UTC',
});

export function formatDate(date: string): string {
  return dateFormatter.format(new Date(date));
}

export function formatVisitDate(slot: Slot): string {
  return formatDate(slot.date);
}

function compareSlots(left: Slot, right: Slot): number {
  return left.date.localeCompare(right.date) || left.time.localeCompare(right.time);
}

function compareVisitTimes(left: Visit, right: Visit): number {
  return compareSlots(left.slot, right.slot);
}

export function upcomingVisits(visits: readonly Visit[]): Visit[] {
  return visits.filter(visit => visit.phase === 'scheduled' || visit.phase === 'in-progress').sort(compareVisitTimes);
}

export function visitHistory(visits: readonly Visit[]): Visit[] {
  return visits.filter(visit => visit.protocol?.status === 'published')
    .sort((left, right) => compareVisitTimes(right, left));
}

export function cancelledVisits(visits: readonly Visit[]): Visit[] {
  return visits.filter(visit => visit.phase === 'cancelled')
    .sort((left, right) => compareVisitTimes(right, left));
}

export function doctorFor(slot: Slot): Doctor {
  const doctor = doctors.find(candidate => candidate.id === slot.doctorId);
  if (!doctor) throw new Error('Unknown doctor for demo appointment');
  return doctor;
}

export function durationOf(slot: Slot): number {
  const doctor = doctorFor(slot);
  return services.find(service => service.id === doctor.serviceId)!.durationMinutes;
}

export function appointmentPrice(doctor: Doctor): number {
  const rates = { md: { therapy: 6500, cardiology: 7500 }, 'md-2': { therapy: 5200, cardiology: 7000 } };
  return rates[doctor.branchId][doctor.serviceId];
}

export function visitInterval(slot: Slot) {
  const [hour, minute] = slot.time.split(':').map(Number);
  const start = hour * 60 + minute;
  return { start, end: start + durationOf(slot) };
}

export function visitTime(slot: Slot): string {
  const { end } = visitInterval(slot);
  return slot.time + '–' + String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0');
}

export function overlaps(first: Slot, second: Slot): boolean {
  if (first.date !== second.date) return false;
  const a = visitInterval(first);
  const b = visitInterval(second);
  return a.start < b.end && b.start < a.end;
}

export function availableSlots(data: DemoData, doctorId: string, movingVisitId?: string): Slot[] {
  const reserved = data.visits.filter(visit => visit.phase !== 'cancelled');
  return slots.filter(slot => slot.doctorId === doctorId && !reserved.some(visit =>
    visit.slot.id === slot.id || (visit.id !== movingVisitId && overlaps(visit.slot, slot))
  )).sort(compareSlots);
}

export function toggleFavorite(data: DemoData, session: DemoSession | undefined, doctorId: string): Mutation {
  if (session?.role !== 'patient' || !doctors.some(doctor => doctor.id === doctorId)) {
    return { ok: false, message: 'Выберите врача в кабинете пациента.' };
  }
  const ids = data.favoriteDoctorIds;
  const favoriteDoctorIds = ids.includes(doctorId) ? ids.filter(id => id !== doctorId) : [...ids, doctorId];
  return { ok: true, data: { ...data, favoriteDoctorIds } };
}

export function earliestAvailableSlot(data: DemoData, matchingDoctors: readonly Doctor[]): Slot | undefined {
  return matchingDoctors.flatMap(doctor => availableSlots(data, doctor.id)).sort(compareSlots)[0];
}

function addPatientUpdate(data: DemoData, kind: PatientUpdate['kind'], visit: Visit): DemoData {
  const update: PatientUpdate = {
    id: (data.patientUpdates[0]?.id ?? 0) + 1,
    kind,
    visitId: visit.id,
    slot: visit.slot,
    read: false,
  };
  return { ...data, patientUpdates: [update, ...data.patientUpdates].slice(0, patientUpdateLimit) };
}

export function bookSlot(data: DemoData, role: Role, slotId: string): Mutation {
  if (role !== 'patient') return { ok: false, message: 'Этот раздел доступен пациенту.' };

  const slot = slots.find(candidate => candidate.id === slotId);
  if (!slot || !availableSlots(data, slot.doctorId).some(candidate => candidate.id === slotId)) {
    return { ok: false, message: 'Это время уже недоступно. Выберите другое.' };
  }

  const previousId = data.visits.some(visit => visit.id === slot.id);
  const id = previousId ? slot.id + ':' + (data.visits.length + 1) : slot.id;
  const visit: Visit = { id, slot, patientId, phase: 'scheduled', protocol: null };
  return { ok: true, data: addPatientUpdate({ ...data, visits: [visit, ...data.visits] }, 'booked', visit) };
}

export function rescheduleVisit(data: DemoData, role: Role, visitId: string, slotId: string): Mutation {
  if (role !== 'patient') return { ok: false, message: 'Этот раздел доступен пациенту.' };

  const visit = data.visits.find(candidate => candidate.id === visitId && candidate.patientId === patientId);
  if (!visit || visit.phase !== 'scheduled') {
    return { ok: false, message: 'Перенести можно предстоящий приём.' };
  }

  const slot = availableSlots(data, visit.slot.doctorId, visit.id).find(candidate => candidate.id === slotId);
  if (!slot) return { ok: false, message: 'Выберите другое свободное время у этого врача.' };

  const moved = { ...visit, slot };
  const visits = data.visits.map(candidate => candidate.id === visit.id ? moved : candidate);
  return { ok: true, data: addPatientUpdate({ ...data, visits }, 'rescheduled', moved) };
}

export function cancelVisit(data: DemoData, role: Role, visitId: string): Mutation {
  if (role !== 'patient') return { ok: false, message: 'Отменить визит может пациент.' };
  const visit = data.visits.find(candidate => candidate.id === visitId && candidate.patientId === patientId);
  if (!visit || visit.phase !== 'scheduled') {
    return { ok: false, message: 'Отменить можно только запланированный визит.' };
  }
  const cancelled: Visit = { ...visit, phase: 'cancelled', protocol: null };
  const visits = data.visits.map(candidate => candidate.id === visit.id ? cancelled : candidate);
  return { ok: true, data: addPatientUpdate({ ...data, visits }, 'cancelled', cancelled) };
}

export function markPatientUpdatesRead(data: DemoData, role: Role, updateId?: number): Mutation {
  if (role !== 'patient') return { ok: false, message: 'Эти уведомления доступны пациенту.' };
  const patientUpdates = data.patientUpdates.map(update =>
    !update.read && (updateId === undefined || update.id === updateId) ? { ...update, read: true } : update,
  );
  return { ok: true, data: { ...data, patientUpdates } };
}

export function updateContact(data: DemoData, email: string): Mutation {
  const contactEmail = email.trim();
  if (contactEmail && (contactEmail.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) {
    return { ok: false, message: 'Введите адрес в формате name@example.com.' };
  }
  return { ok: true, data: { ...data, contactEmail } };
}

export function patientVisits(data: DemoData): Visit[] {
  return data.visits
    .filter(visit => visit.patientId === patientId)
    .map(visit => ({
      ...visit,
      protocol: visit.protocol?.status === 'published' ? visit.protocol : null,
    }));
}

export function doctorVisits(data: DemoData, session: DemoSession | undefined, branchId: BranchId): Visit[] {
  if (session?.role !== 'doctor') return [];
  const doctor = doctors.find(candidate => candidate.id === session.doctorId && candidate.branchId === branchId);
  return doctor ? data.visits.filter(visit => visit.slot.doctorId === doctor.id) : [];
}

export function doctorBranches(session: DemoSession | undefined) {
  if (session?.role !== 'doctor') return [];
  const doctor = doctors.find(item => item.id === session.doctorId);
  return branches.filter(branch => branch.id === doctor?.branchId);
}

export function scheduleUpdates(data: DemoData, session: DemoSession | undefined) {
  const branch = doctorBranches(session)[0];
  if (!branch) return [];
  const visible = new Map(doctorVisits(data, session, branch.id).map(visit => [visit.id, visit]));
  return data.patientUpdates.flatMap(update => {
    const visit = visible.get(update.visitId);
    if (!visit || update.kind === 'published' || update.slot.doctorId !== visit.slot.doctorId) return [];
    return [{ id: update.id, kind: update.kind, slot: update.slot, visit, read: !!update.doctorRead }];
  });
}

export function markScheduleRead(data: DemoData, session: DemoSession | undefined, id?: number): Mutation {
  const allowed = new Set(scheduleUpdates(data, session).map(update => update.id));
  if (!doctorBranches(session).length || (id !== undefined && !allowed.has(id))) {
    return { ok: false, message: 'Уведомление недоступно.' };
  }
  const patientUpdates = data.patientUpdates.map(update =>
    allowed.has(update.id) && (id === undefined || update.id === id) ? { ...update, doctorRead: true } : update
  );
  return { ok: true, data: { ...data, patientUpdates } };
}

export function doctorPatientHistory(
  data: DemoData, session: DemoSession | undefined, branchId: BranchId, visitId: string,
): Visit[] {
  const encounter = doctorVisits(data, session, branchId).find(visit => visit.id === visitId && visit.phase !== 'cancelled');
  if (!encounter) return [];
  return visitHistory(data.visits.filter(visit =>
    visit.id !== visitId && visit.patientId === encounter.patientId && doctorFor(visit.slot).branchId === branchId
  ));
}

export function startVisit(data: DemoData, session: DemoSession | undefined, branchId: BranchId, visitId: string): Mutation {
  const visit = doctorVisits(data, session, branchId).find(candidate => candidate.id === visitId);
  if (!visit || visit.phase !== 'scheduled') {
    return { ok: false, message: 'Этот приём нельзя начать.' };
  }
  return {
    ok: true,
    data: {
      ...data,
      visits: data.visits.map(candidate => candidate.id === visit.id ? { ...candidate, phase: 'in-progress' } : candidate),
    },
  };
}

export function saveProtocol(
  data: DemoData,
  session: DemoSession | undefined,
  branchId: BranchId,
  visitId: string,
  fields: ProtocolFields,
  status: Protocol['status'],
): Mutation {
  const visit = doctorVisits(data, session, branchId).find(candidate => candidate.id === visitId);
  if (!visit) return { ok: false, message: 'У этого врача нет доступа к записи.' };
  if (visit.phase === 'cancelled') {
    return { ok: false, message: 'Этот приём отменён.' };
  }
  if (visit.phase === 'completed') {
    return { ok: false, message: 'Протокол уже опубликован.' };
  }

  const observation = fields.observation.trim();
  const conclusion = fields.conclusion.trim();
  const recommendations = fields.recommendations?.trim();
  if ([observation, conclusion, recommendations ?? ''].some(value => value.length > 400)) {
    return { ok: false, message: 'В одном поле допускается до 400 символов.' };
  }
  if (!observation && !conclusion && !recommendations) {
    return { ok: false, message: 'Заполните хотя бы одно поле.' };
  }
  if (status === 'published' && (!observation || !conclusion)) {
    return { ok: false, message: 'Перед публикацией заполните ход приёма и заключение.' };
  }

  const updated: Visit = {
    ...visit,
    phase: status === 'published' ? 'completed' : visit.phase,
    protocol: { status, observation, conclusion, ...(recommendations ? { recommendations } : {}) },
  };
  const next = { ...data, visits: data.visits.map(candidate => candidate.id === visitId ? updated : candidate) };
  return { ok: true, data: status === 'published' ? addPatientUpdate(next, 'published', updated) : next };
}
