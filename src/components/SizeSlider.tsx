import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

type Props = {
  value: number;
  min: number;
  max: number;
  trackColor: string;
  color: string;
  // 끄는 동안 정수 크기가 바뀔 때마다
  onSlide: (v: number) => void;
  // 손을 뗐을 때 한 번. 저장처럼 무거운 일은 여기서 한다.
  onDone: (v: number) => void;
};

// 글자 크기 막대. 손잡이는 화면을 다시 그리지 않고 손가락을 바로 따라간다.
export default function SizeSlider({ value, min, max, trackColor, color, onSlide, onDone }: Props) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const drag = useRef<{ pageX: number; startX: number; value: number } | null>(null);

  const xOf = (v: number) => ((v - min) / (max - min)) * width;
  const clampX = (px: number) => Math.min(width, Math.max(0, px));
  const valueOf = (px: number) => Math.round(min + (width ? px / width : 0) * (max - min));

  useEffect(() => {
    if (!drag.current) x.setValue(xOf(value));
  }, [value, width]);

  const slideTo = (px: number) => {
    if (!drag.current) return;
    const at = clampX(px);
    x.setValue(at);
    const v = valueOf(at);
    if (v !== drag.current.value) {
      drag.current.value = v;
      onSlide(v);
    }
  };

  const finish = () => {
    if (!drag.current) return;
    const v = drag.current.value;
    drag.current = null;
    x.setValue(xOf(v));
    onDone(v);
  };

  const step = (v: number) => onDone(Math.min(max, Math.max(min, v)));

  return (
    <View
      style={styles.hit}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        drag.current = { pageX: e.nativeEvent.pageX, startX: e.nativeEvent.locationX, value };
        slideTo(e.nativeEvent.locationX);
      }}
      onResponderMove={(e) => {
        const d = drag.current;
        if (d) slideTo(d.startX + e.nativeEvent.pageX - d.pageX);
      }}
      onResponderRelease={finish}
      onResponderTerminate={finish}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`글자 크기 ${value}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <View pointerEvents="none" style={[styles.track, { backgroundColor: trackColor }]}>
        <Animated.View
          style={[styles.fill, { backgroundColor: color, transform: [{ translateX: Animated.subtract(x, width) }] }]}
        />
      </View>
      <Animated.View pointerEvents="none" style={[styles.thumb, { backgroundColor: color, transform: [{ translateX: x }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { flex: 1, height: 36, justifyContent: 'center' },
  track: { height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { width: '100%', height: 3 },
  thumb: { position: 'absolute', left: -9, top: 9, width: 18, height: 18, borderRadius: 9 },
});
