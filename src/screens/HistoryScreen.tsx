import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import AdBanner from '../components/AdBanner';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateKey, Entry, listEntries, Settings } from '../storage';
import { fontStyle, UI } from '../fonts';
import { formatDateKo, WEEKDAYS, writeThemes } from '../theme';

// 기록 화면: 위에는 달력(접으면 한 주, 펼치면 한 달), 아래에는 그 달 일기 미리보기.
// 날짜나 미리보기를 누르면 그날 글을 열어 고칠 수 있다.
type Props = {
  refreshKey: number;
  onOpen: (date: string) => void;
  settings: Settings;
  onToday: () => void;
  onOpenSettings: () => void;
};

// 글을 열었다 돌아와도 보던 달과 펼침 상태를 그대로 보여 주려고 화면 밖에 기억해 둔다.
let remembered: { y: number; m: number; anchor: string; open: boolean } | null = null;

// 쓴 날 점. 안드로이드에서 작은 View의 둥근 모서리가 네모로 보여서 동그라미 그림을 쓴다.
function Dot({ size, color }: { size: number; color: string | null }) {
  if (!color) return <View style={{ width: size, height: size }} />;
  return <Image source={require('../../assets/dot.png')} tintColor={color} fadeDuration={0} style={{ width: size, height: size }} />;
}

function charCount(e: Entry) {
  return e.text.replace(/\s/g, '').length;
}

function streak(written: Set<string>): number {
  const d = new Date();
  if (!written.has(dateKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (written.has(dateKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function parseKey(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export default function HistoryScreen({ refreshKey, onOpen, settings, onToday, onOpenSettings }: Props) {
  const t = writeThemes[settings.theme] ?? writeThemes.light;
  const insets = useSafeAreaInsets();
  const today = new Date();
  const todayKey = dateKey(today);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [month, setMonth] = useState(remembered ?? { y: today.getFullYear(), m: today.getMonth(), anchor: todayKey, open: false });
  const [picker, setPicker] = useState(false);
  // 달력에서 누른 날. 고르면 아래 목록이 그날 글 하나로 바뀐다.
  const [selected, setSelected] = useState<string | null>(null);
  const [pickerYear, setPickerYear] = useState(month.y);

  useEffect(() => {
    listEntries().then(setEntries);
  }, [refreshKey]);

  const update = (next: typeof month) => {
    // 다른 달로 넘어가면 고른 날을 풀어 그 달 전체 목록을 보여 준다.
    if (next.y !== month.y || next.m !== month.m) setSelected(null);
    remembered = next;
    setMonth(next);
  };

  const byDate = useMemo(() => new Map(entries.map((e) => [e.date, e])), [entries]);
  const written = useMemo(() => new Set(byDate.keys()), [byDate]);

  // 한 달 칸
  const first = new Date(month.y, month.m, 1);
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const monthCells: (string | null)[] = [
    ...Array(first.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => dateKey(new Date(month.y, month.m, i + 1))),
  ];
  while (monthCells.length % 7) monthCells.push(null);
  const monthWeeks = Array.from({ length: monthCells.length / 7 }, (_, i) => monthCells.slice(i * 7, i * 7 + 7));

  // 접었을 때 보이는 한 주: 기준 날짜(처음엔 오늘)가 든 주
  const anchor = parseKey(month.anchor);
  const weekStart = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay());
  const oneWeek = Array.from({ length: 7 }, (_, i) =>
    dateKey(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i)),
  );

  const isCurrentMonth = month.y === today.getFullYear() && month.m === today.getMonth();
  const thisWeekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const atNow = month.open ? isCurrentMonth : weekStart >= thisWeekStart;

  // 펼쳤으면 한 달씩, 접었으면 한 주씩 넘긴다.
  const move = (delta: number) => {
    if (month.open) {
      const d = new Date(month.y, month.m + delta, 1);
      update({ ...month, y: d.getFullYear(), m: d.getMonth(), anchor: dateKey(d) });
    } else {
      const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta * 7);
      const a = d > today ? today : d;
      update({ ...month, y: a.getFullYear(), m: a.getMonth(), anchor: dateKey(a) });
    }
  };

  // 같은 달 안에서 다른 날을 골랐어도 '오늘'을 누르면 처음 상태(오늘, 고른 날 없음)로 돌아간다.
  const goToday = () => {
    setSelected(null);
    update({ y: today.getFullYear(), m: today.getMonth(), anchor: todayKey, open: month.open });
  };

  const monthEntries = entries
    .filter((e) => e.date.startsWith(`${month.y}-${String(month.m + 1).padStart(2, '0')}`))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const monthCount = monthEntries.length;
  const run = streak(written);

  // 쓴 날은 숫자 아래 점, 오늘은 테두리, 누른 날은 검은 원.
  const dayCell = (k: string | null, i: number, dimOtherMonth: boolean) => {
    if (!k) return <View key={i} style={styles.cell} />;
    const d = parseKey(k);
    const done = written.has(k);
    const isToday = k === todayKey;
    const future = k > todayKey;
    const other = dimOtherMonth && d.getMonth() !== month.m;
    const on = selected === k;
    return (
      <Pressable
        key={k}
        style={styles.cell}
        disabled={future}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${formatDateKo(k)}${done ? ', 쓴 날' : ''}`}
        onPress={() => {
          setSelected(on ? null : k);
          // 접었을 때도 고른 날이 든 주가 보이게 한다.
          if (!on && !other) {
            remembered = { ...month, anchor: k };
            setMonth(remembered);
          }
        }}
      >
        <View
          style={[
            styles.day,
            on && { backgroundColor: t.pill },
            isToday && !on && { borderWidth: 1.5, borderColor: t.pill },
          ]}
        >
          <Text
            style={[
              styles.dayNum,
              { color: on ? t.pillInk : t.ink },
              !on && (future || other) && { color: t.sub, opacity: future ? 0.45 : 0.8 },
              (isToday || done) && { fontFamily: UI.semibold },
            ]}
          >
            {d.getDate()}
          </Text>
        </View>
        <View style={styles.mark}>
          <Dot size={6} color={done ? t.pill : null} />
        </View>
      </Pressable>
    );
  };

  const selectedEntry = selected ? byDate.get(selected) : undefined;
  const shown = selected ? (selectedEntry ? [selectedEntry] : []) : monthEntries;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      {/* 오늘 쓰기와 같은 헤드라인: 큰 제목 아래 작은 글, 오른쪽에 아이콘 */}
      <View style={styles.header}>
        <View style={styles.titleBox}>
          <Text accessibilityRole="header" style={[styles.title, { color: t.title }]} numberOfLines={1}>
            Record
          </Text>
          <Text style={[styles.sub, { color: t.titleSub }]} numberOfLines={1}>
            {run > 0 ? `연속으로 ${run}일 기록했어요` : '오늘부터 기록을 시작해 보세요'}
          </Text>
        </View>
        <View style={styles.navIcons}>
          <Pressable accessibilityRole="button" accessibilityLabel="오늘 쓰기" hitSlop={10} onPress={onToday}>
            <Feather name="edit-3" size={20} color={t.icon} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="설정" hitSlop={10} onPress={onOpenSettings}>
            <Feather name="settings" size={20} color={t.icon} />
          </Pressable>
        </View>
      </View>
      <View style={[styles.card, { backgroundColor: t.paper }]}>
        <View style={styles.monthHead}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="연도와 달 고르기"
            onPress={() => {
              setPickerYear(month.y);
              setPicker((p) => !p);
            }}
            hitSlop={8}
            style={styles.monthTitleBtn}
          >
            <Text style={[styles.monthTitle, { color: t.title }]}>
              {month.y}년 {month.m + 1}월
            </Text>
            <Feather name={picker ? 'chevron-up' : 'chevron-down'} size={18} color={t.icon} />
          </Pressable>
          <View style={[styles.arrows, picker && { opacity: 0 }]} pointerEvents={picker ? 'none' : 'auto'}>
            {!(isCurrentMonth && month.anchor === todayKey && !selected) && (
              <Pressable accessibilityRole="button" onPress={goToday} hitSlop={8} style={[styles.todayBtn, { borderColor: t.line }]}>
                <Text style={[styles.todayText, { color: t.ink }]}>오늘</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={month.open ? '이전 달' : '이전 주'} onPress={() => move(-1)} hitSlop={8} style={styles.arrow}>
              <Feather name="chevron-left" size={22} color={t.icon} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={month.open ? '다음 달' : '다음 주'}
              onPress={() => move(1)}
              hitSlop={8}
              style={styles.arrow}
              disabled={atNow}
            >
              <Feather name="chevron-right" size={22} color={t.icon} style={atNow && { opacity: 0.25 }} />
            </Pressable>
          </View>
        </View>

        {picker ? (
          // 연도를 넘기고 달을 고른다.
          <View style={styles.picker}>
            <View style={styles.yearRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="이전 해" onPress={() => setPickerYear((y) => y - 1)} hitSlop={8} style={styles.arrow}>
                <Feather name="chevron-left" size={22} color={t.icon} />
              </Pressable>
              <Text style={[styles.yearText, { color: t.ink }]}>{pickerYear}년</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="다음 해"
                onPress={() => setPickerYear((y) => y + 1)}
                hitSlop={8}
                style={styles.arrow}
                disabled={pickerYear >= today.getFullYear()}
              >
                <Feather name="chevron-right" size={22} color={t.icon} style={pickerYear >= today.getFullYear() && { opacity: 0.25 }} />
              </Pressable>
            </View>
            <View style={styles.monthGrid}>
              {Array.from({ length: 12 }, (_, m) => {
                const future = pickerYear > today.getFullYear() || (pickerYear === today.getFullYear() && m > today.getMonth());
                const on = pickerYear === month.y && m === month.m;
                const prefix = `${pickerYear}-${String(m + 1).padStart(2, '0')}`;
                const has = entries.some((e) => e.date.startsWith(prefix));
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    disabled={future}
                    onPress={() => {
                      const isNow = pickerYear === today.getFullYear() && m === today.getMonth();
                      update({ y: pickerYear, m, anchor: isNow ? todayKey : dateKey(new Date(pickerYear, m, 1)), open: true });
                      setPicker(false);
                    }}
                    style={[styles.monthCell, on && { backgroundColor: t.pill }]}
                  >
                    <Text style={[styles.monthCellText, { color: on ? t.pillInk : t.ink }, future && { color: t.sub, opacity: 0.45 }]}>
                      {m + 1}월
                    </Text>
                    <Dot size={5} color={has ? (on ? t.pillInk : t.pill) : null} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.week}>
              {WEEKDAYS.map((w) => (
                <Text key={w} style={[styles.weekday, { color: t.sub }]}>
                  {w}
                </Text>
              ))}
            </View>
            {month.open ? (
              monthWeeks.map((w, wi) => (
                <View key={wi} style={styles.week}>
                  {w.map((k, i) => dayCell(k, i, false))}
                </View>
              ))
            ) : (
              <View style={styles.week}>{oneWeek.map((k, i) => dayCell(k, i, true))}</View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={month.open ? '달력 접기' : '달력 펼치기'}
              onPress={() => update({ ...month, open: !month.open })}
              hitSlop={8}
              style={styles.toggle}
            >
              <Feather name={month.open ? 'chevron-up' : 'chevron-down'} size={22} color={t.icon} />
            </Pressable>
          </>
        )}
      </View>

      {selected ? (
        <View style={styles.stats}>
          <Text style={[styles.statText, styles.statStrong, { color: t.title }]}>{formatDateKo(selected)}</Text>
          <Pressable accessibilityRole="button" onPress={() => setSelected(null)} hitSlop={8}>
            <Text style={[styles.statText, { color: t.titleSub }]}>{month.m + 1}월 전체 보기</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.stats}>
          <Text style={[styles.statText, { color: t.titleSub }]}>
            {month.m + 1}월에 <Text style={[styles.statStrong, { color: t.title }]}>{monthCount}일</Text> 썼어요
          </Text>
        </View>
      )}

      {shown.length === 0 ? (
        <View style={[styles.entry, styles.empty, { backgroundColor: t.paper }]}>
          <Text style={[styles.emptyText, { color: t.sub }]}>
            {selected ? '기록한 글이 없어요.' : `${month.m + 1}월에는 아직 쓴 글이 없어요.`}
          </Text>
          {/* 날짜를 골랐으면 그날 글을, 아니면 오늘 글을 쓰러 간다. */}
          {(
            <Pressable accessibilityRole="button" onPress={() => (selected ? onOpen(selected) : onToday())} style={[styles.writeBtn, { backgroundColor: t.pill }]}>
              <Feather name="edit-3" size={15} color={t.pillInk} />
              <Text style={[styles.writeBtnText, { color: t.pillInk }]}>페이지 채우기</Text>
            </Pressable>
          )}
        </View>
      ) : (
        shown.map((e) => (
          <Pressable
            key={e.date}
            accessibilityRole="button"
            accessibilityLabel={`${formatDateKo(e.date)} 글 열기`}
            style={[styles.entry, { backgroundColor: t.paper }]}
            onPress={() => onOpen(e.date)}
          >
            <View style={styles.entryHead}>
              <Text style={[styles.entryDate, { color: t.title }]}>{formatDateKo(e.date)}</Text>
              <View style={styles.metaRow}>
                <Text style={[styles.meta, { color: t.sub }]}>
                  {charCount(e).toLocaleString()}자{e.elapsedSec ? ` · ${Math.round(e.elapsedSec / 60)}분` : ''}
                </Text>
                {/* 눌러서 열 수 있다는 표시 */}
                <Feather name="chevron-right" size={16} color={t.sub} />
              </View>
            </View>
            <Text style={[fontStyle(settings.fontKey, 15), styles.preview, { color: t.body }]} numberOfLines={selected ? 8 : 3}>
              {e.text.trim()}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
    {/* 배너 광고는 기록 화면 아래에만 둔다. */}
    <AdBanner background={t.paper} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 12, paddingBottom: 40, gap: 10 },
  // 오늘 쓰기 헤더와 같은 값(좌우 28 = 바깥 12 + 16)
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  titleBox: { flex: 1, gap: 8, marginRight: 12 },
  title: { fontFamily: UI.extrabold, fontSize: 40, lineHeight: 48, letterSpacing: -0.4 },
  sub: { fontFamily: UI.regular, fontSize: 16, letterSpacing: -0.16 },
  // 아이콘은 큰 제목 줄(높이 48) 가운데에 맞춘다.
  navIcons: { flexDirection: 'row', gap: 18, height: 48, alignItems: 'center' },
  card: { borderRadius: 26, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8, marginBottom: 6 },
  monthTitleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  monthTitle: { fontFamily: UI.extrabold, fontSize: 20, letterSpacing: -0.2 },
  arrows: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  arrow: { padding: 6 },
  todayBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginRight: 4 },
  todayText: { fontFamily: UI.medium, fontSize: 13 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: UI.regular, fontSize: 12, paddingVertical: 6 },
  cell: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mark: { marginTop: 3 },
  dayNum: { fontFamily: UI.regular, fontSize: 15 },
  toggle: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 16 },
  picker: { paddingBottom: 12 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 8 },
  yearText: { fontFamily: UI.semibold, fontSize: 17, minWidth: 70, textAlign: 'center' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: { width: '25%', height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 4 },
  monthCellText: { fontFamily: UI.medium, fontSize: 15 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 2 },
  statText: { fontFamily: UI.regular, fontSize: 13 },
  statStrong: { fontFamily: UI.semibold },
  entry: { borderRadius: 20, padding: 18, gap: 8 },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  entryDate: { fontFamily: UI.semibold, fontSize: 15 },
  meta: { fontFamily: UI.regular, fontSize: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  writeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 18, borderRadius: 20, marginTop: 14 },
  writeBtnText: { fontFamily: UI.semibold, fontSize: 14 },
  preview: { lineHeight: 24 },
  empty: { alignItems: 'center', paddingVertical: 28 },
  emptyText: { fontFamily: UI.regular, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
