export const colors = {
  bg: '#FBF7F0',
  paper: '#FFFDF8',
  ink: '#2E2A25',
  sub: '#8A8277',
  line: '#E8E1D5',
  accent: '#D9822B',
  accentSoft: '#F6E3CF',
  danger: '#B3473B',
};

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDateKo(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${m}월 ${d}일 ${WEEKDAYS[date.getDay()]}요일`;
}

// 오늘 쓰기 화면 작은 날짜: 12월 18일 금요일
export function formatDateShortKo(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${m}월 ${d}일 ${WEEKDAYS[date.getDay()]}요일`;
}

// 2026년 12월 18일 금요일
export function formatDateFullKo(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${y}년 ${m}월 ${d}일 ${WEEKDAYS[date.getDay()]}요일`;
}

export function pad2(n: number) {
  return String(n).padStart(2, '0');
}

// 오늘 쓰기 화면 전용 색. 종이 같은 밝은 회색과 검정, 또는 그 반대.
export const writeThemes = {
  light: { bg: '#EDECEA', paper: '#FFFFFF', ink: '#141414', body: '#2A2722', sub: '#8C8B87', icon: '#686868', title: '#252420', titleSub: '#484740', pill: '#252420', pillInk: '#FFFFFF', pillSub: '#A5A5A5', line: '#D9D8D4', switchOn: '#252420', switchOff: '#D9D8D4', switchThumbOff: '#FFFFFF' },
  dark: { bg: '#141414', paper: '#1F1F1E', ink: '#ECEBE8', body: '#E2E0DB', sub: '#76756F', icon: '#9A9994', title: '#ECEBE8', titleSub: '#B5B3AC', pill: '#ECEBE8', pillInk: '#0E0E0E', pillSub: '#6B6B6B', line: '#2A2A2A', switchOn: '#7D7C76', switchOff: '#3A3A38', switchThumbOff: '#A3A29C' },
};
