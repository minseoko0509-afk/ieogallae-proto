// B4 캡처 읽기 화면, B5 달력 확인 화면 (calread.js를 쓴다)
// 저장하는 것
//   sessionStorage ieogallae:ocr   B4에서 읽은 글자와 위치 { id, pages, failed }
//   sessionStorage ieogallae:capview  B5 원본 비교용 캡처 사본 { id, imgs: [data URL] } (이 탭에서만, 친구 화면에는 안 씀)
//   localStorage   ieogallae:month B4에서 고른 달 'YYYY-MM'
//   localStorage   ieogallae:b5    B5 날짜별 상태 { key, ocrId, days: { 날짜: { st, text, from, to } } }
//     st: ok 가능(O) · part 부분 가능(세모) · no 불가(X) · unk 일정 아직 안 나옴(?)
(function () {
  var id = document.body.getAttribute('data-screen')
  if (id !== 'b4' && id !== 'b5') return
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  function text(el) { return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() }
  function get(store, k) { try { return JSON.parse(store.getItem(k)) } catch (e) { return null } }
  function set(store, k, v) { try { store.setItem(k, JSON.stringify(v)) } catch (e) {} }

  // ---------------- B4 ----------------
  if (id === 'b4') {
    var cells = $$('[aria-label^="진행률"] > span')
    var bar = $$('[aria-label^="진행률"]')[0]
    var pct = $$('span').filter(function (s) { return /^\d+%$/.test(text(s)) })[0]
    var h1 = document.querySelector('h1')
    var sub = h1 && h1.nextElementSibling
    var monthBtns = ['11월', '12월', '1월'].map(function (t) {
      return $$('button').filter(function (b) { return text(b) === t })[0]
    })
    var onLook = { b: monthBtns[1].className, s: monthBtns[1].firstElementChild.className }
    var offLook = { b: monthBtns[0].className, s: monthBtns[0].firstElementChild.className }
    var KEYS = ['2026-11', '2026-12', '2027-01']
    var done = false, pending = null
    function progress(f) {
      var n = Math.round(Math.max(0, Math.min(1, f)) * 10)
      cells.forEach(function (c, i) { c.className = 'h-full ' + (i < n ? 'bg-pink' : 'bg-surface') })
      if (bar) bar.setAttribute('aria-label', '진행률 ' + n * 10 + '%')
      if (pct) pct.textContent = n * 10 + '%'
    }
    function pick(i) {
      monthBtns.forEach(function (b, k) {
        var L = k === i ? onLook : offLook
        b.className = L.b; b.firstElementChild.className = L.s
      })
    }
    function go(i) { try { localStorage.setItem('ieogallae:month', KEYS[i]) } catch (e) {} location.href = '/b5' }
    monthBtns.forEach(function (b, i) {
      b.style.cursor = 'pointer'
      b.addEventListener('click', function () {
        pick(i)
        if (done) go(i)
        else { pending = i; if (sub) sub.textContent = '다 읽으면 바로 넘어갈게' }
      })
    })
    var saved = localStorage.getItem('ieogallae:month')
    if (KEYS.indexOf(saved) >= 0) pick(KEYS.indexOf(saved))
    else if (window.IG && KEYS.indexOf(IG.get('start').slice(0, 7)) >= 0) pick(KEYS.indexOf(IG.get('start').slice(0, 7))) // A2에서 고른 달
    function finish(ok, month) {
      done = true
      progress(1)
      if (h1) h1.textContent = ok ? '다 읽었어!' : '글자를 잘 못 읽었어'
      if (sub) sub.textContent = ok ? '몇 월 달력인지 골라줘' : '몇 월인지 고르면 직접 체크할 수 있어'
      if (month && pending == null) { var k = KEYS.indexOf((month === 1 ? '2027-' : '2026-') + String(month).padStart(2, '0')); if (k >= 0) pick(k) }
      if (pending != null) go(pending)
    }
    progress(0)
    CalRead.loadCaps().then(function (caps) {
      var old = get(sessionStorage, 'ieogallae:ocr')
      // 이미 읽은 캡처 (원본은 읽은 뒤 지워서 id만 남아 있다)
      if (caps && old && old.id === caps.id) return finish(!old.failed, CalRead.guessMonth(old.pages))
      if (!caps || !caps.files || !caps.files.length) {
        // 캡처 없이 분석하기를 눌렀으면 B5는 모든 날 가능(O)으로 시작한다 (사용자가 직접 고친다)
        try { sessionStorage.removeItem('ieogallae:capview') } catch (e) {}
        set(sessionStorage, 'ieogallae:ocr', { id: 'none:' + Date.now(), pages: [], none: true })
        var f = 0, t = setInterval(function () { f += 0.2; progress(f); if (f >= 1) { clearInterval(t); finish(true) } }, 150)
        return
      }
      var snap = CalRead.snapshot(caps.files)
      return CalRead.read(caps.files, progress).then(function (pages) {
        set(sessionStorage, 'ieogallae:ocr', { id: caps.id, pages: pages })
        return pages
      }, function () {
        set(sessionStorage, 'ieogallae:ocr', { id: caps.id, pages: [], failed: true })
        return null
      }).then(function (pages) {
        // 원본 비교용 사본만 이 탭에 두고, 브라우저에 보관했던 캡처 원본은 지운다
        return snap.then(function (imgs) {
          try { sessionStorage.removeItem('ieogallae:capview') } catch (e) {}
          set(sessionStorage, 'ieogallae:capview', { id: caps.id, imgs: imgs })
          var kept = get(sessionStorage, 'ieogallae:capview')
          if (kept && kept.id === caps.id) return
          // 저장 공간이 모자라면 작게 줄여서 한 번 더
          return CalRead.snapshot(caps.files, true).then(function (small) {
            set(sessionStorage, 'ieogallae:capview', { id: caps.id, imgs: small })
          })
        }).then(function () {
          return CalRead.clearCaps(caps.id)
        }).then(function () { finish(!!pages, pages && CalRead.guessMonth(pages)) })
      })
    })
    return
  }

  // ---------------- B5 ----------------
  var key = localStorage.getItem('ieogallae:month') || '2026-12'
  var Y = +key.slice(0, 4), M = +key.slice(5)
  var DAYS = new Date(Y, M, 0).getDate(), FIRST = new Date(Y, M - 1, 1).getDay()
  var WEEK = '일월화수목금토'
  var ST = { ok: '가능', part: '부분 가능', no: '불가', unk: '일정 아직 안 나옴' }
  var cellsNow = $$('button[aria-label^="12월 "]')
  var grid = cellsNow[0].parentElement
  var tpl = {}
  cellsNow.forEach(function (b) {
    var st = b.getAttribute('aria-label').replace(/^12월 \d+일 /, '')
    var k = Object.keys(ST).filter(function (s) { return ST[s] === st })[0]
    if (k && !tpl[k]) tpl[k] = { cls: b.className, numCls: b.querySelector('span').className, icon: b.querySelector('svg').outerHTML }
  })
  // 캘린더 앱이 원래 보여주는 공휴일·기념일·절기 이름은 내 일정이 아니니 빼고 읽는다
  var HOLI = ['크리스마스이브', '크리스마스', '성탄절', '기독탄신일', '신정', '새해첫날', '새해', '설날연휴', '설연휴', '설날', '섣달그믐',
    '삼일절', '3·1절', '3.1절', '어린이날', '어버이날', '스승의날', '부처님오신날', '석가탄신일', '현충일', '제헌절', '광복절',
    '추석연휴', '추석', '한가위', '개천절', '한글날', '국군의날', '대체공휴일', '대체휴일', '임시공휴일', '선거일', '공휴일', '연휴',
    '정월대보름', '단오', '칠석', '식목일', '발렌타인데이', '화이트데이', '빼빼로데이', '할로윈', '핼러윈',
    '입춘', '경칩', '춘분', '곡우', '입추', '처서', '추분', '한로', '입동', '동지',
    'christmaseve', 'christmas', 'newyear\'sday', 'newyear', 'holiday']
  // 일반 낱말과 겹치는 절기(소설, 대한, 하지 …)는 칸에 그 낱말만 있을 때만 뺀다
  var TERMS = ['우수', '청명', '입하', '소만', '망종', '하지', '소서', '대서', '백로', '상강', '소설', '대설', '소한', '대한']
  // 긴 것부터 지운다: 한 글자 더 → 한 글자 다름 → 한 글자 빠짐
  var HOLI_FUZZY = [], fzIns = [], fzSub = [], fzDel = []
  HOLI.forEach(function (h) {
    if (h.length < 5 || !/^[가-힣]+$/.test(h)) return
    var cs = h.split('').map(esc), ANY = '[^\\s]'
    for (var i = 0; i < cs.length; i++) {
      if (i > 0) fzIns.push(holiRe(cs.slice(0, i).concat([ANY], cs.slice(i))))
      fzSub.push(holiRe(cs.slice(0, i).concat([ANY], cs.slice(i + 1))))
      fzDel.push(holiRe(cs.slice(0, i).concat(cs.slice(i + 1))))
    }
  })
  HOLI_FUZZY = fzIns.concat(fzSub, fzDel)
  // 읽힌 글자에 정확한 시간(18:00, 오후 6시 30분 등)이 있으면 부분 가능, 없으면 불가
  //   되는 시간은 적힌 시간(여러 개면 가장 이른 것)부터 5시간 (30분 단위, 24시까지)
  function esc(c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
  // OCR이 글자 사이를 띄워 읽어도 걸리게 (글자 사이 공백 허용)
  function holiRe(chars) { return new RegExp(chars.join('\\s*'), 'ig') }
  // 5글자 이상 이름은 OCR이 한 글자 빼먹거나(크리스마), 잘못 읽거나(크리스바스), 더 읽어도(크리스마습스) 잡는다
  // 날짜가 정해진 공휴일: 폰 달력은 칸이 좁아 이름이 잘려(크리스마… → "라스") 읽히기도 한다
  var FIXED = { '1-1': '신정새해첫날', '3-1': '삼일절', '5-5': '어린이날', '6-6': '현충일', '8-15': '광복절',
    '10-3': '개천절', '10-9': '한글날', '12-24': '크리스마스이브', '12-25': '크리스마스성탄절기독탄신일', '12-31': '섣달그믐날' }
  var holiGuess = false // 마지막 dropHolidays에서 공휴일 이름과 비슷한 글자(정확히 같지 않은)를 뺐는지 (공휴일 날짜가 아닌 칸)
  var holiOnly = false // 마지막 dropHolidays에서 그 날짜 공휴일 이름 조각만 있어서 비웠는지 (확인 필요 아님)
  // low: 그 칸 글자를 OCR이 거의 못 읽었는지 (CalRead.unsure의 low)
  function dropHolidays(t, day, low) {
    var s = String(t || '')
    holiGuess = false; holiOnly = false
    // 공휴일 날짜 칸: 폰 달력은 칸이 좁아 이름이 잘린다 (크리스마… → "크러스", "그리스", "라스").
    // 낱말마다 봐서, 3글자 이하이고 절반 이상이 그 공휴일 이름 글자면 공휴일 조각으로 뺀다.
    // 남는 게 숫자 한두 자리·기호뿐이면 공휴일만 있는 칸 → 비운다 (가능).
    // 글자를 거의 못 읽은 칸(low)이면 영문 부스러기(Qasr 등)도 뺀다. 이때는 확인 필요 배지가 그대로 남는다.
    var fx = FIXED[M + '-' + day]
    if (fx) {
      var hit = false, rest = s.split(/[\s·]+/).filter(function (tk) {
        var al = tk.replace(/[^0-9A-Za-z가-힣]/g, ''), bits = tk.replace(/[^가-힣]/g, '')
        if (!al) return false
        if (bits.length >= 1 && bits.length <= 3 && al.length <= 4 &&
          bits.split('').filter(function (c) { return fx.indexOf(c) >= 0 }).length * 2 >= bits.length) { hit = true; return false }
        if (/^\d{1,2}$/.test(al)) return false
        if (low && /^[A-Za-z]+$/.test(al)) return false
        return true
      })
      if ((hit || low) && !rest.length) { holiOnly = hit; return '' }
    }
    HOLI.forEach(function (h) { s = s.replace(holiRe(h.split('').map(esc)), ' ') })
    HOLI_FUZZY.forEach(function (re) { var s2 = s.replace(re, ' '); if (s2 !== s) holiGuess = true; s = s2 })
    var cut = s !== String(t || '')
    s = s.replace(/\s+/g, ' ').replace(/^[\s·,./()\-]+|[\s·,./()\-]+$/g, '')
    if (TERMS.indexOf(s.replace(/\s+/g, '')) >= 0) return ''
    // 공휴일만 있던 칸이면 남는 건 기호뿐이다
    if (s.replace(/[^0-9A-Za-z가-힣]/g, '').length < 2) return ''
    // 공휴일 이름을 지우고 남은 게 부스러기(aA, 스 …)뿐이면 일정 아님
    if (cut && !/[가-힣]{2}|[A-Za-z]{3}|\d{1,2}\s*(:\d{2}|시)/.test(s.replace(/\s+/g, ''))) return ''
    return s
  }
  function fromText(t) {
    var hs = [], re = /(오전|오후|AM|PM|am|pm)?\s*(\d{1,2})(?::(\d{2})|시(?:\s*(\d{1,2})분|\s*(반))?)/g, m
    while ((m = re.exec(t))) {
      var h = +m[2], min = m[3] ? +m[3] : m[4] ? +m[4] : m[5] ? 30 : 0
      if (/오후|PM|pm/.test(m[1] || '') && h < 12) h += 12
      if (h <= 24 && min < 60) hs.push(h + min / 60)
    }
    if (!hs.length) return { st: 'no', text: t }
    var a = Math.floor(Math.min.apply(null, hs) * 2) / 2 // 30분 단위
    a = Math.min(a, 23.5)
    return { st: 'part', text: t, from: a, to: Math.min(24, a + 5) }
  }
  var ocr = get(sessionStorage, 'ieogallae:ocr')
  var ocrId = ocr ? ocr.id : null
  var state = get(localStorage, 'ieogallae:b5')
  var h1 = document.querySelector('h1')
  // 새 캡처를 읽었을 때만 처음부터 다시 만든다 (새 탭처럼 읽은 글자가 없으면 고친 내용을 그대로 둔다)
  if (!state || !state.days || state.key !== key || (ocr && state.ocrId !== ocrId)) {
    state = { key: key, ocrId: ocrId, days: {} }
    var read = ocr && ocr.none ? {} : ocr && !ocr.failed ? CalRead.analyze(ocr.pages, Y, M) : null
    // 확실하지 않은 날짜: 칸에 "?" 배지 (chk). 날짜를 눌러 저장하면 없어진다
    var unsure = read && !ocr.none ? CalRead.unsure(ocr.pages, Y, M) : {}
    for (var d = 1; d <= DAYS; d++) {
      if (read) {
        var rt = dropHolidays(read[d], d, unsure[d] === 'low')
        state.days[d] = rt ? fromText(rt) : { st: 'ok', text: '' }
        // 공휴일 이름 조각만 있던 칸은 확인 필요 아님 (그 칸이 잘린 경우만 남긴다)
        var why = holiOnly && unsure[d] !== 'clip' ? null : unsure[d] || (holiGuess ? 'holi' : null)
        if (why) state.days[d].chk = why
      }
      else if (!ocr && key === '2026-12') {
        // 캡처 없이 왔으면 Stitch 예시 그대로
        var b = cellsNow[d - 1], st = b.getAttribute('aria-label').replace(/^12월 \d+일 /, '')
        var k = Object.keys(ST).filter(function (s) { return ST[s] === st })[0] || 'ok'
        state.days[d] = { st: k, text: k === 'no' ? '일정 있음' : '', from: 19, to: 24 }
      } else state.days[d] = { st: 'ok', text: '' }
    }
    if (ocr && !read && h1) h1.textContent = '달력을 잘 못 읽었어. 날짜를 눌러서 직접 체크해줘'
    // 분석 직후 상태를 따로 둔다 (UT에서 참가자가 몇 날짜를 고쳤는지 비교용)
    state.orig = JSON.parse(JSON.stringify(state.days))
    save()
  }
  if (ocr && ocr.none && h1) h1.textContent = '안 되는 날만 눌러서 바꿔줘'
  function save() { set(localStorage, 'ieogallae:b5', state) }
  // 14.5 → '14시 30분'
  function hm(h) { return Math.floor(h) + '시' + (h % 1 ? ' 30분' : '') }

  // 달 제목
  var title = $$('span').filter(function (s) { return /^\d{4}년 \d{1,2}월$/.test(text(s)) })[0]
  if (title) title.textContent = Y + '년 ' + M + '월'
  // "시간 입력 필요 → 하나씩 보기"는 뺀다 (날짜를 바로 누르면 된다)
  $$('button').filter(function (b) { return /^시간 입력 필요/.test(text(b)) }).forEach(function (b) { b.remove() })
  var unkP = $$('p').filter(function (p) { return /^아직 일정 모르는 날/.test(text(p)) })[0]

  // ---------- 캡처 원본: 같은 날짜 칸 배경으로 ----------
  // B4가 이 탭에 남긴 사본만 쓴다. 칸 위치가 확실한 캡처만 칸에 맞추고, 나머지는 "원본 전체 보기"로.
  var view = get(sessionStorage, 'ieogallae:capview')
  var imgs = ocr && view && view.id === ocr.id && view.imgs ? view.imgs : []
  var urls = imgs.map(function (src) {
    if (!src) return null
    try {
      var bin = atob(src.split(',')[1]), u8 = new Uint8Array(bin.length)
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
      return URL.createObjectURL(new Blob([u8], { type: (/^data:([^;,]+)/.exec(src) || [])[1] || 'image/png' }))
    } catch (e) { return null }
  })
  var al = ocr && !ocr.failed && urls.length ? CalRead.align(ocr.pages, Y, M) : []
  var capOf = {}, loose = []
  urls.forEach(function (u, i) {
    if (!u) return
    var a = al[i]
    if (!a || !a.sure) { loose.push(u); return }
    Object.keys(a.cells).forEach(function (d) { if (!capOf[d]) capOf[d] = { u: u, r: a.cells[d], ar: a.ar } })
  })
  var capMode = Object.keys(capOf).length > 0
  var CELL_H = capMode ? 62 : 52 // 날짜 숫자와 일정이 붙지 않게 세로를 늘린다
  var css = document.createElement('style')
  css.textContent =
    '.ig-cell{position:relative;overflow:hidden;-webkit-tap-highlight-color:transparent}' +
    '.ig-cell>*{pointer-events:none}' +
    '.ig-num,.ig-mark{position:relative;z-index:1}' +
    // 기본 화면: 캡처는 은은하게, 캡처 쪽 날짜 숫자 자리는 가려서 사이트 숫자가 번져 보이지 않게
    '.ig-cap{position:absolute;inset:0;z-index:0;opacity:.55;mix-blend-mode:multiply;' +
    '-webkit-mask-image:linear-gradient(to bottom,transparent 0,transparent 15px,#000 20px);mask-image:linear-gradient(to bottom,transparent 0,transparent 15px,#000 20px)}' +
    '.ig-cap-box{position:absolute;left:0;right:0;top:0;overflow:hidden}' +
    '.ig-cap-img{position:absolute;left:0;top:0;background-size:100% 100%;background-repeat:no-repeat}' +
    '.ig-capmode .ig-cell{justify-content:flex-start;padding-top:3px}' +
    '.ig-capmode .ig-num{font-weight:700;text-shadow:0 0 2px #fff,0 0 2px #fff,0 0 3px #fff}' +
    '.ig-capmode .ig-mark{position:absolute;right:2px;bottom:2px;display:flex;padding:2px;border-radius:9999px;background:rgba(255,255,255,.92)}' +
    // 누르고 있는 동안: 상태 배경·기호를 빼고 캡처를 선명하게 (칸 크기·위치는 그대로)
    '.ig-cmp .ig-cell{background:#fff!important;border-color:rgba(59,42,107,.22)!important;border-style:solid!important}' +
    '.ig-cmp .ig-mark{visibility:hidden}' +
    '.ig-cmp .ig-cell.has-cap .ig-num{visibility:hidden}' +
    '.ig-cmp .ig-cap{opacity:1;mix-blend-mode:normal;-webkit-mask-image:none;mask-image:none}' +
    '.ig-cmp-btn{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
    '.ig-cmp-btn[aria-pressed="true"]{background:#7B5CD6;color:#fff}' +
    // 확인 필요한 날짜: 칸 오른쪽 위 노란 "?" 배지 (원본 비교 중에는 숨김)
    '.ig-chk{position:absolute;top:1px;right:1px;z-index:2;width:14px;height:14px;border-radius:9999px;background:#FFE27A;border:1.5px solid #3B2A6B;' +
    'color:#3B2A6B;font:700 10px/11px "Noto Sans KR",sans-serif;text-align:center}' +
    '.ig-cmp .ig-chk{visibility:hidden}'
  document.head.appendChild(css)
  if (capMode) grid.classList.add('ig-capmode')

  var heads = $$(':scope > span', grid).filter(function (s) { return text(s) })
  var btns = {}
  function cell(d) {
    var s = state.days[d], t = tpl[s.st] || tpl.ok, c = capOf[d]
    var b = btns[d] || document.createElement('button')
    b.type = 'button'
    b.className = t.cls.replace(/\bh-11\b/, '') + ' ig-cell' + (c ? ' has-cap' : '')
    b.style.height = CELL_H + 'px'
    var html = ''
    if (c) {
      // 캡처의 이 날짜 칸만: 칸 너비에 맞춰 같은 비율로 키우고 위쪽(날짜 숫자 쪽)을 맞춘다
      var r = c.r
      html += '<span class="ig-cap" aria-hidden="true"><span class="ig-cap-box" style="aspect-ratio:' + (r[2] * c.ar).toFixed(5) + '/' + r[3].toFixed(5) + '">' +
        '<span class="ig-cap-img" style="background-image:url(' + c.u + ');width:' + (100 / r[2]).toFixed(3) + '%;aspect-ratio:' + c.ar.toFixed(5) +
        // transform 대신 left/top으로 옮긴다 (한 번 더 보간되어 글자가 흐려지지 않게)
        ';left:' + (-r[0] / r[2] * 100).toFixed(3) + '%;top:' + (-r[1] / r[3] * 100).toFixed(3) + '%"></span></span></span>'
    }
    html += '<span class="ig-num ' + t.numCls + '">' + d + '</span><span class="ig-mark" aria-hidden="true">' + t.icon + '</span>'
    if (s.chk) html += '<span class="ig-chk" aria-hidden="true">?</span>'
    b.innerHTML = html
    b.setAttribute('aria-label', M + '월 ' + d + '일 ' + ST[s.st] + (s.st === 'part' ? ' ' + hm(s.from) + '~' + hm(s.to) : '') + (s.chk ? ', 확인 필요' : ''))
    b.style.cursor = 'pointer'
    if (!btns[d]) { btns[d] = b; b.addEventListener('click', function () { openSheet(d) }) }
    return b
  }
  var h1Base = h1 && h1.textContent
  if (h1) h1.style.wordBreak = 'keep-all' // "않아"가 두 줄로 갈라지지 않게
  function chkLeft() {
    var n = 0
    for (var d = 1; d <= DAYS; d++) if (state.days[d].chk) n++
    return n
  }
  function counts() {
    var n = 0, c = chkLeft()
    if (h1) h1.textContent = c ? c + '개 날짜는 확실하지 않아. 눌러서 확인해줘' : h1Base
    for (var d = 1; d <= DAYS; d++) if (state.days[d].st === 'unk') n++
    if (unkP) unkP.textContent = n ? '아직 일정 모르는 날 ' + n + '일. 나오면 알려줄게' : '일정 모르는 날이 생기면 알려줄게'
  }
  grid.innerHTML = ''
  heads.forEach(function (h) { grid.appendChild(h) })
  for (var e = 0; e < FIRST; e++) grid.appendChild(document.createElement('span'))
  for (var d2 = 1; d2 <= DAYS; d2++) grid.appendChild(cell(d2))
  counts()

  // ---------- 원본 비교 (누르고 있는 동안만) ----------
  if (capMode && title) {
    var head = title.parentElement
    head.className = 'grid items-center gap-gutter-sm py-gutter-xs'
    head.style.gridTemplateColumns = '1fr auto 1fr'
    head.insertBefore(document.createElement('span'), title)
    var side = document.createElement('div')
    side.className = 'flex flex-col items-end gap-0.5 min-w-0'
    side.innerHTML = '<button type="button" class="ig-cmp-btn min-h-[32px] px-gutter-sm rounded-full bg-surface-subtle border-[1.5px] border-border font-caption text-caption-sm text-on-surface whitespace-nowrap" aria-pressed="false" aria-describedby="ig-cmp-hint">원본 비교</button>' +
      '<span id="ig-cmp-hint" class="font-caption text-[11px] leading-tight text-muted whitespace-nowrap">길게 눌러 원본 보기</span>'
    head.appendChild(side)
    var cmpBtn = side.firstElementChild
    var cmp = function (on) {
      grid.classList.toggle('ig-cmp', on)
      cmpBtn.setAttribute('aria-pressed', on ? 'true' : 'false')
    }
    var off = function () { cmp(false) }
    // 누르는 즉시 원본, 떼거나(밖에서 떼도) 터치가 취소되면 바로 판독 결과로
    cmpBtn.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return
      e.preventDefault()
      try { cmpBtn.setPointerCapture(e.pointerId) } catch (x) {}
      cmp(true)
    })
    ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { cmpBtn.addEventListener(ev, off) })
    cmpBtn.addEventListener('contextmenu', function (e) { e.preventDefault() })
    // 키보드: 스페이스·엔터를 누르고 있는 동안
    cmpBtn.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return
      e.preventDefault()
      if (!e.repeat) cmp(true)
    })
    cmpBtn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); off() } })
    cmpBtn.addEventListener('blur', off)
    window.addEventListener('blur', off)
    document.addEventListener('visibilitychange', off)
  }

  // ---------- 칸에 맞추지 못한 캡처: 원본 전체 보기 ----------
  if (loose.length) {
    var looseRow = document.createElement('div')
    looseRow.className = 'flex items-center justify-between gap-gutter-sm pt-gutter-xs'
    looseRow.innerHTML = '<span class="font-caption text-caption-sm text-muted min-w-0">' +
      (capMode ? '캡처 ' + loose.length + '장은 날짜 칸에 맞추지 못했어' : '캡처를 날짜 칸에 맞추지 못했어') + '</span>' +
      '<button type="button" class="min-h-[32px] px-gutter-sm rounded-full bg-surface-subtle border-[1.5px] border-border font-caption text-caption-sm text-on-surface whitespace-nowrap shrink-0">원본 전체 보기</button>'
    grid.insertAdjacentElement('afterend', looseRow)
    var fullBtn = looseRow.lastElementChild
    var fullOv = null
    var closeFull = function () {
      fullOv.style.display = 'none'
      document.body.style.overflow = ''
      fullBtn.focus()
    }
    fullBtn.addEventListener('click', function () {
      if (!fullOv) {
        fullOv = document.createElement('div')
        fullOv.className = 'fixed inset-0 z-50 overflow-y-auto'
        fullOv.style.background = 'rgba(28,20,52,.92)'
        fullOv.setAttribute('role', 'dialog'); fullOv.setAttribute('aria-modal', 'true'); fullOv.setAttribute('aria-label', '캡처 원본')
        fullOv.innerHTML = '<div class="w-full max-w-[390px] mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-md">' +
          '<div class="flex items-center justify-between"><span class="font-body text-body-bold text-on-primary">캡처 원본</span>' +
          '<button type="button" class="min-h-[36px] px-gutter-md rounded-full bg-surface-subtle border-[1.5px] border-border font-caption text-caption-sm text-on-surface">닫기</button></div>' +
          loose.map(function (u) { return '<img src="' + u + '" alt="내 캘린더 캡처 원본" class="block w-full h-auto bg-surface-subtle">' }).join('') +
          '</div>'
        fullOv.querySelector('button').addEventListener('click', closeFull)
        fullOv.addEventListener('click', function (e) { if (e.target === fullOv || e.target === fullOv.firstElementChild) closeFull() })
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fullOv.style.display !== 'none') closeFull() })
        document.body.appendChild(fullOv)
      }
      fullOv.style.display = ''
      document.body.style.overflow = 'hidden'
      fullOv.querySelector('button').focus()
    })
  }

  // ---------- 이대로 등록하기: 확인 안 한 "?" 날짜가 있으면 한 번만 물어본다 (막지는 않는다) ----------
  var asked = false, ask = null
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('button, a')
    if (!el || text(el) !== '이대로 등록하기' || asked) return
    var n = chkLeft()
    if (!n) return
    e.preventDefault(); e.stopImmediatePropagation()
    if (!ask) {
      ask = document.createElement('div')
      ask.setAttribute('role', 'dialog'); ask.setAttribute('aria-modal', 'true')
      ask.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(43,30,82,.55)'
      ask.innerHTML = '<div style="width:100%;max-width:320px;background:#fff;border:2px solid #3B2A6B;box-shadow:4px 4px 0 #3B2A6B;padding:20px 16px 16px;color:#3B2A6B;font-family:\'Noto Sans KR\',sans-serif">' +
        '<p class="ig-ask-t" style="margin:0 0 16px;font-size:16px;line-height:24px;font-weight:700;word-break:keep-all"></p>' +
        '<div style="display:flex;gap:8px">' +
        '<button type="button" data-a="back" style="flex:1;min-height:48px;border:2px solid #3B2A6B;background:#fff;color:#3B2A6B;font:700 15px \'Noto Sans KR\',sans-serif">확인할게</button>' +
        '<button type="button" data-a="go" style="flex:1;min-height:48px;border:2px solid #3B2A6B;background:#7B5CD6;color:#fff;font:700 15px \'Noto Sans KR\',sans-serif">그래도 등록</button>' +
        '</div></div>'
      ask.addEventListener('click', function (ev) {
        var a = ev.target.getAttribute && ev.target.getAttribute('data-a')
        if (!a && ev.target !== ask) return
        ask.style.display = 'none'
        if (a === 'go') { asked = true; ask.from.click() }
      })
      document.body.appendChild(ask)
    }
    ask.from = el
    ask.querySelector('.ig-ask-t').textContent = '확인 안 한 날짜가 ' + n + '개 있어. 그래도 등록할까?'
    ask.style.display = 'flex'
    ask.querySelector('[data-a="back"]').focus()
  }, true)

  // ---------- 날짜 시트 (B5-S 화면을 그대로 가져와 띄운다) ----------
  var sheet = null
  function buildSheet(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html')
    var ov = document.importNode(doc.querySelector('div.absolute.inset-0'), true)
    ov.classList.remove('absolute'); ov.classList.add('fixed', 'z-50', 'max-w-[390px]', 'mx-auto')
    ov.firstElementChild.style.visibility = 'hidden' // B5-S 라벨
    ov.setAttribute('aria-hidden', 'false')
    var sec = ov.querySelector('section')
    sec.classList.add('max-h-[88vh]', 'overflow-y-auto') // 작은 폰에서도 저장 버튼까지 보이게
    var S = { ov: ov, h2: sec.querySelector('h2') }
    // 읽힌 일정: 직접 고칠 수 있게
    var p = sec.querySelector('p')
    S.txt = document.createElement('input')
    S.txt.type = 'text'; S.txt.maxLength = 40; S.txt.placeholder = '없음'
    S.txt.setAttribute('aria-label', '읽힌 일정')
    S.txt.className = 'w-full p-0 bg-transparent border-0 border-b-[1.5px] border-dashed border-border font-body text-body-bold text-on-surface-subtle placeholder:text-on-surface-subtle focus:ring-0 focus:border-primary'
    p.replaceWith(S.txt)
    var hint = document.createElement('span')
    hint.className = 'font-caption text-caption-sm text-muted'
    hint.textContent = '틀리게 읽었으면 눌러서 고쳐줘'
    S.txt.insertAdjacentElement('afterend', hint)
    // 고르기 4개: 돼요 / 시간 맞으면 돼요 / 안 돼요 / 일정 아직 안 나옴
    var group = sec.querySelector('[role="radiogroup"]')
    var labels = $$('label', group)
    var look = {
      on: { l: labels[1].className, s: labels[1].querySelector('span').className, i: labels[1].querySelector('input').className },
      off: { l: labels[0].className, s: labels[0].querySelector('span').className, i: labels[0].querySelector('input').className },
    }
    var extra = labels[2].cloneNode(true)
    extra.querySelector('span').textContent = '일정 아직 안 나옴'
    group.appendChild(extra)
    labels.push(extra)
    S.radios = {}
    ;['ok', 'part', 'no', 'unk'].forEach(function (k, i) {
      var inp = labels[i].querySelector('input')
      inp.value = k; inp.checked = false
      S.radios[k] = { l: labels[i], s: labels[i].querySelector('span'), i: inp }
      inp.addEventListener('change', function () { setSt(k) })
    })
    function setSt(k) {
      S.st = k
      Object.keys(S.radios).forEach(function (r) {
        var L = r === k ? look.on : look.off, R = S.radios[r]
        R.l.className = L.l; R.s.className = L.s; R.i.className = L.i; R.i.checked = r === k
      })
      S.timeBox.style.display = k === 'part' ? '' : 'none'
    }
    S.setSt = setSt
    // 되는 시간: ~시부터 ~시까지
    var sel = sec.querySelector('select')
    S.timeBox = sel.closest('label')
    var row = document.createElement('div')
    row.className = 'flex items-center gap-gutter-sm'
    function hours(a, b) {
      var s = sel.cloneNode(false)
      s.className = sel.className.replace('w-full', 'flex-1 min-w-0')
      for (var h = a; h <= b; h += 0.5) { var o = document.createElement('option'); o.value = h; o.textContent = hm(h); s.appendChild(o) }
      return s
    }
    S.from = hours(0, 23.5); S.to = hours(0.5, 24)
    S.from.setAttribute('aria-label', '되는 시간 시작'); S.to.setAttribute('aria-label', '되는 시간 끝')
    function word(t) { var w = document.createElement('span'); w.className = 'font-body text-body-md text-on-surface shrink-0'; w.textContent = t; return w }
    row.appendChild(S.from); row.appendChild(word('부터')); row.appendChild(S.to); row.appendChild(word('까지'))
    sel.replaceWith(row)
    S.from.addEventListener('change', function () { if (+S.to.value <= +S.from.value) S.to.value = Math.min(24, +S.from.value + 1) })
    S.to.addEventListener('change', function () { if (+S.to.value <= +S.from.value) S.from.value = Math.max(0, +S.to.value - 1) })
    // 저장
    var saveBtn = $$('button', sec).filter(function (b) { return text(b) === '저장' })[0]
    saveBtn.addEventListener('click', function () {
      var d = S.day
      state.days[d] = { st: S.st, text: S.txt.value.trim(), from: +S.from.value, to: +S.to.value }
      save(); cell(d); counts(); close()
    })
    ov.addEventListener('click', function (e) { if (!sec.contains(e.target)) close() })
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() })
    function close() { ov.style.display = 'none'; document.body.style.overflow = '' }
    ov.style.display = 'none'
    document.body.appendChild(ov)
    return S
  }
  function openSheet(d) {
    var ready = sheet ? Promise.resolve(sheet) : fetch('/b5-s').then(function (r) { return r.text() }).then(function (h) { return (sheet = buildSheet(h)) })
    ready.then(function (S) {
      var s = state.days[d]
      S.day = d
      S.h2.textContent = M + '월 ' + d + '일 (' + WEEK[new Date(Y, M - 1, d).getDay()] + ')'
      S.txt.value = s.text || ''
      S.from.value = s.from != null ? s.from : 19
      S.to.value = s.to != null ? s.to : 24
      S.setSt(s.st)
      S.ov.style.display = ''
      document.body.style.overflow = 'hidden'
    })
  }
})()
