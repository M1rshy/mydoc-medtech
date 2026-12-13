import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { color, font } from './theme';

const photos: Readonly<Record<string, ImageSourcePropType>> = {
  sokolova: require('../assets/portraits/sokolova.jpg'),
  'omarov-north': require('../assets/portraits/omarov.jpg'),
  omarov: require('../assets/portraits/omarov.jpg'),
  volkova: require('../assets/portraits/volkova.jpg'),
  akhmetov: require('../assets/portraits/akhmetov.jpg'),
  patient: require('../assets/portraits/aliya.jpg'),
};

export function Portrait({ id, name, style }: { id: string; name: string; style: StyleProp<ViewStyle> }) {
  const source = photos[id];
  return (
    <View style={[styles.portrait, style]} accessible={false}>
      {source
        ? <Image source={source} resizeMode="cover" style={styles.photo} accessible={false} />
        : <Text style={styles.initials}>{name.split(' ').slice(0, 2).map(part => part[0]).join('')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  portrait: {
    overflow: 'hidden', flexShrink: 0, alignItems: 'center',
    justifyContent: 'center', backgroundColor: color.accentTint,
  },
  photo: { width: '100%', height: '100%' },
  initials: { color: color.accent, fontFamily: font.bold, fontSize: 17 },
});
