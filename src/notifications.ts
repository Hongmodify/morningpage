import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Settings } from './storage';

const CHANNEL_ID = 'morning-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: '아침 알림',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

// 설정이 바뀔 때마다 기존 알림을 모두 지우고 요일별 주간 알림을 다시 건다.
// 빠르게 여러 번 바꿔도 앞의 작업과 섞여 알림이 남거나 겹치지 않게 차례로 처리한다.
let queue: Promise<unknown> = Promise.resolve();
export function applyReminder(s: Settings): Promise<boolean> {
  const call = queue.then(() => reschedule(s));
  queue = call.catch(() => {});
  return call;
}

async function reschedule(s: Settings): Promise<boolean> {
  // 웹 미리보기에서는 알림을 걸 수 없으니 설정만 저장한다.
  if (Platform.OS === 'web') return true;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.reminderEnabled || s.reminderDays.length === 0) return true;
  const ok = await ensurePermission();
  if (!ok) return false;
  for (const day of s.reminderDays) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '모닝페이지',
        body: '좋은 아침이에요. 떠오르는 대로 써 볼까요?',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        channelId: CHANNEL_ID,
        weekday: day + 1, // expo는 1=일요일
        hour: s.reminderHour,
        minute: s.reminderMinute,
      },
    });
  }
  return true;
}
