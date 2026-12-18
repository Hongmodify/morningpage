import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entry } from './storage';

// 웹 미리보기용: 브라우저 저장소에 날짜별로 넣는다. 휴대폰 앱은 entries.ts(SQLite)를 쓴다.
const PREFIX = 'entry:';

export async function getEntry(date: string): Promise<Entry | null> {
  const raw = await AsyncStorage.getItem(PREFIX + date);
  return raw ? (JSON.parse(raw) as Entry) : null;
}

export async function saveEntry(date: string, text: string, elapsedSec?: number): Promise<Entry> {
  const prev = await getEntry(date);
  const now = Date.now();
  const entry: Entry = {
    date,
    text,
    elapsedSec: elapsedSec ?? prev?.elapsedSec ?? 0,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  await AsyncStorage.setItem(PREFIX + date, JSON.stringify(entry));
  return entry;
}

export async function deleteEntry(date: string): Promise<void> {
  await AsyncStorage.removeItem(PREFIX + date);
}

export async function listEntries(): Promise<Entry[]> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const pairs = await AsyncStorage.multiGet(keys);
  return pairs
    .map(([, v]) => (v ? (JSON.parse(v) as Entry) : null))
    .filter((e): e is Entry => !!e && e.text.trim().length > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

// 가져오기: 없는 날은 넣고, 같은 날은 더 나중에 고친 쪽을 남긴다. 넣거나 바꾼 수를 돌려준다.
export async function mergeEntries(incoming: Entry[]): Promise<number> {
  let n = 0;
  for (const e of incoming) {
    const prev = await getEntry(e.date);
    if (!prev || (e.updatedAt ?? 0) > (prev.updatedAt ?? 0)) {
      await AsyncStorage.setItem(PREFIX + e.date, JSON.stringify(e));
      n++;
    }
  }
  return n;
}
