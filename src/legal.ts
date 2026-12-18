// 개인정보처리방침·앱 정보. 출시 전에 OPERATOR·CONTACT_EMAIL·POLICY_URL을 실제 값으로 바꿔야 함.
export const OPERATOR = '모닝페이지';
export const CONTACT_EMAIL = 'hongstephy@gmail.com'; // 비어 있으면 '문의하기' 줄을 숨김
export const POLICY_URL = 'https://alpine-phosphorus-f8e.notion.site/43aabea1231b807586f9ff172dee354c'; // 스토어에 등록한 공개 주소
export const POLICY_EFFECTIVE = '2026년 12월 18일';

export type LegalSection = { title: string; body: string };

export const PRIVACY_POLICY: LegalSection[] = [
  {
    title: '한눈에 보기',
    body:
      '모닝페이지는 회원가입이나 로그인이 없어요. 쓴 글, 설정, 알림 시간은 모두 이 기기 안에만 저장되고, 운영자 서버로 보내지 않아요. 운영자는 여러분의 글을 볼 수 없어요.\n\n다만 기록 화면 아래 배너 광고를 위해 Google AdMob이 광고 식별자 같은 기기 정보를 처리해요. 쓴 글은 광고에 절대 쓰이지 않아요.',
  },
  {
    title: '1. 기기 안에만 저장하는 정보',
    body:
      '• 쓴 글, 쓴 날짜, 쓰는 데 걸린 시간\n• 알림 요일·시간, 하루 목표, 글씨체, 화면 테마 같은 설정\n\n이 정보는 기기 안의 앱 저장 공간에만 있어요. 휴대폰의 기본 백업(iCloud, Google 백업)을 켜 두었다면 그 백업에 함께 담길 수 있고, 이는 Apple·Google과 이용자 사이의 약관을 따라요.',
  },
  {
    title: '2. 광고를 위해 처리되는 정보',
    body:
      '기록 화면 아래 배너 광고는 Google AdMob이 보여줘요. 이때 Google이 다음 정보를 자동으로 수집·처리할 수 있어요.\n\n• 광고 식별자(Android 광고 ID, iOS 광고 식별자)\n• IP 주소, 기기 종류, 운영체제, 앱 정보\n• 광고 노출·클릭 기록\n\n모닝페이지는 맞춤형 광고를 요청하지 않고 일반 광고만 보여줘요. 쓴 글이나 글에서 나온 정보는 광고 SDK에 전달하지 않아요. 글을 쓰는 화면에는 광고가 없어요.\n\nGoogle의 처리 방식은 Google 개인정보처리방침(policies.google.com/privacy)에서 볼 수 있어요.',
  },
  {
    title: '3. 제3자 제공과 처리 위탁',
    body:
      '모닝페이지 운영자는 이용자의 개인정보를 받지 않으므로 다른 곳에 제공하거나 맡기는 일이 없어요. 광고는 Google LLC(미국)가 직접 처리하며, 이 과정에서 위 2번의 정보가 국외로 전송될 수 있어요.',
  },
  {
    title: '4. 권한 사용',
    body:
      '• 알림: 아침 알림을 보낼 때만 써요. 알림은 기기 안에서 예약되며 서버를 거치지 않아요. 설정에서 언제든 끌 수 있어요.\n• 파일: 기록 내보내기·가져오기를 직접 누를 때만 써요.',
  },
  {
    title: '5. 보관 기간과 삭제',
    body:
      '글은 이용자가 지우거나 앱을 삭제할 때까지 기기에 남아요. 기록 화면에서 글을 열고 "기록 삭제"를 누르면 바로 지워지고, 앱을 삭제하면 모든 기록이 함께 지워져요. 내보낸 파일은 이용자가 보관한 곳에서 직접 지워야 해요.\n\n광고 식별자는 기기 설정에서 재설정하거나 광고 추적을 제한할 수 있어요.',
  },
  {
    title: '6. 이용자의 권리',
    body:
      '모든 정보가 이용자의 기기에 있으므로 언제든 직접 보고, 고치고, 내보내고, 지울 수 있어요. 광고와 관련된 정보는 Google에 열람·삭제를 요청할 수 있어요.',
  },
  {
    title: '7. 아동',
    body: '모닝페이지는 만 14세 미만 아동을 대상으로 하지 않으며, 아동의 정보를 일부러 수집하지 않아요.',
  },
  {
    title: '8. 안전성 확보',
    body:
      '글은 기기의 앱 전용 저장 공간에 있어 다른 앱이 읽을 수 없어요. 휴대폰 잠금을 켜 두면 더 안전해요.',
  },
  {
    title: '9. 문의',
    body: '개인정보 보호책임자: ' + OPERATOR + ' 운영자\n문의: ' + (CONTACT_EMAIL || '(출시 전 이메일 추가 예정)'),
  },
  {
    title: '10. 변경',
    body: `이 방침을 바꾸면 앱 업데이트와 함께 알려드려요.\n시행일: ${POLICY_EFFECTIVE}`,
  },
];

export { OPEN_SOURCE, OFL_TEXT, MIT_TEXT } from './licenses';
