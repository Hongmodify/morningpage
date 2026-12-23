import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// 키보드가 화면 맨 아래에서부터 가리는 높이. 키보드가 없으면 0.
// 안드로이드는 앱이 화면 끝까지 그려져서(edge-to-edge) 키보드가 올라와도 창이 줄어들지 않는다.
// 그래서 두 플랫폼 모두 이 값만큼 직접 올린다.
export function useKeyboardLift() {
  const bottom = useSafeAreaInsets().bottom;
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      if (ios) Keyboard.scheduleLayoutAnimation(e);
      setHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      if (ios && e) Keyboard.scheduleLayoutAnimation(e);
      setHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (height <= 0) return 0;
  // 안드로이드가 알려 주는 높이에는 아래 내비게이션 막대가 빠져 있다.
  return Platform.OS === 'android' ? height + bottom : height;
}
