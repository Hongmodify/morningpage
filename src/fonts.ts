// 굵기 하나(400)만 불러와서 앱 크기를 줄인다.
import { NanumMyeongjo_400Regular } from '@expo-google-fonts/nanum-myeongjo/400Regular';
import { GowunBatang_400Regular } from '@expo-google-fonts/gowun-batang/400Regular';
import { Hahmlet_400Regular } from '@expo-google-fonts/hahmlet/400Regular';
import { SongMyung_400Regular } from '@expo-google-fonts/song-myung/400Regular';
import { GowunDodum_400Regular } from '@expo-google-fonts/gowun-dodum/400Regular';
import { NanumGothic_400Regular } from '@expo-google-fonts/nanum-gothic/400Regular';
import { NanumPenScript_400Regular } from '@expo-google-fonts/nanum-pen-script/400Regular';
import { NanumBrushScript_400Regular } from '@expo-google-fonts/nanum-brush-script/400Regular';
import { Gaegu_400Regular } from '@expo-google-fonts/gaegu/400Regular';
import { PoorStory_400Regular } from '@expo-google-fonts/poor-story/400Regular';
import type { FontKey } from './storage';

// 모두 SIL Open Font License 1.1이라 앱에 넣어 무료·유료 배포할 수 있다(글꼴 단독 판매만 금지).
// 화면 글자(제목, 버튼, 숫자)는 Pretendard. SIL OFL 1.1.
export const UI = {
  regular: 'Pretendard-Regular',
  medium: 'Pretendard-Medium',
  semibold: 'Pretendard-SemiBold',
  extrabold: 'Pretendard-ExtraBold',
};

export const FONT_ASSETS = {
  'Pretendard-Regular': require('../assets/fonts/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('../assets/fonts/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('../assets/fonts/Pretendard-SemiBold.otf'),
  'Pretendard-ExtraBold': require('../assets/fonts/Pretendard-ExtraBold.otf'),
  NanumMyeongjo_400Regular,
  GowunBatang_400Regular,
  Hahmlet_400Regular,
  SongMyung_400Regular,
  GowunDodum_400Regular,
  NanumGothic_400Regular,
  NanumPenScript_400Regular,
  NanumBrushScript_400Regular,
  Gaegu_400Regular,
  PoorStory_400Regular,
};

export type FontGroup = '바탕·명조' | '고딕·돋움' | '손글씨';

export const FONTS: {
  key: FontKey;
  label: string;
  group: FontGroup;
  family?: string;
  sizeBoost: number;
  // 자간. 글자 크기에 곱하는 비율이고, 없으면 글꼴 원래 자간을 그대로 쓴다.
  spacing?: number;
}[] = [
  // 글자 사이 빈틈을 재서 유난히 좁거나 넓은 글꼴만 자간을 맞춘다.
  { key: 'myeongjo', label: '나눔명조', group: '바탕·명조', family: 'NanumMyeongjo_400Regular', sizeBoost: 0 },
  { key: 'batang', label: '고운바탕', group: '바탕·명조', family: 'GowunBatang_400Regular', sizeBoost: 0 },
  { key: 'hahmlet', label: '함렛', group: '바탕·명조', family: 'Hahmlet_400Regular', sizeBoost: 0 },
  { key: 'songmyung', label: '송명', group: '바탕·명조', family: 'SongMyung_400Regular', sizeBoost: 0, spacing: 0.03 },
  { key: 'dodum', label: '고운돋움', group: '고딕·돋움', family: 'GowunDodum_400Regular', sizeBoost: 0 },
  { key: 'gothic', label: '나눔고딕', group: '고딕·돋움', family: 'NanumGothic_400Regular', sizeBoost: 0 },
  { key: 'system', label: '기기 기본 글꼴', group: '고딕·돋움', family: undefined, sizeBoost: 0 },
  // 손글씨체는 같은 크기에서 작아 보여서 조금 키운다.
  { key: 'pen', label: '나눔손글씨 펜', group: '손글씨', family: 'NanumPenScript_400Regular', sizeBoost: 6, spacing: 0.02 },
  { key: 'brush', label: '나눔손글씨 붓', group: '손글씨', family: 'NanumBrushScript_400Regular', sizeBoost: 6, spacing: 0.02 },
  { key: 'gaegu', label: '개구', group: '손글씨', family: 'Gaegu_400Regular', sizeBoost: 3, spacing: -0.04 },
  { key: 'poorstory', label: '푸어스토리', group: '손글씨', family: 'PoorStory_400Regular', sizeBoost: 2 },
];

export const FONT_GROUPS: FontGroup[] = ['바탕·명조', '고딕·돋움', '손글씨'];

export function fontStyle(key: FontKey, size: number) {
  const f = FONTS.find((x) => x.key === key) ?? FONTS[0];
  const fontSize = size + f.sizeBoost;
  return {
    fontFamily: f.family,
    fontSize,
    lineHeight: Math.round(fontSize * 1.7),
    // 0을 넣으면 iOS가 글꼴에 든 자간 보정까지 꺼서, 맞출 게 없으면 비워 둔다.
    letterSpacing: f.spacing ? fontSize * f.spacing : undefined,
  };
}
