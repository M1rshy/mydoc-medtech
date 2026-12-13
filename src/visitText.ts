import { formFor, visibleSections } from './protocolForm.ts';
import { clinicOf, doctorFor, formatVisitDate, services, visitTime, type Visit } from './demo.ts';

export function publishedText(visit: Visit): string {
  const report = visit.protocol;
  if (visit.phase !== 'completed' || report?.status !== 'published') return '';
  const doctor = doctorFor(visit.slot);
  const place = clinicOf(doctor.branchId);
  const service = services.find(item => item.id === doctor.serviceId);
  return [
    'MyDoc · Демо. Заключение врача',
    place.title + ' · ' + formatVisitDate(visit.slot) + ', ' + visitTime(visit.slot),
    doctor.name + ' · ' + service?.name,
    formFor(visit.slot).name,
    ...visibleSections(visit.slot, report).flatMap(row => ['', row.label, row.value]),
    '',
  ].join('\n');
}
