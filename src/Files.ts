import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

type FileOptions = { mimeType: string; iosType: string; dialogTitle: string };

export async function offerFile(filename: string, contents: string, options: FileOptions) {
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([contents], { type: options.mimeType }));
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'download' as const;
  }

  if (!await Sharing.isAvailableAsync()) return 'unavailable' as const;
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(contents);
  await Sharing.shareAsync(file.uri, {
    mimeType: options.mimeType,
    UTI: options.iosType,
    dialogTitle: options.dialogTitle,
  });
  return 'share' as const;
}
