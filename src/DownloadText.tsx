import { useRef, useState } from 'react';
import { Text } from 'react-native';
import { offerFile } from './Files';
import { color } from './theme';
import { ActionButton, typography } from './ui';

export function DownloadText({ filename, contents, label = 'Сохранить файл' }: {
  filename: string;
  contents: string;
  label?: string;
}) {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  if (!contents) return null;

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await offerFile(filename, contents, {
        mimeType: 'text/plain;charset=utf-8',
        iosType: 'public.plain-text',
        dialogTitle: 'Сохранить документ',
      });
      if (result === 'download') setMessage({ text: 'Загрузка файла началась.' });
      if (result === 'unavailable') setMessage({ text: 'На этом устройстве недоступно меню сохранения.', error: true });
    } catch {
      setMessage({ text: 'Не удалось сохранить файл. Попробуйте ещё раз.', error: true });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {message && (
        <Text accessibilityLiveRegion="polite" style={[typography.small, message.error && { color: color.danger }]}>
          {message.text}
        </Text>
      )}
      <ActionButton label={busy ? 'Готовим файл' : label} onPress={save} disabled={busy} />
    </>
  );
}
