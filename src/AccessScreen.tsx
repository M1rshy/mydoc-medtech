import { useState } from 'react';
import { Image, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { branches, type Role } from './demo';
import { doctorLogins, patientLogin, type DemoLogin } from './demoAccess';
import { useDemoWorkspace } from './DemoWorkspace';
import { MotionSection } from './Motion';
import { color, font } from './theme';
import { ActionButton, Card, Choice, RoleTabs, Tag, typography } from './ui';

const icon = require('../assets/icon.png');

export function AccessScreen() {
  const { entryRole, signIn } = useDemoWorkspace();
  const [role, setRole] = useState<Role>(entryRole);
  const [phone, setPhone] = useState('');
  const [credential, setCredential] = useState('');
  const [picked, setPicked] = useState<DemoLogin>();
  const [showDoctors, setShowDoctors] = useState(false);
  const [error, setError] = useState(false);
  const isPatient = role === 'patient';
  const secretLabel = isPatient ? 'Пароль' : 'Демокод врача';

  function changeRole(next: Role) {
    if (role === next) return;
    Keyboard.dismiss();
    setRole(next);
    setPhone('');
    setCredential('');
    setPicked(undefined);
    setShowDoctors(false);
    setError(false);
  }

  function fill(account: DemoLogin) {
    Keyboard.dismiss();
    setPhone(account.phone);
    setCredential(account.credential);
    setPicked(account);
    setShowDoctors(false);
    setError(false);
  }

  function enter() {
    if (signIn(role, phone, credential)) {
      Keyboard.dismiss();
    } else {
      setError(true);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.page}>
          <LinearGradient colors={[color.accentTint, color.surface]} style={styles.hero}>
            <Image source={icon} style={styles.icon} accessible={false} />
            <View style={styles.heroCopy}>
              <Tag tone="amber">Демо</Tag>
              <Text accessibilityRole="header" style={typography.title}>Вход в MyDoc</Text>
              <Text style={typography.small}>Доступ на вымышленных данных</Text>
            </View>
          </LinearGradient>
          <RoleTabs role={role} choose={changeRole} />
          <MotionSection key={role} style={styles.form} direction={isPatient ? -1 : 1}>
            <Card>
              <Text style={typography.label}>Номер WhatsApp</Text>
              <TextInput
                accessibilityLabel="Номер WhatsApp"
                autoComplete="off"
                autoCorrect={false}
                keyboardType="phone-pad"
                maxLength={24}
                onChangeText={value => { setPhone(value); setPicked(undefined); setError(false); }}
                placeholder="+7 000 000-00-00"
                placeholderTextColor={color.muted}
                style={styles.input}
                value={phone}
              />
              <Text style={typography.label}>{secretLabel}</Text>
              <TextInput
                accessibilityLabel={secretLabel}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType={isPatient ? 'default' : 'number-pad'}
                maxLength={24}
                onChangeText={value => { setCredential(value); setError(false); }}
                onSubmitEditing={enter}
                placeholder={isPatient ? 'Демонстрационный пароль' : 'Четыре цифры'}
                placeholderTextColor={color.muted}
                returnKeyType="go"
                secureTextEntry
                style={styles.input}
                value={credential}
              />
              {picked && <Text style={typography.small}>Демопрофиль · {picked.name}</Text>}
              {error && (
                <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
                  Проверьте номер и данные для входа.
                </Text>
              )}
              <ActionButton label="Войти" disabled={!phone.trim() || !credential.trim()} onPress={enter} />
              {isPatient ? (
                <ActionButton label="Подставить данные пациента" variant="light" onPress={() => fill(patientLogin)} />
              ) : (
                <ActionButton
                  label={showDoctors ? 'Скрыть список врачей' : 'Выбрать демоврача'}
                  variant="light"
                  onPress={() => setShowDoctors(open => !open)}
                />
              )}
            </Card>
            {!isPatient && showDoctors && (
              <MotionSection style={styles.form}>
                <Text accessibilityRole="header" style={typography.subtitle}>Демопрофили врачей</Text>
                {doctorLogins.map(account => (
                  <Choice
                    key={account.doctor.id}
                    title={account.name}
                    detail={branches.find(branch => branch.id === account.doctor.branchId)?.name}
                    selected={picked === account}
                    onPress={() => fill(account)}
                  />
                ))}
              </MotionSection>
            )}
          </MotionSection>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.background },
  scroll: { paddingHorizontal: 15, paddingTop: 22, paddingBottom: 26, alignItems: 'center' },
  page: { width: '100%', maxWidth: 450, gap: 14 },
  hero: {
    borderRadius: 24, borderWidth: 1, borderColor: color.line, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  heroCopy: { flex: 1, gap: 3 },
  icon: { width: 57, height: 57, borderRadius: 15, flexShrink: 0 },
  form: { gap: 9 },
  input: {
    minHeight: 48, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 13,
    borderColor: color.line, borderWidth: 1, backgroundColor: color.background,
    color: color.text, fontFamily: font.semibold, fontSize: 16,
  },
  error: { color: color.danger, fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
});
