import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useEvent } from 'expo';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MotionSection } from './Motion';
import { ActionButton, Card, Tag, typography } from './ui';
import { color } from './theme';

const image=require('../assets/calibration-still.png');
const film=require('../assets/calibration-loop.mp4');

function StudyVideo(){
  const player=useVideoPlayer(film,p=>{p.muted=true;p.loop=false;});
  const { status }=useEvent(player,'statusChange',{status:player.status});
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{if(state!=='active')player.pause();});
    return ()=>sub.remove();
  },[player]);
  return (
    <>
      <VideoView player={player} style={styles.picture} contentFit="contain" nativeControls fullscreenOptions={{enable:true}} />
      <Text style={typography.small} accessibilityLiveRegion="polite">
        {status==='error'?'Видеоплеер недоступен. Сохраните файл для просмотра.':status==='loading'?'Открываем видео…':'5 секунд · MP4 · Без звука'}
      </Text>
    </>
  );
}

async function saveAsset(video:boolean) {
  const asset=Asset.fromModule(video?film:image);
  const filename=video?'mydoc-demo-study.mp4':'mydoc-demo-study.png';
  if (Platform.OS==='web') {
    const link=document.createElement('a');
    const response=await fetch(asset.uri);
    if(!response.ok)throw Error('file');
    const url=URL.createObjectURL(await response.blob());
    link.href=url;
    link.download=filename;
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return 'Файл передан в загрузки браузера.';
  }
  if(!await Sharing.isAvailableAsync()) throw Error('share');
  await asset.downloadAsync();
  if(!asset.localUri)throw Error('file');
  const local=new File(Paths.cache,filename);
  const source=new File(asset.localUri);
  if(source.uri!==local.uri){
    if(local.exists)local.delete();
    source.copy(local);
  }
  await Sharing.shareAsync(local.uri,{
    mimeType:video?'video/mp4':'image/png',UTI:video?'public.mpeg-4':'public.png',dialogTitle:'Сохранить материал',
  });
  return 'Для сохранения выберите папку в системном меню.';
}

export function StudyMedia(){
  const [video,setVideo]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [badImage,setBadImage]=useState(false);
  const focused=useIsFocused();
  const lock=useRef(false);
  async function save(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try {setMessage(await saveAsset(video));}
    catch {setMessage('Не удалось открыть меню сохранения. Проверьте доступное место и повторите.');}
    finally {lock.current=false;setBusy(false);}
  }
  return (
    <Card>
      <Tag tone="amber">Учебный материал</Tag>
      <Text style={typography.body}>Синтетический тестовый объект для проверки просмотра. Данных пациентов здесь нет.</Text>
      <View style={styles.controls}>
        {['Снимок','Видео'].map((name,i)=><View key={name} style={styles.option}>
          <ActionButton compact label={name} variant={video===(i===1)?'primary':'secondary'} disabled={busy}
            onPress={()=>{setVideo(i===1);setMessage('');}}/>
        </View>)}
      </View>
      <MotionSection key={video?'movie':'still'} direction={video?1:-1} style={styles.stack}>
        {video ? (focused && <StudyVideo/>) : <>
          <Image source={image} resizeMode="contain" style={styles.picture} accessibilityLabel="Тестовый объект с круглыми метками" onError={()=>setBadImage(true)}/>
          <Text style={typography.small}>{badImage?'Не удалось показать снимок. Попробуйте сохранить файл.':'768 × 512 · PNG'}</Text>
        </>}
      </MotionSection>
      <ActionButton label={busy?'Открываем файл…':video?'Сохранить видео':'Сохранить снимок'} disabled={busy} onPress={()=>void save()}/>
      {!!message&&<Text accessibilityLiveRegion="polite" style={typography.small}>{message}</Text>}
    </Card>
  );
}
const styles=StyleSheet.create({
  picture:{width:'100%',aspectRatio:1.5,backgroundColor:color.text,borderRadius:12,overflow:'hidden'},
  controls:{flexDirection:'row',gap:6,flexWrap:'wrap'},option:{minWidth:96,flexGrow:1},stack:{gap:7},
});
