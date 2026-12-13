import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@react-native-vector-icons/feather';
import { useDemoWorkspace } from './DemoWorkspace';
import { ActionButton, Card, typography } from './ui';
import { color } from './theme';

export function RestoreWorkspace() {
  const {mode,retryLoad,openTemporary}=useDemoWorkspace();
  const [confirm,setConfirm]=useState(false);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.panel}>
        <View style={styles.container}>
          <Card>
            <Feather name="hard-drive" size={28} color={color.accent} />
            <Text accessibilityRole="header" style={typography.subtitle}>
              {mode==='damaged' ? 'Не удалось открыть сохранённую копию' : 'Память устройства недоступна'}
            </Text>
            <Text style={typography.body}>Записи и черновики на устройстве оставлены без изменений. Попробуйте загрузить их ещё раз.</Text>
            <ActionButton label="Повторить загрузку" onPress={retryLoad}/>
            {confirm && <Text style={typography.muted}>Временная версия откроется с примерами. Все её изменения исчезнут при перезапуске приложения.</Text>}
            <ActionButton label={confirm?'Открыть без сохранения':'Временный режим'} variant="secondary"
              onPress={()=>confirm?openTemporary():setConfirm(true)}/>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function SaveNotice() {
  const {mode,saveStatus,retrySave}=useDemoWorkspace();
  if(mode!=='temporary' && saveStatus!=='failed')return null;
  return (
    <View style={styles.warning} accessibilityLiveRegion="polite">
      <Text style={[typography.small,{color:color.amberText}]}>
        {mode==='temporary'?'Временный режим. Изменения исчезнут при перезапуске.':'Не удалось сохранить изменения на устройстве. Оставьте приложение открытым и повторите сохранение.'}
      </Text>
      {mode!=='temporary' && <ActionButton compact label="Повторить сохранение" variant="secondary" onPress={retrySave}/>}
    </View>
  );
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:color.background},
  panel:{flexGrow:1,justifyContent:'center',padding:20},
  container:{width:'100%',maxWidth:520,alignSelf:'center'},
  warning:{gap:7,padding:10,borderRadius:14,backgroundColor:color.amberBackground},
});
