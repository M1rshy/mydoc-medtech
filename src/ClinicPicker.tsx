import { useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@react-native-vector-icons/feather';
import { branches, clinicNames, clinicOf } from './demo';
import type { ClinicScope } from './bookingCatalog';
import { FeedbackButton, MotionSection } from './Motion';
import { Choice, typography } from './ui';
import { color } from './theme';

export type PatientScopeProps = { scope: ClinicScope; setScope: (scope: ClinicScope) => void };

export function ClinicPicker({ scope, setScope }: PatientScopeProps) {
  const [open, setOpen] = useState(false);
  const select = (next: ClinicScope) => { setScope(next); setOpen(false); };
  return (
    <View style={styles.box}>
      <FeedbackButton
        accessibilityRole="button"
        accessibilityLabel={'Выбор клиники. ' + clinicNames(scope)}
        aria-expanded={open}
        style={styles.trigger}
        onPress={() => { Keyboard.dismiss(); setOpen(value => !value); }}
      >
        <Feather name="map-pin" size={18} color={color.accent} accessible={false} />
        <Text style={[typography.label, styles.name]}>{clinicNames(scope)}</Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={20} color={color.accent} accessible={false} />
      </FeedbackButton>
      {open && (
        <MotionSection style={styles.content}>
          <Text style={typography.small}>Выбор действует для врачей, приёмов и медкарты.</Text>
          <Choice title="Все клиники" detail="Две демоклиники и три филиала" selected={scope === 'all'} onPress={() => select('all')} />
          {branches.map(branch => (
            <Choice key={branch.id} title={clinicOf(branch.id).title} detail={branch.address}
              selected={scope === branch.id} onPress={() => select(branch.id)} />
          ))}
        </MotionSection>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: color.surface, borderRadius: 20, borderWidth: 1, borderColor: color.line },
  name: { flex: 1, color: color.accent },
  trigger: { minHeight: 46, paddingHorizontal: 15, paddingVertical: 9, gap: 9, flexDirection: 'row', alignItems: 'center' },
  content: { gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
});
