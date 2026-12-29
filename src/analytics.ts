import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { dateKey, Settings } from './storage';

// 익명 사용 통계와 오류 기록(Expo Observe). 받는 곳: Expo 프로젝트의 Observe 탭, 90일 뒤 자동 삭제.
//
// 지킬 것: 쓴 글, 글자 수, 날짜별 기록, 알림 시간은 절대 보내지 않는다.
// 보내는 행동은 아래 UsageEvent 네 가지뿐이고, 값은 숫자와 예/아니요만 허용한다.
// 항목을 늘리면 src/legal.ts(처리방침, 고친 뒤 npm run policy), Play 데이터 보안 답변도 함께 고친다.
type UsageEvent =
  | 'app.day' // 앱을 연 날(하루 한 번)
  | 'writing.started' // 오늘 글을 쓰기 시작한 날(하루 한 번)
  | 'writing.goal' // 시간이나 분량 목표를 처음 채운 날(하루 한 번)
  | 'reminder.changed'; // 알림 스위치를 켜거나 끔

type Values = Record<string, number | boolean>;

// Expo Go와 웹 미리보기에는 모듈이 없다. 그때는 아무것도 보내지 않고 앱은 그대로 돌아간다.
type ObserveLib = typeof import('expo-observe');
let Observe: ObserveLib['Observe'] | null = null;
try {
  if (Platform.OS !== 'web' && requireOptionalNativeModule('ExpoObserve')) {
    Observe = (require('expo-observe') as ObserveLib).Observe;
  }
} catch {
  Observe = null;
}

let sharing = false;

// 설정의 '사용 통계 보내기'. 끄면 기기에 쌓아 둔 통계도 지워지고 오류 기록도 멈춘다.
export function setUsageSharing(on: boolean) {
  sharing = on;
  Observe?.setConsent(on ? 'granted' : 'not-granted').catch(() => {});
}

function send(name: UsageEvent, values: Values) {
  if (!sharing) return;
  try {
    Observe?.logEvent(name, { attributes: values });
  } catch {
    // 통계 때문에 글쓰기가 멈추면 안 된다.
  }
}

const KEY = 'usage';
type Usage = { first: string; sent: Partial<Record<UsageEvent, string>> };

// 'YYYY-MM-DD' 두 날짜 사이의 날 수
export function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000));
}

// 글자를 칠 때마다 불려도 저장소를 다시 읽지 않도록, 오늘 이미 처리한 항목을 기억해 둔다.
const done = new Map<UsageEvent, string>();
// 겹쳐 불려도 하루 한 번만 나가도록 차례로 처리한다.
let queue: Promise<unknown> = Promise.resolve();

// 하루 한 번만 보낸다. day = 이 기기에서 처음 쓴 날부터 며칠째인지(첫날 0). 며칠이나 계속 쓰는지 볼 때 쓴다.
export function trackDaily(name: Exclude<UsageEvent, 'reminder.changed'>, settings: Settings, extra: Values = {}) {
  if (!Observe || !sharing) return;
  const now = dateKey();
  if (done.get(name) === now) return;
  done.set(name, now);
  queue = queue
    .then(async () => {
      const today = now;
      const raw = await AsyncStorage.getItem(KEY);
      const u: Usage = raw ? JSON.parse(raw) : { first: today, sent: {} };
      if (u.sent[name] === today) return;
      u.sent[name] = today;
      await AsyncStorage.setItem(KEY, JSON.stringify(u));
      send(name, { day: daysBetween(u.first, today), reminder: settings.reminderEnabled, ...extra });
    })
    .catch(() => {});
}

export function trackReminder(on: boolean) {
  send('reminder.changed', { on });
}
