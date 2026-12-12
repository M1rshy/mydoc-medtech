import { doctors, services, type BranchId, type ServiceId } from './demo.ts';

export type ClinicScope = BranchId | 'all';
export type BookingPreset = { branchId?: ClinicScope; query?: string; doctorId?: string; serviceId?: ServiceId };

export function findBookingDoctors(branchId: ClinicScope, query: string) {
  const normalize = (text: string) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const search = normalize(query);
  return doctors.filter(doctor => {
    if (branchId !== 'all' && doctor.branchId !== branchId) return false;
    const specialty = services.find(service => service.id === doctor.serviceId);
    return normalize(doctor.name).includes(search) || normalize(specialty?.name ?? '').includes(search);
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
