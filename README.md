# ieogallae-proto

"이어갈래?" 화면 프로토타입. Google Stitch에서 만든 와이어프레임 28개를 그대로 올리고, 버튼만 다음 화면으로 이어 두었다.

- `stitch/`: Stitch에서 내보낸 원본 (화면별 `code.html`, 디자인 시스템 `low_fi_wireframe_system.md`)
- `public/nav.js`: 버튼과 화면 연결표. 연결을 바꾸려면 여기의 `LINKS`만 고치면 된다.
- `public/interact.js`: 화면 안에서 바뀌는 동작 (선택, 토글, 인원 수, 달력 범위, 테이프, 캡처 추가, 복사, 캘린더 추가). 같은 화면에 있는 Stitch 스타일만 옮겨 쓴다.
- `public/decorate.js`: A3-C 초대장 꾸미기 (테이프·스티커·사진 옮기기, 갤러리 사진, 픽셀 펜).
- `public/people.js`: A1 인원 수를 뒤 화면 숫자·이름·자리에 반영 (6명이면 원본 그대로).
- `scripts/build.mjs`: 원본을 `dist/`로 옮기면서 tailwind CDN 대신 미리 빌드한 CSS를 붙인다. 화면 모양은 바꾸지 않는다.

## 실행

```
npm install
npm run build   # dist/ 생성
npm run dev     # 빌드 후 http://localhost:5173
```

## 주소

- `/`: S0 스플래시로 시작한다. 화면을 누르면 L0 랜딩으로 넘어간다.
- `/a1`, `/b5-s`처럼 화면 ID로 바로 열 수 있다.
- `/screens`: 전체 화면 목록.

## 새 Stitch 내보내기로 바꾸기

`stitch/` 폴더 내용을 새 zip 내용으로 덮어쓰고 `npm run build`. 화면 폴더 이름이 새로 생기면 `scripts/build.mjs`의 `SCREENS`에 ID를 추가한다.
