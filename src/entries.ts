import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import type { Entry } from './storage';

// 휴대폰 앱: 일기를 기기 안 SQLite 데이터베이스에 쌓는다.
// 파일은 앱 문서 폴더에 있어서 iCloud 백업(아이폰)과 구글 자동 백업(안드로이드)에 함께 들어간다.
// 몇 년 치가 쌓여도 날짜 순 조회, 나중의 단어·감정 분석이 빠르다.

type Row = { date: string; text: string; elapsed_sec: number; created_at: number; updated_at: number };

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function db() {
  if (!dbPromise) dbPromise = open();
  return dbPromise;
}

async function open() {
  const d = await SQLite.openDatabaseAsync('morningpage.db');
  await d.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS entries (
      date TEXT PRIMARY KEY NOT NULL,
      text TEXT NOT NULL,
      elapsed_sec INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  await migrateFromAsyncStorage(d);
  return d;
}

// 예전 버전은 AsyncStorage에 'entry:날짜' 키로 저장했다. 처음 한 번 옮기고 지운다.
async function migrateFromAsyncStorage(d: SQLite.SQLiteDatabase) {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('entry:'));
  if (keys.length === 0) return;
  const pairs = await AsyncStorage.multiGet(keys);
  await d.withTransactionAsync(async () => {
    for (const [, v] of pairs) {
      if (!v) continue;
      let e: Entry;
      try {
        e = JSON.parse(v) as Entry;
      } catch {
        // 원래 오류 문구에는 글의 일부가 섞일 수 있어, 오류 기록에 남지 않도록 바꿔 던진다.
        throw new Error('entry migration: invalid JSON');
      }
      await d.runAsync(
        'INSERT OR IGNORE INTO entries (date, text, elapsed_sec, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        e.date, e.text, e.elapsedSec ?? 0, e.createdAt, e.updatedAt,
      );
    }
  });
  await AsyncStorage.multiRemove(keys);
}

const toEntry = (r: Row): Entry => ({
  date: r.date,
  text: r.text,
  elapsedSec: r.elapsed_sec,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function getEntry(date: string): Promise<Entry | null> {
  const r = await (await db()).getFirstAsync<Row>('SELECT * FROM entries WHERE date = ?', date);
  return r ? toEntry(r) : null;
}

export async function saveEntry(date: string, text: string, elapsedSec?: number): Promise<Entry> {
  const d = await db();
  const prev = await getEntry(date);
  const now = Date.now();
  const entry: Entry = {
    date,
    text,
    elapsedSec: elapsedSec ?? prev?.elapsedSec ?? 0,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  await d.runAsync(
    'INSERT OR REPLACE INTO entries (date, text, elapsed_sec, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    entry.date, entry.text, entry.elapsedSec ?? 0, entry.createdAt, entry.updatedAt,
  );
  return entry;
}

export async function deleteEntry(date: string): Promise<void> {
  await (await db()).runAsync('DELETE FROM entries WHERE date = ?', date);
}

export async function listEntries(): Promise<Entry[]> {
  const rows = await (await db()).getAllAsync<Row>(
    "SELECT * FROM entries WHERE trim(text) <> '' ORDER BY date DESC",
  );
  return rows.map(toEntry);
}

// 가져오기: 없는 날은 넣고, 같은 날은 더 나중에 고친 쪽을 남긴다. 넣거나 바꾼 수를 돌려준다.
export async function mergeEntries(incoming: Entry[]): Promise<number> {
  const d = await db();
  let n = 0;
  await d.withTransactionAsync(async () => {
    for (const e of incoming) {
      const r = await d.runAsync(
        `INSERT INTO entries (date, text, elapsed_sec, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET text = excluded.text, elapsed_sec = excluded.elapsed_sec,
           created_at = excluded.created_at, updated_at = excluded.updated_at
         WHERE excluded.updated_at > entries.updated_at`,
        e.date, e.text, e.elapsedSec ?? 0, e.createdAt ?? e.updatedAt ?? Date.now(), e.updatedAt ?? Date.now(),
      );
      n += r.changes;
    }
  });
  return n;
}
