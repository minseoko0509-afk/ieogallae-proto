// Stitch에서 내보낸 화면(stitch/*/code.html)을 그대로 dist/에 옮긴다.
// 바꾸는 것은 세 가지뿐이다.
//   1. tailwind CDN 스크립트 -> 미리 빌드한 /tw.css
//   2. Stitch가 표시한 화면 높이(data-stitch-vh)를 실제 폰 화면 높이로
//   3. 버튼 연결용 /nav.js, 화면 안 동작용 /interact.js 추가
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, cpSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const SRC = 'stitch'
const OUT = 'dist'

// Stitch 폴더 이름 -> 화면 ID (주소에도 그대로 쓴다)
const SCREENS = {
  s0_splash: 's0',
  l0_landing: 'l0',
  a1_basic_info: 'a1',
  a2_response_settings: 'a2',
  a3_deadline_alerts: 'a3',
  a3_m_modal: 'a3-m',
  a3_c_invite_decorate: 'a3-c',
  a4_created_share: 'a4',
  b1_invite_landing: 'b1',
  b1_l_late_response: 'b1-l',
  b2_name_input: 'b2',
  b3_calendar_upload: 'b3',
  b4_analyzing: 'b4',
  b5_double_check: 'b5',
  b5_m_manual_check: 'b5-m',
  b5_n_notification_setup: 'b5-n',
  b5_s_day_bottom_sheet: 'b5-s',
  b5_t_web_push_tutorial: 'b5-t',
  b6_submitted: 'b6',
  c1_status_under_70: 'c1',
  c2_tentative_result_70: 'c2',
  c2_s_date_detail_bottom_sheet: 'c2-s',
  c3_confirm_host_only: 'c3',
  c3_d_deadline_passed: 'c3-d',
  d1_confirmed: 'd1',
  d2_share_bottom_sheet: 'd2',
  og_1_invite_1200x630: 'og-1',
  og_2_confirmed_1200x630: 'og-2',
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
cpSync('public', OUT, { recursive: true })

// 캘린더 캡처 글자 읽기(OCR): tesseract.js를 사이트 안에 같이 올린다 (외부 CDN 없이)
const OCR = `${OUT}/ocr`
mkdirSync(`${OCR}/core`, { recursive: true })
mkdirSync(`${OCR}/lang`, { recursive: true })
for (const f of ['tesseract.min.js', 'worker.min.js']) cpSync(`node_modules/tesseract.js/dist/${f}`, `${OCR}/${f}`)
for (const f of readdirSync('node_modules/tesseract.js-core')) {
  if (/\.wasm\.js$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${OCR}/core/${f}`)
}
for (const l of ['kor', 'eng']) {
  cpSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `${OCR}/lang/${l}.traineddata.gz`)
}

// 배포할 때마다 바뀌는 번호를 붙여, 폰 브라우저가 예전 스크립트를 그대로 쓰지 않게 한다
const V = Date.now().toString(36)
const FIXED_IMG = { '4db2a307': '/chars/rabbit.png', b04381f4: '/chars/seal.png' }
const list = []
for (const dir of readdirSync(SRC)) {
  const file = `${SRC}/${dir}/code.html`
  if (!existsSync(file)) continue
  const id = SCREENS[dir]
  if (!id) throw new Error(`화면 ID가 없는 Stitch 폴더: ${dir}`)
  let html = readFileSync(file, 'utf8')
  const title = (html.match(/<title>(.*?)<\/title>/) || [])[1] || id
  html = html
    .replace(/<script src="https:\/\/cdn\.tailwindcss\.com[^"]*"><\/script>/, '<link rel="stylesheet" href="/tw.css?v=' + V + '">')
    .replace(/<script id="tailwind-config">[\s\S]*?<\/script>/, '')
    .replace(/class="([^"]*)" data-stitch-vh="([^"]*)===([^"]*)"/g, (m, cls, from, to) =>
      `class="${cls.split(' ').map((c) => (c === from ? to : c)).join(' ')}"`)
    // 토끼·물범 그림: Stitch에 박힌 그림은 위쪽에 하얀 줄(배경 찌꺼기)이 남아 있어, 지운 /chars 그림으로 바꾼다
    .replace(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g, (m, b) => FIXED_IMG[createHash('md5').update(b).digest('hex').slice(0, 8)] || m)
    .replace('<body', `<body data-screen="${id}"`)
    .replace('</body>', '<script src="/people.js?v=' + V + '"></script>\n<script src="/me.js?v=' + V + '"></script>\n<script src="/settings.js?v=' + V + '"></script>\n<script src="/calread.js?v=' + V + '"></script>\n<script src="/calscreens.js?v=' + V + '"></script>\n<script src="/results.js?v=' + V + '"></script>\n<script src="/interact.js?v=' + V + '"></script>\n<script src="/decorate.js?v=' + V + '"></script>\n<script src="/nav.js?v=' + V + '"></script>\n<script src="/ut.js?v=' + V + '"></script>\n</body>')
  writeFileSync(`${OUT}/${id}.html`, html)
  list.push({ id, title })
}

// Stitch에 없는, 직접 만든 화면(extra/<id>.html). 같은 스크립트를 붙이고, <!--LOGO-->에는 Stitch 로고를 넣는다
const LOGO = (readFileSync(`${SRC}/b1_invite_landing/code.html`, 'utf8').match(/<svg viewBox="0 0 72 18"[\s\S]*?<\/svg>/) || [''])[0]
const EXTRA = { 'a0': 'a1', 'a4-k': 'b1', 'b0': 'b1', 'b0-k': 'b1', 'c0': 'c2', 'c0-k': 'c2', 'd2-k': 'og-1', 'ut': 's0' } // 화면 ID: 목록에서 이 화면 바로 앞에 둔다
for (const f of existsSync('extra') ? readdirSync('extra') : []) {
  const id = f.replace(/\.html$/, '')
  if (!(id in EXTRA)) continue
  let html = readFileSync(`extra/${f}`, 'utf8')
  const title = (html.match(/<title>(.*?)<\/title>/) || [])[1] || id
  html = html
    .replace(/__V__/g, V)
    .split('<!--LOGO-->').join(LOGO)
    .replace('<body', `<body data-screen="${id}"`)
    .replace('</body>', (id === 'ut' ? [] : ['people', 'me', 'settings', 'interact', 'nav', 'ut']).map((n) => '<script src="/' + n + '.js?v=' + V + '"></script>').join('\n') + '\n</body>')
  writeFileSync(`${OUT}/${id}.html`, html)
  list.push({ id, title })
}

// 첫 화면은 S0 스플래시
writeFileSync(`${OUT}/index.html`, `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta http-equiv="refresh" content="0; url=/s0"><title>이어갈래?</title></head><body></body></html>\n`)

// 확인용 화면 목록
const order = Object.values(SCREENS)
for (const [x, before] of Object.entries(EXTRA)) order.splice(order.indexOf(before), 0, x)
list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
writeFileSync(`${OUT}/screens.html`, `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0"><title>화면 목록 — 이어갈래?</title>
<link rel="stylesheet" href="/tw.css">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet">
</head><body class="bg-surface text-on-surface font-body">
<main class="w-full max-w-[390px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-sm">
<h1 class="font-title text-title-lg">화면 목록</h1>
${list.map((s) => `<a class="block bg-surface-subtle border-[1.5px] border-border px-gutter-md py-gutter-sm text-body-md" href="/${s.id}">${s.title.replace(/ — 이어갈래\?$/, '')}</a>`).join('\n')}
</main></body></html>\n`)

execSync(`npx tailwindcss -c tailwind.config.cjs -i scripts/tailwind.in.css -o ${OUT}/tw.css --minify`, { stdio: 'inherit' })
console.log(`${list.length}개 화면을 ${OUT}/에 만들었어`)
