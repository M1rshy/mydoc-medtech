import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { clinicWallet, recordClinic, recordText, type ClinicRecord } from './clinicRecords';
import { branches, formatDate, type BranchId } from './demo';
import { offerFile } from './Files';
import { FeedbackButton, MotionSection } from './Motion';
import { color } from './theme';
import { ActionButton, Card, EmptyState, Tag, typography } from './ui';

type FilterOption<Value extends string> = { value: Value; label: string };

export const branchOptions: readonly FilterOption<BranchId>[] = branches.map(branch => ({
  value: branch.id,
  label: branch.name,
}));

export function FilterChoices<Value extends string>({
  label,
  options,
  selected,
  choose,
}: {
  label: string;
  options: readonly FilterOption<Value>[];
  selected: Value;
  choose: (value: Value) => void;
}) {
  return (
    <View style={styles.stack}>
      <Text style={typography.label}>{label}</Text>
      <View style={styles.options}>
        {options.map(option => {
          const active = selected === option.value;
          return (
            <FeedbackButton
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => choose(option.value)}
              style={[styles.option, active && styles.active]}
            >
              <Text style={[styles.optionText, active && styles.activeText]}>{option.label}</Text>
            </FeedbackButton>
          );
        })}
      </View>
    </View>
  );
}

export function RecordList({ records, open }: { records: readonly ClinicRecord[]; open: (id: string) => void }) {
  if (!records.length) {
    return <EmptyState title="Файлов пока нет" detail="Здесь появятся анализы и документы выбранного филиала." />;
  }

  return (
    <View style={styles.list}>
      {records.map(record => (
        <Card key={record.id}>
          <Text style={typography.label}>{record.title}</Text>
          <Text style={typography.muted}>{recordClinic(record)} · {formatDate(record.date)}</Text>
          <ActionButton label="Открыть файл" variant="secondary" onPress={() => open(record.id)} />
        </Card>
      ))}
    </View>
  );
}

export function RecordDetails({ record, back }: { record: ClinicRecord; back: () => void }) {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await offerFile('mydoc-' + record.id + '.txt', recordText(record), {
        mimeType: 'text/plain;charset=utf-8',
        iosType: 'public.plain-text',
        dialogTitle: 'Сохранить документ',
      });
      if (result === 'download') setMessage({ text: 'Загрузка файла началась.' });
      if (result === 'unavailable') {
        setMessage({ text: 'На этом устройстве недоступно меню сохранения.', error: true });
      }
    } catch {
      setMessage({ text: 'Не удалось сохранить файл. Попробуйте ещё раз.', error: true });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Text style={typography.title} accessibilityRole="header">{record.title}</Text>
      <Text style={typography.muted}>{recordClinic(record)} · {formatDate(record.date)}</Text>
      <Card>
        <Tag tone="amber">Демонстрационный документ</Tag>
        {record.fields.map(field => (
          <View key={field.label} style={styles.field}>
            <Text style={typography.label}>{field.label}</Text>
            <Text style={typography.body}>{field.value}</Text>
          </View>
        ))}
      </Card>
      {message && (
        <Text accessibilityLiveRegion="polite" style={[typography.small, message.error && styles.error]}>
          {message.text}
        </Text>
      )}
      <ActionButton label={busy ? 'Готовим файл' : 'Сохранить файл'} onPress={save} disabled={busy} />
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

const moneyFormat = new Intl.NumberFormat('ru-KZ', { style: 'currency', currency: 'KZT', maximumFractionDigits: 0 });

export function ClinicWalletView({ back }: { back: () => void }) {
  const [branch, setBranch] = useState<BranchId>('md');
  const wallet = clinicWallet(branch);

  return (
    <>
      <Text style={typography.title} accessibilityRole="header">Платежи и бонусы</Text>
      <FilterChoices label="Филиал" options={branchOptions} selected={branch} choose={setBranch} />
      <MotionSection key={branch} style={styles.list}>
        <Card>
          <Text style={typography.label}>Бонусный баланс</Text>
          <Text style={styles.balance}>{wallet.bonusBalance.toLocaleString('ru-KZ')} баллов</Text>
          {wallet.bonuses.map(bonus => (
            <View key={bonus.id} style={styles.row}>
              <View style={styles.rowDetail}>
                <Text style={typography.body}>{bonus.label}</Text>
                <Text style={typography.small}>{formatDate(bonus.date)}</Text>
              </View>
              <Text style={typography.label}>{bonus.points > 0 ? '+' : ''}{bonus.points}</Text>
            </View>
          ))}
        </Card>
        <Text style={typography.subtitle} accessibilityRole="header">История платежей</Text>
        {wallet.payments.map(payment => (
          <Card key={payment.id}>
            <View style={styles.row}>
              <View style={styles.rowDetail}>
                <Text style={typography.label}>{payment.service}</Text>
                <Text style={typography.small}>{formatDate(payment.date)}</Text>
              </View>
              <Text style={typography.label}>{moneyFormat.format(payment.amount)}</Text>
            </View>
            <Tag tone={payment.status === 'paid' ? 'green' : 'amber'}>
              {payment.status === 'paid' ? 'Оплачено' : 'Ожидает оплаты'}
            </Tag>
          </Card>
        ))}
      </MotionSection>
      <ActionButton label="Назад" variant="secondary" onPress={back} />
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 6 },
  list: { gap: 12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: {
    minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center',
    borderRadius: 10, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface,
  },
  active: { backgroundColor: color.accentTint, borderColor: color.accent },
  optionText: { color: color.text, fontSize: 14, fontWeight: '600' },
  activeText: { color: color.accent, fontWeight: '700' },
  field: { gap: 3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  rowDetail: { flex: 1, gap: 2 },
  balance: { color: color.accent, fontSize: 27, fontWeight: '700' },
  error: { color: color.danger },
});
