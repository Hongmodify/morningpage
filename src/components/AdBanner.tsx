import { useEffect, useState } from 'react';
import { StyleSheet, TurboModuleRegistry, View } from 'react-native';

// 기록 화면 맨 아래 배너. 쓰기 화면에는 넣지 않는다.
// 맞춤형이 아닌 일반 광고만 요청한다. 광고로 가는 건 기기 광고 ID 등이고, 일기 내용은 절대 보내지 않는다.
// 자기 광고를 실제 ID로 누르면 계정이 정지될 수 있어, 비공개 테스트 동안은 스토어용 빌드도 테스트 광고를 쓴다.
// TODO(정식 공개 전): USE_TEST_ADS를 false로 바꾼다. 그래도 개발 중(__DEV__)에는 항상 테스트 광고가 나온다.
// TODO(iOS 출시 전): 애드몹에 iOS 앱을 추가하고 app.json의 iosAppId와 아래 IOS_UNIT을 바꾼다.
import { Platform } from 'react-native';
const USE_TEST_ADS = true;
const ANDROID_UNIT = 'ca-app-pub-3260761655971004/5509676966';
const IOS_UNIT: string | null = null;

// Expo Go에는 광고 모듈이 없다. 그때는 광고 없이 앱이 그대로 돌아가도록 모듈이 있을 때만 불러온다.
type AdsLib = typeof import('react-native-google-mobile-ads');
let Ads: AdsLib | null = null;
try {
  if (TurboModuleRegistry.get('RNGoogleMobileAdsModule')) {
    Ads = require('react-native-google-mobile-ads') as AdsLib;
  }
} catch {
  Ads = null;
}

let started: Promise<unknown> | null = null;

type Props = { background: string; bottomInset: number };

export default function AdBanner({ background, bottomInset }: Props) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!Ads) return;
    if (!started) started = Ads.default().initialize();
    started.then(() => setReady(true)).catch(() => setFailed(true));
  }, []);

  if (!Ads || !ready || failed) return <View style={{ height: bottomInset }} />;
  const { BannerAd, BannerAdSize, TestIds } = Ads;
  // 배너는 화면 너비로 요청하지만, 구글이 더 좁은 광고를 줄 때가 있다.
  // 그때도 양옆이 비어 보이지 않게 화면 맨 아래까지 한 색으로 채운다.
  return (
    <View style={[styles.wrap, { backgroundColor: background, paddingBottom: bottomInset }]}>
      <BannerAd
        unitId={
          __DEV__ || USE_TEST_ADS
            ? TestIds.ADAPTIVE_BANNER
            : (Platform.OS === 'android' ? ANDROID_UNIT : IOS_UNIT) ?? TestIds.ADAPTIVE_BANNER
        }
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center' },
});
