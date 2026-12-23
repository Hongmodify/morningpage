import { AppState } from 'react-native';

// 글쓰기 타이머. 쓰기 화면이 닫혀도(기록·설정에 다녀와도) 이어지도록 화면 밖에 둔다.
// 앱이 뒤로 가 있는 동안은 멈추고, 돌아오면 이어서 흐른다.
let run: { day: string; base: number; since: number } | null = null;
let away = AppState.currentState === 'background';

const passed = () => (run && !away ? (Date.now() - run.since) / 1000 : 0);

AppState.addEventListener('change', (s) => {
  const nowAway = s !== 'active';
  if (nowAway === away) return;
  if (run) run = { ...run, base: run.base + passed(), since: Date.now() };
  away = nowAway;
});

export function startTimer(day: string, fromSec: number) {
  run = { day, base: fromSec, since: Date.now() };
}

export function stopTimer(day: string) {
  if (run?.day === day) run = null;
}

// 그날 타이머가 흐르고 있으면 지금까지의 초, 아니면 null.
export function runningSeconds(day: string): number | null {
  return run?.day === day ? Math.floor(run.base + passed()) : null;
}
