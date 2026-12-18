import type { Entry } from './storage';
import { dateKey } from './storage';

// 내보내기 파일 모양. 사람이 열어 봐도 읽을 수 있는 JSON이다.
export type BackupFile = { app: 'morningpage'; version: 1; exportedAt: string; entries: Entry[] };

export function makeBackup(entries: Entry[]): string {
  const data: BackupFile = { app: 'morningpage', version: 1, exportedAt: new Date().toISOString(), entries };
  return JSON.stringify(data, null, 2);
}

export function backupFileName() {
  return `morningpage-${dateKey()}.json`;
}

// 가져온 파일을 검사해서 올바른 일기만 돌려준다. 모닝페이지 파일이 아니면 null.
export function parseBackup(raw: string): Entry[] | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const d = data as Partial<BackupFile>;
  if (!d || d.app !== 'morningpage' || !Array.isArray(d.entries)) return null;
  return d.entries.filter(
    (e): e is Entry =>
      !!e && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.text === 'string',
  );
}
