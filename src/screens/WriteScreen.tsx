import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ScrollView,
  TextInput,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import SizeSlider from '../components/SizeSlider';
import { useKeyboardLift } from '../hooks/useKeyboardLift';
import { trackDaily } from '../analytics';
import { runningSeconds, startTimer, stopTimer } from '../writeTimer';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateKey, getEntry, saveEntry, Settings, wasDeletedSince } from '../storage';
import { FONTS, fontStyle, UI } from '../fonts';
import { formatDateShortKo, pad2, writeThemes } from '../theme';

type Props = {
  settings: Settings;
  date?: string;
  onSaved?: () => void;
  onSettings?: (s: Settings) => void;
  onOpenCalendar?: () => void;
  onOpenSettings?: () => void;
};

// 쉬지 않고 쓸 때 저장을 미루는 최대 시간이자, 저장에 실패한 뒤 다시 해 보기까지의 시간(밀리초)
const MAX_WAIT = 5000;

function mmss(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

export default function WriteScreen({ settings, date, onSaved, onSettings, onOpenCalendar, onOpenSettings }: Props) {
  const [day, setDay] = useState(date ?? dateKey());
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed' | 'idle'>('idle');
  // 타이머: 오늘 쓴 누적 시간. 처음 글자를 치면 시작하고, 기록·설정에 다녀와도 이어진다.
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [fontPanel, setFontPanel] = useState(false);
  // 글자 크기 막대를 끄는 동안의 크기. 손을 떼면 설정에 저장하고 비운다.
  const [slideSize, setSlideSize] = useState<number | null>(null);
  // 이 글을 불러오거나 마지막으로 고친 시각. 그 뒤에 지워졌으면 저장하지 않는다.
  const touchedAt = useRef(Date.now());
  const mayKeep = (d: string) => !wasDeletedSince(d, touchedAt.current);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ text, elapsed });
  latest.current = { text, elapsed };
  // 불러왔거나 마지막으로 저장을 시도한 내용. 저장이 끝나야 ok가 true가 되어, 실패한 글은 계속 저장할 것으로 남는다.
  const saved = useRef({ text: '', elapsed: 0, ok: true });
  // 쉬지 않고 써도 늦어도 이 시각에는 저장한다.
  const saveBy = useRef(0);
  // 지금 latest에 담긴 글의 날짜. 날짜가 바뀌어 새로 불러오는 동안은 null이라, 어제 글이 오늘 글로 저장되지 않는다.
  const loadedDay = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const t = writeThemes[settings.theme] ?? writeThemes.light;
  const bottomInset = useSafeAreaInsets().bottom;
  // 키보드가 닫혔을 때 카드 아래 여백. 안드로이드는 내비게이션 막대가 영역을 꽉 채워서, 막대 위로 양옆과 같은 12를 더 띄운다.
  // 아이폰은 홈 막대 영역 안에 이미 빈 자리가 있어 그대로 둔다.
  const restGap = Platform.OS === 'android' ? bottomInset + 12 : Math.max(12, bottomInset);
  // 폭이 좁은 폰(360 등)에서는 가운데 글자 수 자리가 모자라 목표가 잘려서, 아래 버튼 줄의 여백을 줄인다.
  const narrow = useWindowDimensions().width < 400;
  const keyboardLift = useKeyboardLift();
  const keyboardUp = keyboardLift > 0;
  const isToday = !date || date === dateKey();
  // 타이머는 오늘 글에서만 흐른다. 분량은 위쪽에 늘 보인다.
  const timeMode = isToday;
  const goalSec = settings.goalMinutes * 60;
  const inputFont = fontStyle(settings.fontKey, slideSize ?? settings.fontSize);
  // 키보드와 글씨체 창이 함께 떠 있으면 글 쓸 자리가 거의 없어서, 키보드가 올라오면 글씨체 창을 닫는다.
  useEffect(() => {
    if (keyboardUp) setFontPanel(false);
  }, [keyboardUp]);
  const dismiss = () => {
    Keyboard.dismiss();
    setFontPanel(false);
  };
  const fontScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dragged = useRef(false);

  // 웹(컴퓨터 미리보기)에는 손가락 스와이프가 없어서 마우스 끌기로 옆으로 넘기게 한다.
  useEffect(() => {
    if (Platform.OS !== 'web' || !fontPanel) return;
    const sv = fontScroll.current as unknown as { getScrollableNode?: () => HTMLElement } | null;
    const el = sv?.getScrollableNode?.();
    if (!el) return;
    let startX = 0;
    let startLeft = 0;
    let down = false;
    const onDown = (e: MouseEvent) => {
      down = true;
      dragged.current = false;
      startX = e.pageX;
      startLeft = el.scrollLeft;
    };
    const onMove = (e: MouseEvent) => {
      if (!down) return;
      const dx = e.pageX - startX;
      if (Math.abs(dx) > 4) dragged.current = true;
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      down = false;
    };
    el.style.cursor = 'grab';
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [fontPanel]);
  const set = (patch: Partial<Settings>) => onSettings?.({ ...settings, ...patch });

  // 자정을 넘기거나 다음 날 앱을 다시 열면 새 날짜로 바꾼다.
  useEffect(() => {
    if (date) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setDay(dateKey());
    });
    return () => sub.remove();
  }, [date]);

  useEffect(() => {
    let alive = true;
    loadedDay.current = null;
    setLoaded(false);
    setRunning(false);
    getEntry(day).then((e) => {
      if (!alive) return;
      touchedAt.current = Date.now();
      // 다른 화면에 다녀오는 동안 흐르던 타이머가 있으면 이어받는다.
      const going = runningSeconds(day);
      latest.current = { text: e?.text ?? '', elapsed: going ?? e?.elapsedSec ?? 0 };
      saved.current = { text: e?.text ?? '', elapsed: e?.elapsedSec ?? 0, ok: true };
      loadedDay.current = day;
      setText(latest.current.text);
      setElapsed(latest.current.elapsed);
      setRunning(going !== null);
      setLoaded(true);
      setStatus(e ? 'saved' : 'idle');
    });
    return () => {
      alive = false;
    };
  }, [day]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed((x) => runningSeconds(day) ?? x), 250);
    return () => clearInterval(id);
  }, [running, day]);

  const flush = useCallback(async () => {
    const waiting = !!timer.current;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (loadedDay.current !== day || !mayKeep(day)) return;
    // 바뀐 것이 없으면 저장하지 않는다. 보기만 한 글의 고친 시각이 바뀌면, 가져올 때 다른 기기에서 고친 글을 이길 수 있다.
    const now = latest.current;
    if (saved.current.ok && saved.current.text === now.text && saved.current.elapsed === now.elapsed) {
      if (waiting) setStatus('saved');
      return;
    }
    const attempt = { ...now, ok: false };
    saved.current = attempt;
    try {
      await saveEntry(day, attempt.text, attempt.elapsed);
      attempt.ok = true;
    } catch {
      // 저장 공간이 꽉 찬 경우 등. 이 글이 아직 열려 있을 때만 알리고 잠시 뒤 다시 저장한다.
      // 닫힌 화면이 다시 저장하면 새로 연 화면에서 고친 글을 덮어쓸 수 있다.
      if (!mounted.current || loadedDay.current !== day) return;
      setStatus('failed');
      if (!timer.current) {
        saveBy.current = Date.now() + MAX_WAIT;
        timer.current = setTimeout(() => flushRef.current(), MAX_WAIT);
      }
      return;
    }
    if (mounted.current && loadedDay.current === day) setStatus('saved');
    onSaved?.();
  }, [day, onSaved]);
  const flushRef = useRef<() => void>(() => {});
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // 앱이 백그라운드로 가면 바로 저장한다. 타이머는 writeTimer가 멈췄다가 돌아오면 이어 준다.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  const scheduleSave = () => {
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    else saveBy.current = Date.now() + MAX_WAIT;
    timer.current = setTimeout(flush, Math.max(0, Math.min(700, saveBy.current - Date.now())));
  };

  const onChange = (v: string) => {
    touchedAt.current = Date.now();
    // 저장이 곧바로 이어질 수 있어, 화면을 다시 그리기 전에 먼저 담아 둔다.
    latest.current = { ...latest.current, text: v };
    setText(v);
    if (isToday && v.trim()) trackDaily('writing.started', settings);
    if (timeMode && !running && elapsed < goalSec) {
      startTimer(day, elapsed);
      setRunning(true);
    }
    scheduleSave();
  };

  const toggleTimer = () => {
    if (!timeMode || !loaded) return;
    if (running) stopTimer(day);
    else startTimer(day, elapsed);
    setRunning(!running);
    scheduleSave();
  };

  // 목표 시간이 되는 순간 짧게 한 번 진동한다. 글쓰기는 막지 않는다.
  const prevElapsed = useRef(elapsed);
  useEffect(() => {
    const before = prevElapsed.current;
    prevElapsed.current = elapsed;
    // 1초씩 흐를 때만 본다. 다른 화면에서 돌아와 시간이 훌쩍 뛴 경우는 지난 일이라 울리지 않는다.
    if (running && timeMode && before < goalSec && elapsed >= goalSec && elapsed - before <= 2) Vibration.vibrate(300);
  }, [running, timeMode, elapsed, goalSec]);

  const count = text.replace(/\s/g, '').length;
  const progress = Math.min(1, count / settings.goalChars);
  const charsDone = progress >= 1;
  const timeUp = timeMode && elapsed >= goalSec;

  // 목표를 채운 날만 센다. 글자 수나 쓴 시간은 보내지 않는다.
  const goalMet = loaded && isToday && count > 0 && (charsDone || timeUp);
  useEffect(() => {
    if (goalMet) trackDaily('writing.goal', settings);
  }, [goalMet, settings]);

  const pillLabel = !timeMode
    ? mmss(elapsed)
    : timeUp
      ? `+${mmss(elapsed - goalSec)}`
      : mmss(goalSec - elapsed);

  // 아래 버튼 줄 가운데 좁은 자리에 들어가므로 짧게 쓴다. 시간이 다 돼도 계속 쓸 수 있다.
  const statusText = status === 'failed'
    ? '저장 실패'
    : timeUp
      ? `${settings.goalMinutes}분 완료`
      : charsDone && isToday
        ? '분량 완료'
        : status === 'saving'
          ? '저장 중…'
          : status === 'saved'
            ? '저장됨'
            : '';

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* 글 밖(위쪽 날짜 부분, 아래 버튼 사이 빈 곳)을 누르면 키보드가 내려간다. */}
      <Pressable style={styles.header} onPress={dismiss} accessible={false}>
        {/* 피그마 시안: 큰 "Today" 제목 아래 작은 날짜, 오른쪽에 달력·설정 아이콘 */}
        <View style={styles.headRow}>
          <View style={styles.titleBox}>
            <Text accessibilityRole="header" style={[styles.title, { color: t.title }]} numberOfLines={1}>
              {isToday ? 'Today' : 'Record'}
            </Text>
            <Text style={[styles.date, { color: t.titleSub }]} numberOfLines={1}>
              {isToday ? formatDateShortKo(day) : pastSub(day)}
            </Text>
          </View>
          {onOpenCalendar && (
            <View style={styles.navIcons}>
              <Pressable accessibilityRole="button" accessibilityLabel="달력" hitSlop={10} onPress={onOpenCalendar}>
                <Feather name="calendar" size={20} color={t.icon} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="설정" hitSlop={10} onPress={onOpenSettings}>
                <Feather name="settings" size={20} color={t.icon} />
              </Pressable>
            </View>
          )}
        </View>
      </Pressable>

      {/* 글 쓰는 곳만 흰 카드로 띄워 위쪽 정보와 위계를 나눈다. */}
      <View style={[styles.card, { backgroundColor: t.paper, marginBottom: keyboardUp ? keyboardLift + 8 : restGap }]}>
      <View style={{ flex: 1 }}>
        {loaded && (
          <TextInput
            // 아이폰은 이미 적힌 글의 글꼴·크기·색을 바꿔도 화면에 반영하지 않는 문제가 있어,
            // 글꼴·크기·테마가 바뀌면 입력창을 새로 그린다(글은 그대로 남는다).
            key={`${settings.fontKey}-${settings.fontSize}-${settings.theme}`}
            style={[
              styles.input,
              { color: t.body },
              inputFont,
              // iOS는 커서 높이가 줄 간격(lineHeight)을 따라가서, 빈 페이지에서 깜빡이가 너무 커 보인다.
              // 글이 비어 있을 때만 줄 간격을 빼서 커서를 글자 크기에 맞춘다.
              Platform.OS === 'ios' && text.length === 0 && { lineHeight: undefined },
              Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
            ]}
            value={text}
            onChangeText={onChange}
            multiline
            autoFocus={!date && text.length === 0 && !fontPanel}
            selectionColor={t.ink}
            // 양쪽 정렬은 iOS에서만 적용되고, 안드로이드 입력창은 왼쪽 정렬로 보인다.
            textAlign={'justify' as 'left'}
            textAlignVertical="top"
            autoCorrect={false}
            spellCheck={false}
            scrollEnabled
          />
        )}
        {/* 안내 문구는 입력창 기본 placeholder 대신 따로 그린다. 글꼴마다 행간이 달라지지 않게 150%로 고정. */}
        {loaded && text.length === 0 && (
          <Text
            pointerEvents="none"
            style={[
              styles.placeholder,
              { color: t.sub, fontFamily: inputFont.fontFamily, fontSize: inputFont.fontSize, letterSpacing: inputFont.letterSpacing, lineHeight: Math.round(inputFont.fontSize * 1.5) },
            ]}
          >
            머릿속에 떠오르는 것을 멈추지 말고 그대로 적어 보세요.
          </Text>
        )}
        {/* 아래쪽 글이 흐려지며 사라지는 효과 */}
        <LinearGradient
          pointerEvents="none"
          colors={[t.paper + '00', t.paper + 'CC', t.paper]}
          locations={[0, 0.6, 1]}
          style={styles.fade}
        />
      </View>

      {fontPanel && (
        <View style={[styles.panel, { backgroundColor: t.pill }]}>
          {/* 옆으로 스와이프해서 넘긴다. 웹 미리보기에서는 마우스로 끌어도 넘어간다. */}
          <View>
            <ScrollView
              ref={fontScroll}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingRight: 36 }}
            >
            {FONTS.map((f) => {
              const on = settings.fontKey === f.key;
              return (
                <Pressable
                  key={f.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    // 끌어서 넘기던 중이면 글씨체를 바꾸지 않는다.
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    set({ fontKey: f.key });
                  }}
                  style={[styles.fontChip, on && { backgroundColor: t.pillInk }]}
                >
                  <Text numberOfLines={1} style={[fontStyle(f.key, 15), { color: on ? t.pill : t.pillInk, lineHeight: 24, includeFontPadding: false, textAlignVertical: 'center' }]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
            </ScrollView>
            <LinearGradient
              pointerEvents="none"
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              colors={[t.pill + '00', t.pill]}
              style={styles.chipFade}
            />
          </View>
          <View style={styles.sizeRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="글자 작게"
              hitSlop={8}
              onPress={() => set({ fontSize: Math.max(14, settings.fontSize - 1) })}
            >
              <Text style={[styles.sizeBtn, { color: t.pillInk, fontSize: 15 }]}>가</Text>
            </Pressable>
            {/* 막대를 누르거나 끌어서 글자 크기를 바꾼다(14~28). */}
            <SizeSlider
              value={settings.fontSize}
              min={14}
              max={28}
              trackColor={t.pillSub}
              color={t.pillInk}
              onSlide={setSlideSize}
              onDone={(v) => {
                setSlideSize(null);
                if (v !== settings.fontSize) set({ fontSize: v });
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="글자 크게"
              hitSlop={8}
              onPress={() => set({ fontSize: Math.min(28, settings.fontSize + 1) })}
            >
              <Text style={[styles.sizeBtn, { color: t.pillInk, fontSize: 22 }]}>가</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={[styles.controls, narrow && styles.controlsNarrow]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={running ? '타이머 멈춤' : '타이머 시작'}
          onPress={toggleTimer}
          style={[styles.pill, styles.timerPill, narrow && styles.timerPillNarrow, { backgroundColor: t.pill }]}
        >
          <Feather name={running || elapsed === 0 ? 'clock' : 'pause-circle'} size={20} color={t.pillInk} />
          <Text style={[styles.timerText, { color: t.pillInk }]}>{pillLabel}</Text>
        </Pressable>

        {/* 글자 수는 머리글 대신 아래 버튼 줄 가운데에 조용히 둔다. */}
        <Pressable style={styles.countBox} onPress={dismiss} accessible={false}>
          {/* 1,000자를 넘으면 좁은 자리에서 줄바꿈되던 문제: 한 줄로 두고 넘치면 글자를 살짝 줄인다. */}
          <Text style={[styles.countText, { color: t.ink }, count >= 1000 && { fontSize: 12, letterSpacing: -0.2 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {count.toLocaleString()}
            <Text style={{ color: t.sub }}> / {settings.goalChars.toLocaleString()}{count >= 1000 || narrow ? '' : '자'}</Text>
          </Text>
          <View style={[styles.progressTrack, { backgroundColor: t.line }]}>
            <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: t.ink }]} />
          </View>
          {/* 저장됨 같은 짧은 상태는 글자 수 바로 아래에 작게 보인다. */}
          {statusText !== '' && (
            <Text style={[styles.status, { color: t.sub }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {statusText}
            </Text>
          )}
        </Pressable>

        {/* 자리가 좁아서, 키보드가 올라와 있을 때는 밝기 버튼 자리에 키보드 내리기 버튼을 둔다. */}
        {keyboardUp ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="키보드 내리기"
            onPress={dismiss}
            style={[styles.circle, { backgroundColor: t.pill }]}
          >
            <Feather name="chevron-down" size={24} color={t.pillInk} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={settings.theme === 'dark' ? '밝게' : '어둡게'}
            onPress={() => set({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
            style={[styles.circle, { backgroundColor: t.pill }]}
          >
            <Feather name={settings.theme === 'dark' ? 'moon' : 'sun'} size={22} color={t.pillInk} />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="글씨체"
          onPress={() => {
            Keyboard.dismiss();
            setFontPanel((v) => !v);
          }}
          style={[styles.circle, { backgroundColor: t.pill }, fontPanel && { borderWidth: 2, borderColor: t.sub }]}
        >
          <Feather name="type" size={22} color={t.pillInk} />
        </Pressable>
      </View>
      </View>

    </View>
  );
}

// 지난 날 화면: 오늘 쓰기처럼 큰 제목(Record) 아래 날짜 한 줄. 올해가 아니면 연도를 앞에 붙인다.
function pastSub(key: string) {
  const y = Number(key.slice(0, 4));
  return y === new Date().getFullYear() ? formatDateShortKo(key) : `${y}년 ${formatDateShortKo(key)}`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 28, paddingTop: 12, paddingBottom: 18 },
  titleBox: { flex: 1, gap: 8, marginRight: 12 },
  title: { fontFamily: UI.extrabold, fontSize: 40, lineHeight: 48, letterSpacing: -0.4 },
  // 아이콘은 큰 제목 줄(높이 48) 가운데에 맞춘다.
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  navIcons: { flexDirection: 'row', gap: 18, height: 48, alignItems: 'center' },
  countText: { fontFamily: UI.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  date: { fontFamily: UI.regular, fontSize: 16, letterSpacing: -0.16 },
  countBox: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: UI.regular, fontSize: 12, marginTop: 4 },
  progressTrack: { width: 72, height: 2, marginTop: 6, borderRadius: 1, overflow: 'hidden' },
  progressFill: { height: 2 },
  card: {
    flex: 1,
    // 기록·설정 카드와 같은 양옆 여백(12)과 둥근 모서리
    marginHorizontal: 12,
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  input: { flex: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 90 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 },
  placeholder: { position: 'absolute', left: 24, right: 24, top: 24 },
  panel: { marginHorizontal: 16, marginBottom: 12, borderRadius: 26, paddingVertical: 12, overflow: 'hidden' },
  fontChip: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  chipFade: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 36 },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, marginTop: 10 },
  sizeBtn: { fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  pill: { height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center' },
  timerPill: { paddingHorizontal: 20, gap: 10, minWidth: 124 },
  controlsNarrow: { paddingHorizontal: 12 },
  timerPillNarrow: { paddingHorizontal: 12, gap: 6, minWidth: 104 },
  timerText: { fontFamily: UI.semibold, fontSize: 18, fontVariant: ['tabular-nums'] },
  circle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
