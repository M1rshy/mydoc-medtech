import { doctorFor, type ProtocolFields, type Slot } from './demo.ts';

type Key = keyof ProtocolFields;
type Entry = {
  id: Key;
  label: string;
  hint: string;
  required: boolean;
};

const common: readonly Entry[] = [
  { id: 'observation', label: 'Ход приёма', hint: 'Краткое описание демоприёма', required: true },
  { id: 'conclusion', label: 'Заключение', hint: 'Итог для пациента', required: true },
  { id: 'instructions', label: 'Назначения', hint: 'Необязательное поле', required: false },
  { id: 'recommendations', label: 'Рекомендации', hint: 'Необязательное поле', required: false },
];

// Only local fixtures. No field identifiers from the real clinic are assumed.
export function formFor(slot: Slot): { name: string; entries: readonly Entry[] } {
  if (doctorFor(slot).serviceId === 'cardiology') {
    return {
      name: 'Консультация кардиолога',
      entries: [
        { id: 'reason', label: 'Цель консультации', hint: 'Причина обращения в демопримере', required: false },
        ...common,
      ],
    };
  }
  return { name: 'Первичный приём', entries: common };
}

export function visibleSections(slot: Slot, fields: ProtocolFields) {
  return formFor(slot).entries.flatMap(field => {
    const value = fields[field.id]?.trim();
    return value ? [{ ...field, value }] : [];
  });
}
