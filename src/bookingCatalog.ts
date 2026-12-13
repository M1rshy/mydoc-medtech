import { clinicOf, doctors, services, type BranchId, type ServiceId } from './demo.ts';

export type ClinicScope = BranchId | 'all';
export type BookingPreset = { branchId?: ClinicScope; query?: string; doctorId?: string; serviceId?: ServiceId };

export function findBookingDoctors(branchId: ClinicScope, query: string) {
  const normalize = (text: string) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const parts = normalize(query).split(/\s+/).filter(Boolean);
  return doctors.filter(doctor => {
    if (branchId !== 'all' && doctor.branchId !== branchId) return false;
    const specialty = services.find(service => service.id === doctor.serviceId);
    const place = clinicOf(doctor.branchId);
    const text = normalize([doctor.name, specialty?.name, place.title, place.branch.description, place.branch.address, doctor.branchId].join(' '));
    return parts.every(part => text.includes(part));
  });
}

export function calendarMonthDays(month: string): (string | null)[] {
  const [year, number] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const cells: (string | null)[] = Array((first.getUTCDay() + 6) % 7).fill(null);
  const total = new Date(Date.UTC(year, number, 0)).getUTCDate();
  for (let day = 1; day <= total; day++) cells.push(month + '-' + String(day).padStart(2, '0'));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
