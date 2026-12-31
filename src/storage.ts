import { FONTS } from './fonts';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 하루에 한 편. 키는 기기 현지 날짜 'YYYY-MM-DD'.
export type Entry = {
  date: string;
  text: string;
  // 타이머로 쓴 누적 시간(초)
  elapsedSec?: number;
  createdAt: number;
  updatedAt: number;
};

export type ThemeKey = 'light' | 'dark';

export type FontKey =
  | 'system'
  | 'myeongjo'
  | 'batang'
  | 'hahmlet'
  | 'songmyung'
  | 'dodum'
  | 'gothic'
  | 'pen'
  | 'brush'
  | 'gaegu'
  | 'poorstory';

export type Settings = {
  fontKey: FontKey;
  fontSize: number;
  theme: ThemeKey;
  goalChars: number;
  goalMinutes: number;
  reminderEnabled: boolean;
  // 0=일 ... 6=토 (JS Date.getDay 기준)
  reminderDays: number[];
  reminderHour: number;
  reminderMinute: number;
  // 익명 사용 통계와 오류 기록 보내기(글 내용은 보내지 않는다)
  shareUsage: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  fontKey: 'myeongjo',
  fontSize: 18,
  theme: 'light',
  // 손글씨 세 쪽을 한글 타이핑으로 옮긴 추측값
  goalChars: 1500,
  goalMinutes: 45,
  reminderEnabled: false,
  reminderDays: [1, 2, 3, 4, 5],
  reminderHour: 7,
  reminderMinute: 0,
  shareUsage: true,
};

const SETTINGS_KEY = 'settings';

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// 일기 저장은 플랫폼마다 다르다.
// 휴대폰: 기기 안 SQLite 데이터베이스(entries.ts). 웹 미리보기: 브라우저 저장소(entries.web.ts).
export { getEntry, saveEntry, listEntries, mergeEntries } from './entries';
import { deleteEntry as removeEntry } from './entries';

// 지운 날짜와 시각. 열려 있던 쓰기 화면이 닫히면서(또는 앱이 뒤로 가면서) 지운 글을 다시 저장하는 것을 막는다.
const deletedAt = new Map<string, number>();
export async function deleteEntry(date: string): Promise<void> {
  deletedAt.set(date, Date.now());
  await removeEntry(date);
}
export function wasDeletedSince(date: string, since: number): boolean {
  return (deletedAt.get(date) ?? 0) >= since;
}

export async function getSettings(): Promise<Settings> {
  let stored: Partial<Settings>;
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    stored = JSON.parse(raw);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw new Error('settings: invalid');
  } catch {
    // 설정을 읽지 못해도 글은 쓸 수 있게 기본값으로 연다. 사용 통계를 껐었는지 알 수 없으니 보내지 않는다.
    // 저장된 값은 여기서 덮어쓰지 않는다.
    return { ...DEFAULT_SETTINGS, shareUsage: false };
  }
  const s: Settings = { ...DEFAULT_SETTINGS, ...stored };
  // 예전 버전에서 저장한 값이 지금 목록에 없으면 기본값으로 되돌린다(선택 표시가 사라지는 문제 방지).
  if (!FONTS.some((f) => f.key === s.fontKey)) s.fontKey = DEFAULT_SETTINGS.fontKey;
  if (s.theme !== 'light' && s.theme !== 'dark') s.theme = DEFAULT_SETTINGS.theme;
  if (typeof s.fontSize !== 'number' || s.fontSize < 14 || s.fontSize > 28) s.fontSize = DEFAULT_SETTINGS.fontSize;
  return s;
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}
