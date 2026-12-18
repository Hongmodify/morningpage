import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

// 바텀시트: 열릴 때 시트만 아래에서 올라오고(어두운 배경은 Modal fade로 제자리에서 나타남),
// 손잡이·제목을 아래로 끌거나 dismiss()를 부르면 시트가 내려간 뒤 닫힌다.
// 내용 스크롤과 부딪히지 않도록 panHandlers는 손잡이 영역에만 붙인다.
const OFF = 900;

export function useSheetDrag(visible: boolean, onClose: () => void) {
  const y = useRef(new Animated.Value(OFF)).current;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!visible) return;
    y.setValue(OFF);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 16 }).start();
  }, [visible, y]);

  const dismiss = useMemo(
    () => () => Animated.timing(y, { toValue: OFF, duration: 200, useNativeDriver: true }).start(() => close.current()),
    [y],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 100 || g.vy > 0.8) dismiss();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [y, dismiss],
  );

  // 시트가 내려가는 만큼 어두운 배경도 옅어진다(배경 자체는 움직이지 않음).
  const dimOpacity = y.interpolate({ inputRange: [0, 400], outputRange: [1, 0], extrapolate: 'clamp' });

  return { panHandlers: pan.panHandlers, style: { transform: [{ translateY: y }] }, dimStyle: { opacity: dimOpacity }, dismiss };
}
