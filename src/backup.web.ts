import * as DocumentPicker from 'expo-document-picker';
import { listEntries, mergeEntries } from './storage';
import { makeBackup, parseBackup } from './backupFormat';

// 웹 미리보기: 미리보기 창은 파일 내려받기가 막혀 있어서, 내용을 화면에 띄워 복사하게 한다.
export async function exportEntries(): Promise<{ count: number; text?: string }> {
  const entries = await listEntries();
  return { count: entries.length, text: entries.length ? makeBackup(entries) : undefined };
}

// 웹에서 글을 클립보드에 넣는다. 막혀 있으면 false.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function importEntries(): Promise<number | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
  if (res.canceled) return null;
  const asset = res.assets[0];
  const raw = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text();
  const entries = parseBackup(raw);
  if (!entries) return -1;
  return mergeEntries(entries);
}
