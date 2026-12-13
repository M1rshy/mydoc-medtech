import {
  createDemo, doctorFor, doctors, overlaps, patientUpdateKinds, patientUpdateLimit, slots, updateContact,
  type DemoData, type PatientUpdate, type Protocol, type Visit,
} from './demo.ts';

const version = 3;
const phases = ['scheduled', 'in-progress', 'completed', 'cancelled'] as const;

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Unexpected demo storage record');
  }
  return value as Record<string, unknown>;
}

function readProtocol(input: unknown): Protocol | null {
  if (input === null) return null;
  const { status, observation, conclusion, recommendations, reason, instructions } = record(input);
  if (
    (status !== 'draft' && status !== 'published') ||
    typeof observation !== 'string' || observation.length > 400 ||
    typeof conclusion !== 'string' || conclusion.length > 400 ||
    (status === 'published' && (!observation.trim() || !conclusion.trim())) ||
    (reason !== undefined && (typeof reason !== 'string' || reason.length > 400)) ||
    (instructions !== undefined && (typeof instructions !== 'string' || instructions.length > 400)) ||
    (recommendations !== undefined && (typeof recommendations !== 'string' || recommendations.length > 400))
  ) throw new Error('Unexpected demo protocol');
  return { status, observation, conclusion, ...(reason ? { reason } : {}), ...(instructions ? { instructions } : {}), ...(recommendations ? { recommendations } : {}) };
}

export function encodeDemo(data: DemoData): string {
  return JSON.stringify({
    version,
    contactEmail: data.contactEmail,
    favoriteDoctorIds: data.favoriteDoctorIds,
    visits: data.visits.map(({ id, slot, phase, protocol }) => ({ id, slotId: slot.id, phase, protocol })),
    patientUpdates: data.patientUpdates.map(({ id, kind, visitId, slot, read, doctorRead }) =>
      ({ id, kind, visitId, slotId: slot.id, read, doctorRead })),
  });
}

export function decodeDemo(raw: string): DemoData {
  const saved = record(JSON.parse(raw));
  if ((saved.version !== 1 && saved.version !== 2 && saved.version !== version) || !Array.isArray(saved.visits) || typeof saved.contactEmail !== 'string') {
    throw new Error('Unexpected demo storage version');
  }

  const initial = createDemo();
  const favoriteDoctorIds = saved.version === version ? saved.favoriteDoctorIds : [];
  if (!Array.isArray(favoriteDoctorIds) || new Set(favoriteDoctorIds).size !== favoriteDoctorIds.length ||
      !favoriteDoctorIds.every(id => doctors.some(doctor => doctor.id === id))) throw new Error('Invalid favorite doctor');
  const profile = updateContact(initial, saved.contactEmail);
  if (!profile.ok) throw new Error('Unexpected demo contact');
  const original = initial.visits[0];
  const known = new Map([...slots, original.slot].map(slot => [slot.id, slot]));
  const ids = new Set<string>();
  const visits: Visit[] = [];

  for (const value of saved.visits) {
    const { id, slotId, phase: storedPhase, protocol: input } = record(value);
    const phase = phases.find(candidate => candidate === storedPhase);
    const slot = typeof slotId === 'string' ? known.get(slotId) : undefined;
    const protocol = readProtocol(input);
    if (
      typeof id !== 'string' || !id || ids.has(id) || !slot || !phase ||
      (phase !== 'cancelled' && visits.some(item => item.phase !== 'cancelled' && overlaps(item.slot, slot))) ||
      (protocol?.reason && doctorFor(slot).serviceId !== 'cardiology') ||
      (phase === 'cancelled' && protocol !== null) ||
      ((phase === 'completed') !== (protocol?.status === 'published'))
    ) throw new Error('Inconsistent demo visit');

    ids.add(id);
    // Older builds could keep a partially filled protocol on a scheduled visit.
    const safePhase = phase === 'scheduled' && protocol?.status === 'draft' ? 'in-progress' : phase;
    visits.push({ id, slot, phase: safePhase, protocol, patientId: original.patientId });
  }
  const storedUpdates = saved.version === 1 ? [] : saved.patientUpdates;
  if (!Array.isArray(storedUpdates) || storedUpdates.length > patientUpdateLimit) {
    throw new Error('Unexpected demo notifications');
  }
  const visitsById = new Map(visits.map(visit => [visit.id, visit]));
  const patientUpdates: PatientUpdate[] = [];
  let previousId = Number.POSITIVE_INFINITY;

  for (const entry of storedUpdates) {
    const { id, kind: storedKind, visitId, slotId, read, doctorRead } = record(entry);
    const kind = patientUpdateKinds.find(candidate => candidate === storedKind);
    const slot = typeof slotId === 'string' ? known.get(slotId) : undefined;
    const visit = typeof visitId === 'string' ? visitsById.get(visitId) : undefined;
    if (
      typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 || id >= previousId ||
      !kind || !slot || !visit || typeof read !== 'boolean' || slot.doctorId !== visit.slot.doctorId ||
      (doctorRead !== undefined && typeof doctorRead !== 'boolean') ||
      (kind === 'cancelled' && (visit.phase !== 'cancelled' || slot.id !== visit.slot.id)) ||
      (kind === 'published' && (visit.protocol?.status !== 'published' || slot.id !== visit.slot.id))
    ) throw new Error('Inconsistent demo notification');

    patientUpdates.push({ id, kind, visitId: visit.id, slot, read, ...(doctorRead ? { doctorRead: true } : {}) });
    previousId = id;
  }
  return { ...profile.data, visits, patientUpdates, favoriteDoctorIds };
}
