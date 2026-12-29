# 모닝페이지 (첫 버전)

Expo(React Native) + TypeScript. iOS와 Android를 한 코드로 만든다.

## 기능
- 오늘 쓰기: 날짜별로 하루 한 편, 입력을 멈추면 0.7초 뒤 자동 저장
- 하루 목표: 타이머(기본 45분)는 늘 표시, 분량(기본 1,500자, 추측값)은 화면 위에 글자 수로 표시. 시간이 다 되면 짧은 진동과 안내만 하고 글쓰기는 막지 않음
- 기록: 달력 탭(쓴 날 표시, 이달 쓴 날 수, 연속 일수, 빠진 날 채워 쓰기)과 일기장 탭(날짜별 목록, 다시 보고 고치거나 지우기)
- 설정: 글씨체 11종(바탕·명조 4, 고딕·돋움 3, 손글씨 4, 모두 SIL OFL), 글자 크기, 아침 알림 요일과 시간
- 모든 글은 기기 안(AsyncStorage)에만 저장

## 실행
```
npm install
npx expo start        # 휴대폰의 Expo Go 앱으로 QR을 찍으면 바로 실행
```
알림은 Expo Go에서도 로컬 알림으로 동작하지만, 출시 전에는 개발 빌드(`npx expo run:ios` / `run:android` 또는 EAS Build)로 확인할 것.

## 출시
EAS Build로 빌드하고 EAS Submit으로 App Store / Google Play에 올린다. Apple Developer(연 99달러)와 Google Play Console(1회 25달러) 계정이 필요하다.
번들 ID `com.morningpage.app`은 임시값이다.

## 구조
- `App.tsx` 탭 전환, 글꼴 로딩
- `src/storage.ts` 글과 설정 저장
- `src/notifications.ts` 요일별 주간 알림 예약
- `src/fonts.ts` 글꼴 목록
- `src/analytics.ts` 익명 사용 통계와 오류 기록(Expo Observe). 보내는 항목은 이 파일에만 있고, 글 내용은 보내지 않음
- `src/screens/` 쓰기, 기록, 설정 화면
