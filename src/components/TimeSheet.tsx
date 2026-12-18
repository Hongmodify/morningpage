import { useEffect, useRef, useState } from 'react';
import { Modal, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UI } from '../fonts';
import { pad2, writeThemes } from '../theme';

type Theme = (typeof writeThemes)['light'];

// 아래에서 올라오는 시간 선택 창. 시·분·오전/오후 세 줄을 위아래로 굴려 고르고 '완료'로 저장한다.
// 휴대폰과 웹에서 똑같이 보이도록 기기 기본 창 대신 직접 그린다.
type Props = {
  visible: boolean;
  hour: number; // 0~23
  minute: number;
  theme: Theme;
  onClose: () => void;
  onDone: (hour: number, minute: number) => void;
};

const ITEM = 48;
const VISIBLE = 5; // 가운데 줄 위아래로 두 줄씩

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1)); // 1~12
const MINUTES = Array.from({ length: 60 }, (_, i) => pad2(i));
const AMPM = ['오전', '오후'];

export default function TimeSheet({ visible, hour, minute, theme: t, onClose, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [h12, setH12] = useState(0); // HOURS 인덱스
  const [m, setM] = useState(0);
  const [pm, setPm] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setH12(((hour + 11) % 12));
    setM(minute);
    setPm(hour >= 12 ? 1 : 0);
  }, [visible, hour, minute]);

  const done = () => {
    const h = ((h12 + 1) % 12) + (pm ? 12 : 0);
    onDone(h, m);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.dim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />
        <View style={[styles.sheet, { backgroundColor: t.paper, paddingBottom: 16 + insets.bottom }]} accessibilityViewIsModal>
          <View style={[styles.grabber, { backgroundColor: t.line }]} />
          <Text style={[styles.title, { color: t.title }]}>시간 선택</Text>
          <View style={styles.wheels}>
            <Wheel items={HOURS} index={h12} onChange={setH12} t={t} label="시" />
            <Wheel items={MINUTES} index={m} onChange={setM} t={t} label="분" />
            <Wheel items={AMPM} index={pm} onChange={setPm} t={t} label="오전 오후" />
          </View>
          <Pressable accessibilityRole="button" onPress={done} style={[styles.doneBtn, { backgroundColor: t.pill }]}>
            <Text style={[styles.doneText, { color: t.pillInk }]}>완료</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Wheel({
  items,
  index,
  onChange,
  t,
  label,
}: {
  items: string[];
  index: number;
  onChange: (i: number) => void;
  t: Theme;
  label: string;
}) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [live, setLive] = useState(index);

  // 처음 열릴 때와 값이 밖에서 바뀔 때 그 줄로 옮긴다.
  useEffect(() => {
    setLive(index);
    const id = setTimeout(() => ref.current?.scrollTo({ y: index * ITEM, animated: false }), 0);
    return () => clearTimeout(id);
  }, [index]);

  const pick = (i: number, animated = true) => {
    const c = Math.max(0, Math.min(items.length - 1, i));
    ref.current?.scrollTo({ y: c * ITEM, animated });
    setLive(c);
    if (c !== index) onChange(c);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setLive(Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM))));
    // 웹은 스크롤이 멈춘 뒤 가까운 줄에 맞춘다.
    if (Platform.OS === 'web') {
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => pick(Math.round(y / ITEM)), 120);
    }
  };

  return (
    <View style={styles.wheel} accessibilityLabel={label}>
      <View pointerEvents="none" style={[styles.highlight, { backgroundColor: t.bg }]} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={(e) => pick(Math.round(e.nativeEvent.contentOffset.y / ITEM))}
        contentContainerStyle={{ paddingVertical: ITEM * Math.floor(VISIBLE / 2) }}
      >
        {items.map((it, i) => {
          const d = Math.abs(i - live);
          return (
            <Pressable key={it} onPress={() => pick(i)} style={styles.item} accessibilityRole="button" accessibilityLabel={it}>
              <Text
                style={[
                  styles.itemText,
                  { color: d === 0 ? t.title : t.sub, opacity: d === 0 ? 1 : d === 1 ? 0.8 : 0.4 },
                  d === 0 && { fontFamily: UI.semibold },
                ]}
              >
                {it}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 430, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 24, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 18 },
  title: { fontFamily: UI.semibold, fontSize: 17 },
  wheels: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 16 },
  wheel: { width: 88, height: ITEM * VISIBLE, justifyContent: 'center' },
  highlight: { position: 'absolute', left: 0, right: 0, top: ITEM * Math.floor(VISIBLE / 2), height: ITEM, borderRadius: 14 },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  itemText: { fontFamily: UI.regular, fontSize: 22, fontVariant: ['tabular-nums'] },
  doneBtn: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  doneText: { fontFamily: UI.semibold, fontSize: 16 },
});
