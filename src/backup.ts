import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { listEntries, mergeEntries } from './storage';
import { backupFileName, makeBackup, parseBackup } from './backupFormat';

// 휴대폰: 파일을 만들어 공유 시트를 연다(파일 앱, 드라이브, 메일 등에 저장).
export async function exportEntries(): Promise<{ count: number; text?: string }> {
  const entries = await listEntries();
  const file = new File(Paths.cache, backupFileName());
  if (file.exists) file.delete();
  file.create();
  await file.write(makeBackup(entries));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: '기록 내보내기', UTI: 'public.json' });
  return { count: entries.length };
}

// 결과: null이면 취소, -1이면 모닝페이지 파일이 아님, 그 밖에는 넣거나 바꾼 날 수
export async function importEntries(): Promise<number | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return null;
  const raw = await new File(res.assets[0].uri).text();
  const entries = parseBackup(raw);
  if (!entries) return -1;
  return mergeEntries(entries);
}

// 휴대폰은 공유 창을 쓰므로 복사가 필요 없다(웹과 같은 모양을 맞추려고 둔다).
export async function copyText(_text: string): Promise<boolean> {
  return false;
}
