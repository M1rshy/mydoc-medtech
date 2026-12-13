import { useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Constants from 'expo-constants';
import { Feather } from '@react-native-vector-icons/feather';
import { color } from './theme';
import { ActionButton, Card, typography } from './ui';
import { parsePair, privateIP, type Pair } from './standWire';

export function Pairing({connect}:{connect:(pair:Pair)=>void}) {
  const [permission,request]=useCameraPermissions();
  const [manual,setManual]=useState(Platform.OS==='web');
  const initial=(Constants.expoConfig?.hostUri??'').split(':')[0];
  const [ip,setIp]=useState(privateIP(initial)?initial:'');
  const [code,setCode]=useState('');
  const [error,setError]=useState('');
  const [show,setShow]=useState(false);
  const lock=useRef(false);

  function accept(text:string) {
    if(lock.current)return;
    const valid=parsePair(text);
    if(!valid){setError('Нужен QR из окна расписания. Код для запуска Expo Go сюда не подходит.');return;}
    lock.current=true;
    Keyboard.dismiss();
    setShow(false);setCode('');setError('');
    connect(valid);
  }
  async function scan(){
    setError('');
    try{
      if(permission?.granted || (await request()).granted) {setShow(true);setManual(false);return;}
    }catch{}
    setManual(true);setError('Не удалось открыть камеру. Введите адрес и код с экрана компьютера.');
  }
  return (
    <>
      <Card>
        <View style={styles.title}>
          <Feather name="wifi" color={color.accent} size={22}/>
          <Text style={[typography.subtitle,{flex:1}]}>Подключить расписание</Text>
        </View>
        <Text style={typography.body}>На компьютере откройте START-SCHEDULE.cmd. Подключите телефон к тому же роутеру. Сканируйте QR-код из окна расписания.</Text>
        {show && permission?.granted && (
          <View style={styles.scanner}>
            <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}}
              onBarcodeScanned={event=>accept(event.data)}
              onMountError={()=>{setShow(false);setManual(true);setError('Камера недоступна. Используйте ручной ввод.');}}/>
          </View>
        )}
        <ActionButton label={show?'Закрыть камеру':'Сканировать QR-код'} onPress={()=>show?setShow(false):void scan()}/>
        <ActionButton label={manual?'Скрыть ручной ввод':'Ввести код вручную'} variant="secondary"
          onPress={()=>{setShow(false);setError('');setManual(!manual);}}/>
        {manual && (
          <>
            <Text style={typography.label}>Адрес компьютера</Text>
            <TextInput style={styles.input} value={ip} onChangeText={setIp} autoCapitalize="none" maxLength={15}
              accessibilityLabel="Адрес компьютера" placeholder="192.168.1.10" placeholderTextColor={color.muted}
              keyboardType={Platform.OS==='ios'?'numbers-and-punctuation':'default'} autoComplete="off" autoCorrect={false}/>
            <Text style={typography.label}>Код из окна расписания</Text>
            <TextInput style={styles.input} value={code} onChangeText={setCode} autoComplete="off" autoCapitalize="characters"
              autoCorrect={false} accessibilityLabel="Код подключения" maxLength={26} secureTextEntry placeholder="5 групп по 4 знака"
              placeholderTextColor={color.muted} onSubmitEditing={()=>accept('MYDOC1:'+ip+':'+code)}/>
            <ActionButton label="Подключиться" disabled={!parsePair('MYDOC1:'+ip+':'+code)} onPress={()=>accept('MYDOC1:'+ip+':'+code)}/>
          </>
        )}
        {!!error && <Text accessibilityRole="alert" style={typography.muted}>{error}</Text>}
      </Card>
      <Text style={typography.small}>Код действует только для текущего сеанса. Не вводите ключ MyDoc или пароль от кабинета. Для упражнений без интернета вернитесь к демозаписи на главной.</Text>
    </>
  );
}
const styles=StyleSheet.create({
  title:{gap:9,flexDirection:'row',alignItems:'center'},
  scanner:{overflow:'hidden',alignSelf:'center',width:'100%',maxWidth:300,aspectRatio:1,borderRadius:18,backgroundColor:color.text},
  input:{minHeight:48,borderColor:color.line,borderWidth:1,borderRadius:12,paddingHorizontal:14,color:color.text,fontSize:16},
});
