import { StyleSheet, Text, View } from 'react-native';
import { UI } from '../fonts';

// 웹 미리보기: 실제 광고는 휴대폰 앱에서만 나온다. 자리와 크기만 보여 준다.
export default function AdBanner({ background, bottomInset }: { background: string; bottomInset: number }) {
  return (
    <View style={[styles.box, { backgroundColor: background, marginBottom: bottomInset }]} accessibilityLabel="광고 자리">
      <Text style={styles.text}>광고 자리 (휴대폰 앱에서 배너 광고가 나와요)</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 56, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: UI.regular, fontSize: 12, color: '#8C8B87' },
});
