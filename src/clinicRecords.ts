import { branches, clinicOf, doctorFor, doctorVisits, type BranchId, type DemoData, type DemoSession } from './demo.ts';

export type RecordKind = 'lab' | 'document' | 'media';

export type ClinicRecord = {
  id: string;
  kind: RecordKind;
  branchId: BranchId;
  date: string;
  title: string;
  visitId?: string;
  fields: readonly { label: string; value: string }[];
};

const records: readonly ClinicRecord[] = [
  {
    id: 'md-lab-001', kind: 'lab', branchId: 'md', date: '2026-12-09',
    title: 'Лабораторный отчёт', visitId: 'visit-previous',
    fields: [
      { label: 'Материал', value: 'Демонстрационный образец MD-1' },
      { label: 'Состояние', value: 'Опубликован в медкарте' },
      { label: 'Сведения', value: 'Образец бланка для проверки просмотра и сохранения файла.' },
    ],
  },
  {
    id: 'md-visit-001', kind: 'document', branchId: 'md', date: '2026-12-09',
    title: 'Справка о посещении', visitId: 'visit-previous',
    fields: [
      { label: 'Услуга', value: 'Первичный приём' },
      { label: 'Специалист', value: 'Анна Соколова' },
      { label: 'Состояние', value: 'Посещение подтверждено в демо' },
    ],
  },
  {
    id: 'md2-lab-001', kind: 'lab', branchId: 'md-2', date: '2026-12-10',
    title: 'Отчёт лаборатории MD-2',
    fields: [
      { label: 'Материал', value: 'Демонстрационный образец MD-2' },
      { label: 'Состояние', value: 'Опубликован в медкарте' },
      { label: 'Сведения', value: 'Отдельный пример лабораторного отчёта второго филиала.' },
    ],
  },
  {
    id: 'md2-visit-001', kind: 'document', branchId: 'md-2', date: '2026-12-10',
    title: 'Подтверждение консультации',
    fields: [
      { label: 'Услуга', value: 'Консультация терапевта' },
      { label: 'Специалист', value: 'Ирина Волкова' },
      { label: 'Состояние', value: 'Консультация подтверждена в демо' },
    ],
  },
  {
    id: 'north-lab-001', kind: 'lab', branchId: 'north', date: '2026-12-11',
    title: 'Результат исследования «Север»',
    fields: [
      { label: 'Материал', value: 'Учебный образец С-3' },
      { label: 'Состояние', value: 'Отчёт доступен для просмотра' },
    ],
  },
  {
    id: 'north-visit-001', kind: 'document', branchId: 'north', date: '2026-12-11',
    title: 'Справка клиники «Север»',
    fields: [
      { label: 'Вид документа', value: 'Подтверждение посещения' },
      { label: 'Филиал', value: 'Центральный' },
    ],
  },
  {
    id:'md-study-001', kind:'media', branchId:'md', date:'2026-12-09', visitId:'visit-previous',
    title:'Материалы исследования',
    fields:[{label:'Учебный набор',value:'Снимок и короткое видео тестового объекта'}],
  },
];

export function linkedRecords(visit:import('./demo.ts').Visit):ClinicRecord[]{
  if(visit.phase!=='completed'||visit.protocol?.status!=='published'||visit.patientId!=='demo-patient')return [];
  return records.filter(r=>r.visitId===visit.id && r.branchId===doctorFor(visit.slot).branchId && r.date===visit.slot.date);
}

export function patientRecords(branchId: BranchId | 'all', kind?: RecordKind): ClinicRecord[] {
  return records.filter(item => (branchId === 'all' || item.branchId === branchId) && (!kind || item.kind === kind));
}

export function doctorRecords(data: DemoData, session: DemoSession | undefined, branchId: BranchId, visitId: string): ClinicRecord[] {
  const visit = doctorVisits(data, session, branchId).find(item => item.id === visitId && item.phase !== 'cancelled');
  return visit ? patientRecords(branchId) : [];
}

export function recordClinic(record: ClinicRecord): string {
  return branches.find(branch => branch.id === record.branchId)?.name ?? record.branchId;
}

export function recordText(record: ClinicRecord): string {
  return [
    'MyDoc · Демонстрационный документ',
    record.title,
    'Клиника: ' + clinicOf(record.branchId).clinic.name,
    'Филиал: ' + recordClinic(record),
    'Дата: ' + record.date,
    '',
    ...record.fields.map(field => field.label + ': ' + field.value),
    '',
  ].join('\n');
}

type Payment = { id: string; service: string; date: string; amount: number; status: 'paid' | 'pending' };
type Bonus = { id: string; label: string; date: string; points: number };
type Wallet = { payments: readonly Payment[]; bonuses: readonly Bonus[] };

const wallets: Record<BranchId, Wallet> = {
  north: {
    payments: [{ id: 'north-payment-01', service: 'Приём кардиолога', date: '2026-12-11', amount: 8200, status: 'paid' }],
    bonuses: [
      { id: 'north-bonus-01', label: 'За первый визит', date: '2026-12-11', points: 250 },
    ],
  },
  md: {
    payments: [
      { id: 'md-payment-01', service: 'Первичный приём', date: '2026-12-09', amount: 6500, status: 'paid' },
      { id: 'md-payment-02', service: 'Консультация', date: '2026-12-11', amount: 7500, status: 'pending' },
    ],
    bonuses: [
      { id: 'md-bonus-02', label: 'Бонусы за посещение', date: '2026-12-09', points: 150 },
      { id: 'md-bonus-01', label: 'Демонстрационное начисление', date: '2026-12-08', points: 1000 },
    ],
  },
  'md-2': {
    payments: [
      { id: 'md2-payment-01', service: 'Консультация терапевта', date: '2026-12-10', amount: 5200, status: 'paid' },
    ],
    bonuses: [
      { id: 'md2-bonus-02', label: 'Списание при посещении', date: '2026-12-10', points: -100 },
      { id: 'md2-bonus-01', label: 'Демонстрационное начисление', date: '2026-12-08', points: 500 },
    ],
  },
};

export function clinicWallet(branchId: BranchId) {
  const { payments, bonuses } = wallets[branchId];
  return { payments, bonuses, bonusBalance: bonuses.reduce((balance, item) => balance + item.points, 0) };
}
