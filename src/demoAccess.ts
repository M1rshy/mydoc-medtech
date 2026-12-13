import { demoPatientName, doctors, type DemoSession, type Doctor, type Role } from './demo.ts';

export type DemoLogin<Session extends DemoSession = DemoSession> = {
  name: string;
  phone: string;
  credential: string;
  session: Session;
};

export const patientLogin: DemoLogin<{ role: 'patient' }> = {
  name: demoPatientName,
  phone: '+7 000 000-00-01',
  credential: 'mydoc-demo',
  session: { role: 'patient' },
};

type DoctorLogin = DemoLogin<{ role: 'doctor'; doctorId: string }> & { doctor: Doctor };

export const doctorLogins: readonly DoctorLogin[] = doctors.filter(doctor => !doctor.principalId).map<DoctorLogin>((doctor, index) => ({
  name: doctor.name,
  phone: '+7 000 000-00-' + String(11 + index),
  credential: String(7101 + index),
  session: { role: 'doctor', doctorId: doctor.id },
  doctor,
}));

export function findDemoSession(role: Role, phone: string, credential: string): DemoSession | undefined {
  const number = phone.trim().replace(/[\s()+-]/g, '');
  const accounts: readonly DemoLogin[] = role === 'patient' ? [patientLogin] : doctorLogins;
  return accounts.find(account =>
    number === account.phone.replace(/\D/g, '') && credential.trim() === account.credential
  )?.session;
}
