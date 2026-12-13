import { branches, doctorFor, services, type Visit } from './demo.ts';

export const reminderHours = [48, 2] as const;

export function visitCalendarEvent(visit: Visit, reminders = false, now = new Date()) {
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
    alarms: reminders ? reminderHours
      .filter(hours => startDate.getTime() - hours * 3_600_000 > now.getTime())
      .map(hours => ({ relativeOffset: -hours * 60 })) : [],
  };
}

function escapeText(value: string) {
  return value.replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function dateValue(date: Date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

// RFC 5545 folds lines after at most 75 bytes and never inside a UTF-8 character.
function fold(line: string) {
  let bytes = 0;
  let value = '';
  for (const char of line) {
    const code = char.codePointAt(0)!;
    const length = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (bytes + length > 75) {
      value += '\r\n ';
      bytes = 1;
    }
    value += char;
    bytes += length;
  }
  return value;
}

export function visitCalendarFile(visit: Visit, generatedAt = new Date(), reminders = false) {
  const event = visitCalendarEvent(visit, reminders, generatedAt);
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
    ...event.alarms.flatMap(alarm => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-PT' + (-alarm.relativeOffset / 60) + 'H',
      'DESCRIPTION:Напоминание о визите',
      'END:VALARM',
    ]),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n');
}
