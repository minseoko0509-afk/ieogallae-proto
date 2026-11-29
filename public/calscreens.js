// B4 캡처 읽기 화면, B5 달력 확인 화면 (calread.js를 쓴다)
// 저장하는 것
//   sessionStorage ieogallae:ocr   B4에서 읽은 글자와 위치 { id, pages, failed }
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
      if (!caps || !caps.files || !caps.files.length) {
        // 캡처 없이 왔으면 예시 달력으로
        try { sessionStorage.removeItem('ieogallae:ocr') } catch (e) {}
        var f = 0, t = setInterval(function () { f += 0.2; progress(f); if (f >= 1) { clearInterval(t); finish(true) } }, 150)
        return
      }
      var old = get(sessionStorage, 'ieogallae:ocr')
      if (old && old.id === caps.id) return finish(!old.failed, CalRead.guessMonth(old.pages))
      return CalRead.read(caps.files, progress).then(function (pages) {
        set(sessionStorage, 'ieogallae:ocr', { id: caps.id, pages: pages })
        finish(true, CalRead.guessMonth(pages))
      }, function () {
        set(sessionStorage, 'ieogallae:ocr', { id: caps.id, pages: [], failed: true })
        finish(false)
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
    if (k && !tpl[k]) tpl[k] = { cls: b.className, html: b.innerHTML, num: text(b) }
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
  var ocr = get(sessionStorage, 'ieogallae:ocr')
  var ocrId = ocr ? ocr.id : null
  var state = get(localStorage, 'ieogallae:b5')
  var h1 = document.querySelector('h1')
  if (!state || state.key !== key || state.ocrId !== ocrId) {
    state = { key: key, ocrId: ocrId, days: {} }
    var read = ocr && !ocr.failed ? CalRead.analyze(ocr.pages, Y, M) : null
    for (var d = 1; d <= DAYS; d++) {
      if (read) { var rt = dropHolidays(read[d]); state.days[d] = rt ? fromText(rt) : { st: 'ok', text: '' } }
      else if (!ocr && key === '2026-12') {
        // 캡처 없이 왔으면 Stitch 예시 그대로
        var b = cellsNow[d - 1], st = b.getAttribute('aria-label').replace(/^12월 \d+일 /, '')
        var k = Object.keys(ST).filter(function (s) { return ST[s] === st })[0] || 'ok'
        state.days[d] = { st: k, text: k === 'no' ? '일정 있음' : '', from: 19, to: 24 }
      } else state.days[d] = { st: 'ok', text: '' }
    }
    if (ocr && !read && h1) h1.textContent = '달력을 잘 못 읽었어. 날짜를 눌러서 직접 체크해줘'
    save()
  }
  // 읽힌 글자에 정확한 시간(18:00, 오후 6시 30분 등)이 있으면 부분 가능, 없으면 불가
  //   되는 시간은 적힌 시간(여러 개면 가장 이른 것)부터 5시간 (30분 단위, 24시까지)
  function esc(c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
  // OCR이 글자 사이를 띄워 읽어도 걸리게 (글자 사이 공백 허용)
  function holiRe(chars) { return new RegExp(chars.join('\\s*'), 'ig') }
  // 5글자 이상 이름은 OCR이 한 글자 빼먹거나(크리스마), 잘못 읽거나(크리스바스), 더 읽어도(크리스마습스) 잡는다
  function dropHolidays(t) {
    var s = String(t || '')
    HOLI.forEach(function (h) { s = s.replace(holiRe(h.split('').map(esc)), ' ') })
    HOLI_FUZZY.forEach(function (re) { s = s.replace(re, ' ') })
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
  function save() { set(localStorage, 'ieogallae:b5', state) }
  // 14.5 → '14시 30분'
  function hm(h) { return Math.floor(h) + '시' + (h % 1 ? ' 30분' : '') }

  // 달 제목
  var title = $$('span').filter(function (s) { return /^\d{4}년 \d{1,2}월$/.test(text(s)) })[0]
  if (title) title.textContent = Y + '년 ' + M + '월'
  // "시간 입력 필요 → 하나씩 보기"는 뺀다 (날짜를 바로 누르면 된다)
  $$('button').filter(function (b) { return /^시간 입력 필요/.test(text(b)) }).forEach(function (b) { b.remove() })
  var unkP = $$('p').filter(function (p) { return /^아직 일정 모르는 날/.test(text(p)) })[0]

  var heads = $$(':scope > span', grid).filter(function (s) { return text(s) })
  var btns = {}
  function cell(d) {
    var s = state.days[d], t = tpl[s.st] || tpl.ok
    var b = btns[d] || document.createElement('button')
    b.type = 'button'
    b.className = t.cls
    b.innerHTML = t.html.replace('>' + t.num + '<', '>' + d + '<')
    b.setAttribute('aria-label', M + '월 ' + d + '일 ' + ST[s.st] + (s.st === 'part' ? ' ' + hm(s.from) + '~' + hm(s.to) : ''))
    b.style.cursor = 'pointer'
    if (!btns[d]) { btns[d] = b; b.addEventListener('click', function () { openSheet(d) }) }
    return b
  }
  function counts() {
    var n = 0
    for (var d = 1; d <= DAYS; d++) if (state.days[d].st === 'unk') n++
    if (unkP) unkP.textContent = n ? '아직 일정 모르는 날 ' + n + '일. 나오면 알려줄게' : '일정 모르는 날이 생기면 알려줄게'
  }
  grid.innerHTML = ''
  heads.forEach(function (h) { grid.appendChild(h) })
  for (var e = 0; e < FIRST; e++) grid.appendChild(document.createElement('span'))
  for (var d2 = 1; d2 <= DAYS; d2++) grid.appendChild(cell(d2))
  counts()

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
