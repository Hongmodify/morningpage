import { useMemo, useState } from 'react';
import { Alert, Animated, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import TimeSheet from '../components/TimeSheet';
import { copyText, exportEntries, importEntries } from '../backup';
import { Feather } from '@expo/vector-icons';
import { Settings } from '../storage';
import { FONT_GROUPS, FONTS, fontStyle, UI } from '../fonts';
import { applyReminder } from '../notifications';
import { trackReminder } from '../analytics';
import { pad2, WEEKDAYS, writeThemes } from '../theme';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSheetDrag } from '../hooks/useSheetDrag';
import { CONTACT_EMAIL, MIT_TEXT, OFL_TEXT, OPEN_SOURCE, PRIVACY_POLICY } from '../legal';

type Theme = (typeof writeThemes)['light'];

type Props = {
  settings: Settings;
  onChange: (s: Settings) => void;
  onToday: () => void;
  onOpenRecord: () => void;
  onDataChanged: () => void;
};

export default function SettingsScreen({ settings, onChange, onToday, onOpenRecord, onDataChanged }: Props) {
  const [backupMsg, setBackupMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // 웹 미리보기에서 내보낸 내용(파일 대신 화면에 띄움)
  const [exportText, setExportText] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState('');
  const [doc, setDoc] = useState<'privacy' | 'oss' | null>(null);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const { height: winH } = useWindowDimensions();
  // 안드로이드는 화면이 내비게이션 막대 뒤까지 그려져서, 맨 아래 내용이 막대에 가리지 않게 그만큼 더 띄운다.
  const navBar = useSafeAreaInsets().bottom;
  const android = Platform.OS === 'android';
  const docDrag = useSheetDrag(doc !== null, () => setDoc(null));

  const runExport = async () => {
    setBusy(true);
    try {
      const { count, text } = await exportEntries();
      if (text) {
        setExportText(text);
        setBackupMsg('');
      } else setBackupMsg(count ? `${count}일 치 기록 파일의 공유 창을 열었어요. 파일이 잘 저장됐는지 확인해 주세요.` : '아직 내보낼 기록이 없어요.');
    } catch {
      setBackupMsg('내보내지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const n = await importEntries();
      if (n === null) setBackupMsg('');
      else if (n < 0) setBackupMsg('모닝페이지에서 내보낸 파일이 아니에요.');
      else {
        setBackupMsg(n ? `${n}일 치 기록을 가져왔어요.` : '새로 가져올 기록이 없어요. 이미 다 들어 있어요.');
        onDataChanged();
      }
    } catch {
      setBackupMsg('가져오지 못했어요. 파일을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  // 오늘 쓰기·기록과 같은 색(회색 바탕, 흰 카드, 검정 강조)과 Pretendard 글꼴
  const t = writeThemes[settings.theme] ?? writeThemes.light;
  const styles = useMemo(() => makeStyles(t), [t]);
  const [showPicker, setShowPicker] = useState(false);

  const update = async (patch: Partial<Settings>, reschedule = false) => {
    const next = { ...settings, ...patch };
    onChange(next);
    if (reschedule) {
      const ok = await applyReminder(next);
      if (!ok && next.reminderEnabled) {
        Alert.alert('알림 권한이 필요해요', '기기 설정에서 모닝페이지 알림을 허용해 주세요.', [
          { text: '닫기', style: 'cancel' },
          { text: '설정 열기', onPress: () => Linking.openSettings() },
        ]);
        onChange({ ...next, reminderEnabled: false });
        return;
      }
      if (next.reminderEnabled !== settings.reminderEnabled) trackReminder(next.reminderEnabled);
    }
  };

  const toggleDay = (d: number) => {
    const days = settings.reminderDays.includes(d)
      ? settings.reminderDays.filter((x) => x !== d)
      : [...settings.reminderDays, d].sort();
    update({ reminderDays: days }, true);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: android ? Math.max(60, 36 + navBar) : 60 }}>
      {/* 오늘 쓰기·기록과 같은 헤드라인 */}
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.headline} numberOfLines={1}>
          Settings
        </Text>
        <View style={styles.navIcons}>
          <Pressable accessibilityRole="button" accessibilityLabel="오늘 쓰기" hitSlop={10} onPress={onToday}>
            <Feather name="edit-3" size={20} color={t.icon} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="기록" hitSlop={10} onPress={onOpenRecord}>
            <Feather name="calendar" size={20} color={t.icon} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.section}>아침 알림</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>알림 받기</Text>
          <Switch
            value={settings.reminderEnabled}
            onValueChange={(v) => update({ reminderEnabled: v }, true)}
            trackColor={{ true: t.switchOn, false: t.switchOff }}
            thumbColor={Platform.OS === 'android' ? (settings.reminderEnabled ? '#FFFFFF' : t.switchThumbOff) : undefined}
            {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF', thumbColor: t.switchThumbOff } : {})}
          />
        </View>
        <View style={[styles.days, !settings.reminderEnabled && styles.dim]}>
          {WEEKDAYS.map((w, i) => {
            const on = settings.reminderDays.includes(i);
            return (
              <Pressable
                key={w}
                disabled={!settings.reminderEnabled}
                onPress={() => toggleDay(i)}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayText, on && styles.dayTextOn]}>{w}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.row, !settings.reminderEnabled && styles.dim]}>
          <Text style={styles.label}>시간</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="알림 시간 바꾸기"
            disabled={!settings.reminderEnabled}
            onPress={() => setShowPicker(true)}
            style={styles.timeBtn}
          >
            <Text style={styles.time}>
              {settings.reminderHour < 12 ? '오전' : '오후'} {((settings.reminderHour + 11) % 12) + 1}:{pad2(settings.reminderMinute)}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 웹 미리보기 전용: 내보낸 내용을 띄워 복사하게 한다. */}
      <Modal visible={!!exportText} transparent animationType="fade" onRequestClose={() => setExportText(null)}>
        <View style={styles.sheetDim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setExportText(null)} accessibilityLabel="닫기" />
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>기록 내보내기</Text>
            <Text style={styles.help}>미리보기에서는 파일을 저장할 수 없어서 내용을 보여 드려요. 복사해서 메모나 메일에 붙여 두면, 나중에 이 내용을 파일로 저장해 가져올 수 있어요.</Text>
            <TextInput
              value={exportText ?? ''}
              editable={false}
              multiline
              selectTextOnFocus
              style={styles.exportBox}
            />
            {!!copyMsg && <Text style={styles.backupMsg}>{copyMsg}</Text>}
            <View style={styles.sheetRow}>
              <Pressable accessibilityRole="button" onPress={() => { setExportText(null); setCopyMsg(''); }} style={[styles.sheetBtn, { backgroundColor: t.bg }]}>
                <Text style={[styles.sheetBtnText, { color: t.title }]}>닫기</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={async () => setCopyMsg((await copyText(exportText ?? '')) ? '복사했어요.' : '복사가 막혀 있어요. 글을 길게 눌러 전체 선택한 뒤 복사해 주세요.')}
                style={[styles.sheetBtn, { backgroundColor: t.pill }]}
              >
                <Text style={[styles.sheetBtnText, { color: t.pillInk }]}>복사하기</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* 시간을 누르면 아래에서 시간 선택 창이 올라온다. */}
      <TimeSheet
        visible={showPicker}
        hour={settings.reminderHour}
        minute={settings.reminderMinute}
        theme={t}
        onClose={() => setShowPicker(false)}
        onDone={(h, m) => {
          setShowPicker(false);
          update({ reminderHour: h, reminderMinute: m }, true);
        }}
      />

      <Text style={styles.section}>하루 목표</Text>
      <View style={styles.card}>
        <Text style={styles.subLabel}>타이머</Text>
        <Stepper
          label={`${settings.goalMinutes}분`}
          onMinus={() => update({ goalMinutes: Math.max(5, settings.goalMinutes - 5) })}
          onPlus={() => update({ goalMinutes: Math.min(120, settings.goalMinutes + 5) })}
          styles={styles}
        />
        <Text style={[styles.subLabel, { marginTop: 14 }]}>분량</Text>
        <Stepper
          label={`${settings.goalChars.toLocaleString()}자`}
          onMinus={() => update({ goalChars: Math.max(500, settings.goalChars - 250) })}
          onPlus={() => update({ goalChars: Math.min(5000, settings.goalChars + 250) })}
          styles={styles}
        />
        <Text style={styles.help}>
          쓰기 시작하면 타이머가 흘러요. 시간이 다 돼도 계속 쓸 수 있어요. 원래 모닝페이지는 손글씨 세 쪽이라, 1,500자쯤이 비슷한 분량이에요.
        </Text>
      </View>

      <Text style={styles.section}>글씨체</Text>
      <View style={styles.card}>
        <View style={[styles.row, { marginBottom: 4 }]}>
          <Text style={styles.label}>글자 크기 {settings.fontSize}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              style={styles.step}
              onPress={() => update({ fontSize: Math.max(14, settings.fontSize - 1) })}
            >
              <Text style={styles.stepText}>가-</Text>
            </Pressable>
            <Pressable
              style={styles.step}
              onPress={() => update({ fontSize: Math.min(28, settings.fontSize + 1) })}
            >
              <Text style={styles.stepText}>가+</Text>
            </Pressable>
          </View>
        </View>
        {FONT_GROUPS.map((g) => (
          <View key={g}>
            <Text style={styles.groupTitle}>{g}</Text>
            {FONTS.filter((f) => f.group === g).map((f) => {
              const on = settings.fontKey === f.key;
              return (
                <Pressable
                  key={f.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={styles.fontRow}
                  onPress={() => update({ fontKey: f.key })}
                >
                  <View style={[styles.radio, on && styles.radioOn]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fontName}>{f.label}</Text>
                    <Text style={[{ color: t.body }, fontStyle(f.key, 17)]}>
                      오늘 아침, 떠오르는 대로 적어 봅니다.
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={styles.section}>기록 보관</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={runExport} style={styles.linkRow}>
          <Feather name="upload" size={18} color={t.icon} />
          <Text style={[styles.label, { flex: 1 }]}>기록 내보내기</Text>
          <Feather name="chevron-right" size={18} color={t.sub} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: t.line }]} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={runImport} style={styles.linkRow}>
          <Feather name="download" size={18} color={t.icon} />
          <Text style={[styles.label, { flex: 1 }]}>기록 가져오기</Text>
          <Feather name="chevron-right" size={18} color={t.sub} />
        </Pressable>
        {!!backupMsg && <Text style={styles.backupMsg}>{backupMsg}</Text>}
        <Text style={styles.help}>
          내보낸 파일을 파일 앱이나 클라우드 드라이브에 두면, 폰을 바꾸거나 앱을 다시 깔아도 가져올 수 있어요. 같은 날 기록은 더 나중에 고친 글을 남겨요.
        </Text>
      </View>

      <Text style={styles.section}>사용 통계</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>사용 통계 보내기</Text>
          <Switch
            accessibilityLabel="사용 통계 보내기"
            value={settings.shareUsage}
            onValueChange={(v) => update({ shareUsage: v })}
            trackColor={{ true: t.switchOn, false: t.switchOff }}
            thumbColor={Platform.OS === 'android' ? (settings.shareUsage ? '#FFFFFF' : t.switchThumbOff) : undefined}
            {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF', thumbColor: t.switchThumbOff } : {})}
          />
        </View>
        <Text style={styles.help}>
          앱을 연 날, 글을 쓴 날, 알림을 켰는지, 오류 기록과 기기 정보 등을 이름 없이 보내요. 쓴 글은 보내지 않아요. 자세한 항목은 아래 개인정보처리방침에 있어요.
        </Text>
      </View>

      <Text style={styles.section}>정보</Text>
      <View style={styles.card}>
        <Pressable accessibilityRole="button" onPress={() => setDoc('privacy')} style={styles.linkRow}>
          <Feather name="shield" size={18} color={t.icon} />
          <Text style={[styles.label, { flex: 1 }]}>개인정보처리방침</Text>
          <Feather name="chevron-right" size={18} color={t.sub} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: t.line }]} />
        <Pressable accessibilityRole="button" onPress={() => setDoc('oss')} style={styles.linkRow}>
          <Feather name="file-text" size={18} color={t.icon} />
          <Text style={[styles.label, { flex: 1 }]}>오픈소스 라이선스</Text>
          <Feather name="chevron-right" size={18} color={t.sub} />
        </Pressable>
        {!!CONTACT_EMAIL && (
          <>
            <View style={[styles.divider, { backgroundColor: t.line }]} />
            <Pressable
              accessibilityRole="button"
              onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('모닝페이지 문의')}`)}
              style={styles.linkRow}
            >
              <Feather name="mail" size={18} color={t.icon} />
              <Text style={[styles.label, { flex: 1 }]}>문의하기</Text>
              <Feather name="chevron-right" size={18} color={t.sub} />
            </Pressable>
          </>
        )}
        <View style={[styles.divider, { backgroundColor: t.line }]} />
        <View style={styles.linkRow}>
          <Feather name="info" size={18} color={t.icon} />
          <Text style={[styles.label, { flex: 1 }]}>버전</Text>
          <Text style={styles.subLabel}>{version}</Text>
        </View>
      </View>

      {/* 배경은 제자리에서 옅어지고 시트만 위아래로 움직인다(애니메이션은 useSheetDrag가 맡음). */}
      <Modal visible={doc !== null} animationType="none" transparent onRequestClose={docDrag.dismiss}>
        {/* 시트를 Pressable로 감싸면 아이폰에서 안쪽 스크롤이 막혀서, 배경 누르기는 뒤에 따로 깐다. */}
        <View style={[styles.sheetDim, { backgroundColor: 'transparent' }]}>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }, docDrag.dimStyle]} />
          <Pressable style={StyleSheet.absoluteFill} onPress={docDrag.dismiss} accessibilityLabel="닫기" />
          <Animated.View style={[styles.sheet, { height: Math.round(winH * 0.85), maxHeight: undefined }, android && { paddingBottom: Math.max(24, 16 + navBar) }, docDrag.style]}>
            {/* 손잡이와 제목 부분을 아래로 끌면 닫힌다. */}
            <View {...docDrag.panHandlers} style={{ marginTop: -10, paddingTop: 10, paddingBottom: 4 }}>
              <View style={styles.grabber} />
              <Text style={styles.sheetTitle}>{doc === 'oss' ? '오픈소스 라이선스' : '개인정보처리방침'}</Text>
            </View>
            <ScrollView style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, marginTop: 14 }} contentContainerStyle={{ paddingBottom: 12 }}>
              {doc === 'oss'
                ? [
                    ...OPEN_SOURCE.map((o) => (
                      <View key={o.name} style={{ marginBottom: 14 }}>
                        <Text style={styles.docHead}>{o.name}</Text>
                        <Text style={styles.docBody}>{o.license}</Text>
                        <Text style={styles.docNote}>{o.notice}</Text>
                      </View>
                    )),
                    <View key="ofl" style={{ marginTop: 10, marginBottom: 14 }}>
                      <Text style={styles.docHead}>SIL Open Font License 1.1</Text>
                      <Text style={styles.docNote}>{OFL_TEXT}</Text>
                    </View>,
                    <View key="mit" style={{ marginBottom: 14 }}>
                      <Text style={styles.docHead}>MIT License</Text>
                      <Text style={styles.docNote}>{MIT_TEXT}</Text>
                    </View>,
                  ]
                : PRIVACY_POLICY.map((sec) => (
                    <View key={sec.title} style={{ marginBottom: 18 }}>
                      <Text style={styles.docHead}>{sec.title}</Text>
                      <Text style={styles.docBody}>{sec.body}</Text>
                    </View>
                  ))}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={docDrag.dismiss}
              style={[styles.sheetBtn, { backgroundColor: t.pill, marginTop: 12, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }]}
            >
              <Text style={[styles.sheetBtnText, { color: t.pillInk }]}>닫기</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>

      <Text style={styles.footer}>
        모든 글은 이 기기에만 저장되고 서버로 보내지 않아요.{'\n'}휴대폰 백업(iCloud·구글)에도 함께 담겨요.
      </Text>
    </ScrollView>
  );
}

function Stepper({
  label,
  onMinus,
  onPlus,
  styles,
}: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={[styles.row, { marginTop: 4 }]}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable style={styles.step} onPress={onMinus} hitSlop={6}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Pressable style={styles.step} onPress={onPlus} hitSlop={6}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    // 기록 화면 헤더와 같은 값
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
    headline: { flex: 1, fontFamily: UI.extrabold, fontSize: 40, lineHeight: 48, letterSpacing: -0.4, color: t.title, marginRight: 12 },
    navIcons: { flexDirection: 'row', gap: 18 },
    section: { fontFamily: UI.semibold, fontSize: 13, color: t.titleSub, marginBottom: 8, marginTop: 18, marginLeft: 8 },
    card: { backgroundColor: t.paper, borderRadius: 26, paddingHorizontal: 20, paddingVertical: 16 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
    label: { fontFamily: UI.medium, fontSize: 16, color: t.title },
    dim: { opacity: 0.4 },
    days: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 12 },
    day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg },
    dayOn: { backgroundColor: t.pill },
    dayText: { fontFamily: UI.regular, color: t.ink, fontSize: 15 },
    dayTextOn: { fontFamily: UI.semibold, color: t.pillInk },
    timeBtn: { borderRadius: 18, paddingHorizontal: 12, height: 36, justifyContent: 'center', backgroundColor: t.bg },
    time: { fontFamily: UI.semibold, fontSize: 17, color: t.title, fontVariant: ['tabular-nums'] },
    fontRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
    radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: t.line },
    radioOn: { borderColor: t.pill, borderWidth: 6 },
    groupTitle: { fontFamily: UI.semibold, fontSize: 12, color: t.sub, marginTop: 16, marginBottom: 2 },
    fontName: { fontFamily: UI.regular, fontSize: 12, color: t.sub, marginBottom: 2 },
    step: { backgroundColor: t.bg, borderRadius: 18, minWidth: 44, height: 36, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    stepText: { fontFamily: UI.semibold, fontSize: 15, color: t.title },
    subLabel: { fontFamily: UI.regular, fontSize: 12, color: t.sub },
    help: { fontFamily: UI.regular, marginTop: 10, fontSize: 12, color: t.sub, lineHeight: 18 },
    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
    divider: { height: StyleSheet.hairlineWidth },
    backupMsg: { fontFamily: UI.medium, fontSize: 13, color: t.title, marginTop: 8 },
    sheetDim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', alignItems: 'center' },
    sheet: { width: '100%', maxWidth: 430, maxHeight: '85%', backgroundColor: t.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 24 },
    grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 18, backgroundColor: t.line },
    sheetTitle: { fontFamily: UI.semibold, fontSize: 17, color: t.title },
    exportBox: { marginTop: 14, height: 260, borderRadius: 14, padding: 14, backgroundColor: t.bg, color: t.body, fontFamily: UI.regular, fontSize: 12, textAlignVertical: 'top' },
    sheetRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
    sheetBtn: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
    sheetBtnText: { fontFamily: UI.semibold, fontSize: 15 },
    docHead: { fontFamily: UI.semibold, fontSize: 15, color: t.title, marginBottom: 6 },
    docBody: { fontFamily: UI.regular, fontSize: 14, lineHeight: 22, color: t.body },
    docNote: { fontFamily: UI.regular, fontSize: 12, lineHeight: 18, color: t.sub, marginTop: 4 },
    footer: { fontFamily: UI.regular, marginTop: 24, color: t.sub, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  });
