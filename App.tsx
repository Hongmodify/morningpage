import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Feather } from '@expo/vector-icons';
import { deleteEntry, getSettings, saveSettings, Settings } from './src/storage';
import { FONT_ASSETS, UI } from './src/fonts';
import { colors, writeThemes } from './src/theme';
import WriteScreen from './src/screens/WriteScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { stopTimer } from './src/writeTimer';
import { setUsageSharing, trackDaily } from './src/analytics';
import { restoreReminder } from './src/notifications';

// 하단 탭 없이 오늘 쓰기가 첫 화면이다. 기록과 설정은 쓰기 화면 오른쪽 위 아이콘으로 연다.
type Screen = 'write' | 'calendar' | 'settings';

// app.json의 시작 화면 배경, 앱 아이콘의 검은색과 같은 값
const SPLASH_BG = '#000000';

// 글꼴과 설정을 다 읽을 때까지 검은 시작 화면을 그대로 둔다. 먼저 걷히면 빈 밝은 화면이 잠깐 번쩍인다.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ ...FONT_ASSETS, ...Feather.font });
  const [settings, setSettings] = useState<Settings | null>(null);
  const [screen, setScreen] = useState<Screen>('write');
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  // 지우기 확인 창. Alert는 웹에서 버튼이 안 떠서 앱 안에 직접 그린다.
  const [confirmDate, setConfirmDate] = useState<string | null>(null);

  useEffect(() => {
    getSettings().then((s) => {
      // 화면이 나오기 전에 먼저 줄을 세워, 사용자가 바꾼 알림 설정을 덮어쓰지 않게 한다.
      restoreReminder(s);
      setSettings(s);
    });
  }, []);

  // 글꼴을 못 읽어도 시작 화면에 멈춰 있지 않게, 기기 글꼴로 그냥 연다.
  const ready = (fontsLoaded || !!fontError) && !!settings;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // 사용 통계: 설정을 읽은 뒤에 켜고, 앱을 연 날을 하루 한 번만 센다.
  const shareUsage = settings?.shareUsage;
  useEffect(() => {
    if (shareUsage !== undefined) setUsageSharing(shareUsage);
  }, [shareUsage]);
  useEffect(() => {
    if (!settings) return;
    trackDaily('app.day', settings);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') trackDaily('app.day', settings);
    });
    return () => sub.remove();
  }, [settings]);

  const changeSettings = useCallback((s: Settings) => {
    setSettings(s);
    // 저장하지 못하면 앱을 다시 열 때 예전 설정(사용 통계 보내기 포함)으로 돌아가므로 알린다.
    saveSettings(s).catch(() => Alert.alert('설정을 저장하지 못했어요', '휴대폰 저장 공간을 확인한 뒤 다시 바꿔 주세요.'));
  }, []);

  const bump = useCallback(() => setRefreshKey((k) => k + 1), []);

  // 안드로이드 뒤로가기: 확인 창 → 지난 글 → 기록·설정 → 오늘 쓰기 순으로 닫고, 오늘 쓰기에서만 앱을 나간다.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirmDate) {
        setConfirmDate(null);
        return true;
      }
      if (openDate) {
        setOpenDate(null);
        bump();
        return true;
      }
      if (screen !== 'write') {
        setScreen('write');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [confirmDate, openDate, screen, bump]);

  if (!ready || !settings) return <View style={{ flex: 1, backgroundColor: SPLASH_BG }} />;

  const confirmDelete = (date: string) => setConfirmDate(date);
  const doDelete = async () => {
    if (!confirmDate) return;
    stopTimer(confirmDate);
    await deleteEntry(confirmDate);
    setConfirmDate(null);
    setOpenDate(null);
    bump();
  };

  const writing = !!openDate || screen === 'write';
  // 기록(달력) 화면도 쓰기 화면과 같은 회색·검정 색을 쓴다.
  const grayLook = writing || screen === 'calendar' || screen === 'settings';
  const wt = writeThemes[settings.theme] ?? writeThemes.light;
  const bg = grayLook ? wt.bg : colors.bg;

  const header = (title: string, back: string, onBack: () => void, right?: React.ReactNode) => (
    <View style={styles.subHeader}>
      {/* 돌아가기는 화살표만 둔다. 어디로 가는지는 읽기 도구용 이름으로만 알린다. */}
      <Pressable accessibilityRole="button" accessibilityLabel={`${back}(으)로 돌아가기`} onPress={onBack} hitSlop={10} style={styles.back}>
        <Feather name="chevron-left" size={24} color={grayLook ? wt.icon : colors.ink} />
      </Pressable>
      <View style={styles.right}>{right}</View>
    </View>
  );

  let body;
  if (openDate) {
    body = (
      <View style={{ flex: 1 }}>
        {header('', '기록', () => {
          setOpenDate(null);
          bump();
        }, (
          <Pressable accessibilityRole="button" onPress={() => confirmDelete(openDate)} hitSlop={10}>
            <Text style={[styles.backText, { color: '#CE1612' }]}>기록 삭제</Text>
          </Pressable>
        ))}
        <WriteScreen key={openDate} settings={settings} date={openDate} onSaved={bump} onSettings={changeSettings} />
      </View>
    );
  } else if (screen === 'calendar') {
    body = (
      <View style={{ flex: 1 }}>
        <HistoryScreen
          settings={settings}
          refreshKey={refreshKey}
          onOpen={setOpenDate}
          onToday={() => setScreen('write')}
          onOpenSettings={() => setScreen('settings')}
        />
      </View>
    );
  } else if (screen === 'settings') {
    body = (
      <View style={{ flex: 1 }}>
        <SettingsScreen
          settings={settings}
          onChange={changeSettings}
          onToday={() => setScreen('write')}
          onOpenRecord={() => setScreen('calendar')}
          onDataChanged={bump}
        />
      </View>
    );
  } else {
    body = (
      <WriteScreen
        settings={settings}
        onSaved={bump}
        onSettings={changeSettings}
        onOpenCalendar={() => setScreen('calendar')}
        onOpenSettings={() => setScreen('settings')}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.root, { backgroundColor: bg }]}
        edges={writing || screen === 'calendar' || screen === 'settings' ? ['top'] : ['top', 'bottom']}
      >
        <StatusBar style={grayLook && settings.theme === 'dark' ? 'light' : 'dark'} />
        {body}
        {confirmDate && (
          <View style={styles.dim}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setConfirmDate(null)} accessibilityLabel="닫기" />
            <View style={[styles.dialog, { backgroundColor: wt.paper }]} accessibilityViewIsModal>
              <Text style={[styles.dialogTitle, { color: wt.title }]}>기록을 지울까요?</Text>
              <Text style={[styles.dialogBody, { color: wt.titleSub }]}>지운 글은 되돌릴 수 없어요.</Text>
              <View style={styles.dialogRow}>
                <Pressable accessibilityRole="button" onPress={() => setConfirmDate(null)} style={[styles.dialogBtn, { backgroundColor: wt.bg }]}>
                  <Text style={[styles.dialogBtnText, { color: wt.title }]}>취소</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={doDelete} style={[styles.dialogBtn, { backgroundColor: wt.pill }]}>
                  <Text style={[styles.dialogBtnText, { color: wt.pillInk }]}>지우기</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  back: { flexDirection: 'row', alignItems: 'center', minWidth: 80 },
  backText: { fontFamily: UI.regular, fontSize: 16 },
  title: { fontFamily: UI.semibold, fontSize: 17 },
  right: { minWidth: 80, alignItems: 'flex-end' },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: 32 },
  dialog: { width: '100%', maxWidth: 340, borderRadius: 26, padding: 24 },
  dialogTitle: { fontFamily: UI.semibold, fontSize: 17 },
  dialogBody: { fontFamily: UI.regular, fontSize: 14, marginTop: 8 },
  dialogRow: { flexDirection: 'row', gap: 8, marginTop: 22 },
  dialogBtn: { flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dialogBtnText: { fontFamily: UI.semibold, fontSize: 15 },
});
