import { Feather } from '@react-native-vector-icons/feather';
import { StyleSheet, Text, View } from 'react-native';
import { calendarMonthDays } from './bookingCatalog';
import { formatDate, type Slot } from './demo';
import { FeedbackButton } from './Motion';
import { color, font } from './theme';
import { Card, Tag, typography } from './ui';

const weekdays = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
const monthFormatter = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function BookingCalendar({ slots, date, choose }: { slots: readonly Slot[]; date: string; choose: (date: string) => void }) {
  const available = [...new Set(slots.map(slot => slot.date))].sort();
  const months = [...new Set(available.map(day => day.slice(0, 7)))];
  const month = date.slice(0, 7);
  const visibleDays = available.filter(day => day.startsWith(month));
  const visibleSet = new Set(visibleDays);
  const dates = calendarMonthDays(month);
  const monthIndex = months.indexOf(month);
  const title = monthFormatter.format(new Date(month + '-01T00:00:00Z'));
  const changeMonth = (index: number) => {
    const target = months[index];
    const next = available.find(day => day.startsWith(target));
    if (next) choose(next);
  };

  return (
    <Card>
      <View style={styles.monthHeader}>
        <Text style={[typography.label, styles.monthName]}>{title}</Text>
        {months.length === 1 ? <Tag>Доступно дней: {visibleDays.length}</Tag> : (
          <View style={styles.arrows}>
            {([-1, 1] as const).map(offset => {
              const next = monthIndex + offset;
              const disabled = next < 0 || next >= months.length;
              return (
                <FeedbackButton
                  key={offset}
                  accessibilityRole="button"
                  accessibilityLabel={offset < 0 ? 'Предыдущий месяц' : 'Следующий месяц'}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => changeMonth(next)}
                  style={[styles.arrow, disabled && styles.disabled]}
                >
                  <Feather name={offset < 0 ? 'chevron-left' : 'chevron-right'} size={17} color={color.accent} accessible={false} />
                </FeedbackButton>
              );
            })}
          </View>
        )}
      </View>
      <View style={styles.grid}>
        {weekdays.map(day => <Text key={day} style={styles.weekday}>{day}</Text>)}
        {dates.map((day, index) => (
          <View key={day ?? 'empty-' + index} style={styles.cell}>
            {day && (visibleSet.has(day) ? (
              <FeedbackButton
                accessibilityRole="button"
                accessibilityLabel={formatDate(day)}
                accessibilityState={{ selected: day === date }}
                onPress={() => choose(day)}
                style={[styles.day, styles.available, day === date && styles.selected]}
              >
                <Text style={[styles.dayText, day === date && styles.selectedText]}>{Number(day.slice(-2))}</Text>
              </FeedbackButton>
            ) : (
              <View style={styles.day}>
                <Text style={[styles.dayText, styles.disabled]}>{Number(day.slice(-2))}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  monthHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  monthName: { textTransform: 'capitalize' },
  arrows: { flexDirection: 'row', gap: 5 },
  arrow: { width: 44, height: 44, borderRadius: 18, backgroundColor: color.background, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    width: '14.285714%', paddingBottom: 5, textAlign: 'center', color: color.muted,
    fontFamily: font.bold, fontSize: 10,
  },
  cell: { width: '14.285714%', padding: 2 },
  day: { minHeight: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  available: { backgroundColor: color.accentTint },
  selected: { backgroundColor: color.accent },
  dayText: { fontFamily: font.semibold, color: color.text, fontSize: 13 },
  selectedText: { color: color.white, fontFamily: font.bold },
  disabled: { opacity: 0.55 },
});
