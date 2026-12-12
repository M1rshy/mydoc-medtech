import { branches, doctorFor, services, type Visit } from './demo.ts';

export function visitCalendarEvent(visit: Visit) {
  const doctor = doctorFor(visit.slot);
  const branch = branches.find(candidate => candidate.id === doctor.branchId);
  const service = services.find(candidate => candidate.id === doctor.serviceId);
  const startDate = new Date(visit.slot.date + 'T' + visit.slot.time + ':00+05:00');
  const endDate = new Date(startDate.getTime() + (service?.durationMinutes ?? 30) * 60000);
  return {
    title: 'Демозапись MyDoc · ' + (service?.name ?? 'Приём'),
    location: branch?.name ?? doctor.branchId,
    notes: 'Врач: ' + doctor.name + '\n' + (branch?.address ?? '') + '\nДемонстрация. Запись в клинике не создана.',
    startDate,
    endDate,
  };
}

function escapeText(value: string) {
  return value.replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function dateValue(date: Date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

export function visitCalendarFile(visit: Visit, generatedAt = new Date()) {
  const event = visitCalendarEvent(visit);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MedTech Hackathon//MyDoc//RU',
    'BEGIN:VEVENT',
    'UID:' + visit.id + '@mydoc-demo.local',
    'DTSTAMP:' + dateValue(generatedAt),
    'DTSTART:' + dateValue(event.startDate),
    'DTEND:' + dateValue(event.endDate),
    'SUMMARY:' + escapeText(event.title),
    'LOCATION:' + escapeText(event.location),
    'DESCRIPTION:' + escapeText(event.notes),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
