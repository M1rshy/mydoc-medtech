import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import type { Role } from './demo';
import { FeedbackButton } from './Motion';
import { color, font } from './theme';

export const typography = StyleSheet.create({
  title: { color: color.text, fontSize: 29, fontFamily: font.bold, letterSpacing: -0.8 },
  subtitle: { color: color.text, fontSize: 20, fontFamily: font.bold, letterSpacing: -0.35 },
  label: { color: color.text, fontSize: 15, fontFamily: font.bold },
  body: { color: color.text, fontSize: 15, lineHeight: 23, fontFamily: font.regular },
  muted: { color: color.muted, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  small: { color: color.muted, fontSize: 12, lineHeight: 18, fontFamily: font.semibold },
});

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'light' | 'danger';
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <FeedbackButton
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        compact && styles.compact,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'light' && styles.light,
        variant === 'danger' && styles.danger,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, (variant === 'primary' || variant === 'danger') && styles.invertedText]}>{label}</Text>
    </FeedbackButton>
  );
}

export function Choice({
  title,
  detail,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <FeedbackButton
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.choice,
        selected && styles.choiceSelected,
      ]}
    >
      <View style={styles.choiceCopy}>
        <Text style={typography.label}>{title}</Text>
        {detail && <Text style={typography.small}>{detail}</Text>}
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioCenter} />}
      </View>
    </FeedbackButton>
  );
}

export function Tag({
  children,
  tone = 'green',
}: {
  children: ReactNode;
  tone?: 'green' | 'amber' | 'neutral';
}) {
  return (
    <View style={[styles.tag, tone === 'amber' && styles.amberTag, tone === 'neutral' && styles.neutralTag]}>
      <Text style={[styles.tagText, tone === 'amber' && styles.amberText, tone === 'neutral' && styles.neutralText]}>{children}</Text>
    </View>
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <Card>
      <Text style={typography.label}>{title}</Text>
      <Text style={typography.muted}>{detail}</Text>
    </Card>
  );
}

export function Segment({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ComponentProps<typeof Feather>['name'];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.segment, icon && styles.tab, selected && !icon && styles.segmentSelected, pressed && styles.segmentPressed,
      ]}
    >
      {icon && <Feather name={icon} size={17} color={selected ? color.accent : color.muted} accessible={false} />}
      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function RoleTabs({ role, choose }: { role: Role; choose: (role: Role) => void }) {
  return (
    <View style={styles.segmented}>
      <Segment label="Пациент" selected={role === 'patient'} onPress={() => choose('patient')} />
      <Segment label="Врач" selected={role === 'doctor'} onPress={() => choose('doctor')} />
    </View>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 23, backgroundColor: color.background },
  segment: {
    justifyContent: 'center', alignItems: 'center', minHeight: 44, paddingHorizontal: 12,
    paddingVertical: 6, borderRadius: 21,
  },
  tab: { flex: 1, minHeight: 53, gap: 3, paddingHorizontal: 4 },
  segmentSelected: { backgroundColor: color.accentTint },
  segmentText: { color: color.muted, fontSize: 12, fontFamily: font.semibold, textAlign: 'center' },
  segmentTextSelected: { color: color.accent, fontFamily: font.bold },
  segmentPressed: { opacity: 0.76 },
  card: {
    padding: 17, gap: 10, borderWidth: 1, borderColor: color.line,
    borderRadius: 22, backgroundColor: color.surface,
    boxShadow: '0 4px 17px rgba(75, 45, 59, 0.035)',
  },
  button: {
    minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingVertical: 10,
    paddingHorizontal: 15, borderRadius: 22, borderWidth: 1,
  },
  compact: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 8 },
  primary: { backgroundColor: color.accent, borderColor: color.accent },
  secondary: { backgroundColor: color.surface, borderColor: color.line },
  light: { backgroundColor: color.accentTint, borderColor: color.accentTint },
  danger: { backgroundColor: color.danger, borderColor: color.danger },
  buttonText: { color: color.text, fontSize: 14, fontFamily: font.bold, textAlign: 'center' },
  invertedText: { color: color.white },
  disabled: { opacity: 0.48 },
  choice: {
    minHeight: 58, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1,
    borderColor: color.line, backgroundColor: color.surface, borderRadius: 17,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  choiceSelected: { backgroundColor: color.accentTint, borderColor: color.accent },
  choiceCopy: { flex: 1, gap: 2 },
  radio: { height: 18, width: 18, borderRadius: 9, borderWidth: 1, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: color.accent },
  radioCenter: { height: 8, width: 8, borderRadius: 4, backgroundColor: color.accent },
  tag: { backgroundColor: color.greenBackground, borderRadius: 16, paddingHorizontal: 9, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { color: color.greenText, fontSize: 11, lineHeight: 16, fontFamily: font.bold },
  amberTag: { backgroundColor: color.amberBackground },
  amberText: { color: color.amberText },
  neutralTag: { backgroundColor: color.background },
  neutralText: { color: color.muted },
});
