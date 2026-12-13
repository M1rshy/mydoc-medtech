import { Text, View } from 'react-native';
import type { ProtocolFields, Slot } from './demo';
import { visibleSections } from './protocolForm';
import { typography } from './ui';

// The patient and the doctor's preview use the exact same content and order.
export function ProtocolBody({ slot, fields }: { slot: Slot; fields: ProtocolFields }) {
  return (
    <>
      {visibleSections(slot, fields).map(row => (
        <View style={{ gap: 4 }} key={row.id}>
          <Text accessibilityRole="header" style={typography.label}>{row.label}</Text>
          <Text selectable style={typography.body}>{row.value}</Text>
        </View>
      ))}
    </>
  );
}
