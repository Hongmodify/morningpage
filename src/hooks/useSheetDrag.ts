import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

// 바텀시트 윗부분(손잡이·제목)을 아래로 끌어 닫는다.
// 내용 스크롤과 부딪히지 않도록 손잡이 영역에만 panHandlers를 붙인다.
export function useSheetDrag(visible: boolean, onClose: () => void) {
  const y = useRef(new Animated.Value(0)).current;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (visible) y.setValue(0);
  }, [visible, y]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 100 || g.vy > 0.8) {
            Animated.timing(y, { toValue: 800, duration: 180, useNativeDriver: true }).start(() => close.current());
          } else {
            Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [y],
  );

  return { panHandlers: pan.panHandlers, style: { transform: [{ translateY: y }] } };
}
