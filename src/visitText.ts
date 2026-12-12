import { branches, doctorFor, formatVisitDate, services, visitTime, type Visit } from './demo.ts';

export function publishedText(visit: Visit): string {
  const report = visit.protocol;
  if (visit.phase !== 'completed' || report?.status !== 'published') return '';
  const doctor = doctorFor(visit.slot);
  const branch = branches.find(item => item.id === doctor.branchId);
  const service = services.find(item => item.id === doctor.serviceId);
  return [
    'MyDoc · Демо. Заключение врача',
    branch?.name + ' · ' + formatVisitDate(visit.slot) + ', ' + visitTime(visit.slot),
    doctor.name + ' · ' + service?.name,
    '', 'Ход приёма', report.observation,
    '', 'Заключение', report.conclusion,
    ...(report.recommendations ? ['', 'Рекомендации', report.recommendations] : []),
    '',
  ].join('\n');
}
