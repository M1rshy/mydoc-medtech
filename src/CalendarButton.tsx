import { useRef, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import type { Visit } from './demo';
import { offerFile } from './Files';
import { color } from './theme';
import { ActionButton, typography } from './ui';
import { visitCalendarEvent, visitCalendarFile } from './visitCalendar';

export function CalendarButton({ visit }: { visit: Visit }) {
  const opening = useRef(false);
  const [busy, setBusy] = useState(false);
  const [reminders, setReminders] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();

  async function open() {
    if (opening.current) return;
    opening.current = true;
    setBusy(true);
    setStatus(undefined);
    try {
      if (Platform.OS !== 'web') {
        try {
          const { createEventInCalendarAsync } = await import('expo-calendar/legacy');
          const result = await createEventInCalendarAsync(visitCalendarEvent(visit, reminders));
          if (result.action === 'saved') {
            setStatus({ text: 'Визит добавлен. При переносе или отмене обновите событие в календаре.' });
          }
          return;
        } catch {
          // A calendar app may be unavailable. Keep the calendar file available to the user.
        }
      }
      const result = await offerFile('mydoc-' + visit.id.replace(/[^a-z0-9-]/gi, '-') + '.ics', visitCalendarFile(visit, new Date(), reminders), {
        mimeType: 'text/calendar',
        iosType: 'com.apple.ical.ics',
        dialogTitle: 'Сохранить событие',
      });
      setStatus(result === 'unavailable'
        ? { text: 'Календарь и меню сохранения недоступны на этом устройстве.', error: true }
        : { text: 'Откройте файл .ics в календаре. При переносе или отмене обновите событие.' });
    } catch {
      setStatus({ text: 'Не удалось открыть календарь. Попробуйте ещё раз.', error: true });
    } finally {
      opening.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 44 }}>
        <Text style={[typography.small, { flex: 1 }]}>Напомнить за 48 и 2 часа</Text>
        <Switch accessibilityLabel="Напоминания календаря за 48 и 2 часа" value={reminders}
          onValueChange={value => { setReminders(value); setStatus(undefined); }} disabled={busy}
          trackColor={{ true: color.accent, false: color.line }} />
      </View>
      {reminders && <Text style={typography.small}>Добавьте событие и проверьте напоминания в календаре телефона. Прошедшие напоминания пропускаются.</Text>}
      <ActionButton
        label={busy ? 'Открываем календарь' : 'Добавить в календарь'}
        variant="secondary"
        onPress={open}
        disabled={busy}
      />
      {status && (
        <Text accessibilityLiveRegion="polite" style={[typography.small, status.error && { color: color.danger }]}>
          {status.text}
        </Text>
      )}
    </View>
  );
}
