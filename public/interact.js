// 화면 안에서만 바뀌는 동작 (선택, 토글, 숫자, 복사 등).
// 새 디자인은 만들지 않고, 같은 화면에 이미 있는 Stitch 스타일만 옮겨 쓴다.
(function () {
  var id = document.body.getAttribute('data-screen')
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }
  function text(el) { return (el.innerText || '').replace(/\s+/g, ' ').trim() }
  function byText(t, sel) { return $$(sel || 'button').filter(function (el) { return text(el) === t })[0] }
  function on(el, fn) { if (el) { el.style.cursor = 'pointer'; el.addEventListener('click', fn) } }

  // 두 요소의 클래스를 (자식까지) 맞바꾼다: 선택된 모양 <-> 안 선택된 모양
  function swapLook(a, b) {
    if (!a || !b || a === b) return
    var c = a.className; a.className = b.className; b.className = c
    ;['aria-selected', 'aria-checked', 'aria-pressed'].forEach(function (k) {
      var x = a.getAttribute(k), y = b.getAttribute(k)
      if (x !== null && y !== null) { a.setAttribute(k, y); b.setAttribute(k, x) }
    })
    var ka = a.children, kb = b.children
    for (var i = 0; i < Math.min(ka.length, kb.length); i++) {
      if (ka[i].tagName === kb[i].tagName && ka[i].tagName !== 'svg') {
        var t = ka[i].getAttribute('data-design-text-token'), u = kb[i].getAttribute('data-design-text-token')
        swapLook(ka[i], kb[i])
        if (t !== null && u !== null) { ka[i].setAttribute('data-design-text-token', u); kb[i].setAttribute('data-design-text-token', t) }
      }
    }
  }
  // 하나만 고르는 버튼 묶음. isOn(el)로 지금 골라진 걸 찾는다.
  function single(buttons, isOn, after) {
    buttons.forEach(function (b) {
      on(b, function () {
        var cur = buttons.filter(isOn)[0]
        if (cur !== b) swapLook(cur, b)
        if (after) after(b)
      })
    })
  }
  var primary = function (el) { return el.classList.contains('bg-primary') }

  // 웹 푸시를 허용했는지 화면별로 기억한다 (이 탭 안에서만)
  function flag(screen, v) {
    var k = 'ieogallae:push:' + screen
    try {
      if (v === undefined) return sessionStorage.getItem(k) === '1'
      if (v) sessionStorage.setItem(k, '1'); else sessionStorage.removeItem(k)
    } catch (e) { return false }
  }

  // 잠깐 글자를 바꿔 보여준다 (복사됐어 등)
  function flash(btn, msg) {
    var span = btn.querySelector('span:not(.material-symbols-outlined)') || btn
    if (span.__old === undefined) span.__old = span.textContent
    span.textContent = msg
    clearTimeout(span.__t)
    span.__t = setTimeout(function () { span.textContent = span.__old }, 1500)
  }
  // 클립보드 복사. 카톡 인앱 브라우저처럼 clipboard API가 막힌 곳은 예전 방식으로 한 번 더 시도한다.
  function legacyCopy(str) {
    var ta = document.createElement('textarea')
    ta.value = str
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px'
    document.body.appendChild(ta)
    ta.focus(); ta.select(); ta.setSelectionRange(0, str.length)
    var ok = false
    try { ok = document.execCommand('copy') } catch (e) {}
    ta.remove()
    return ok
  }
  function copy(str, btn) {
    var done = function () { flash(btn, '복사됐어!') }
    var fallback = function () {
      if (legacyCopy(str)) done()
      else { flash(btn, '복사 안 됐어'); window.prompt('이 링크를 길게 눌러 복사해줘', str) }
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(str).then(done, fallback)
    else fallback()
  }
  var SHARE_URL = location.origin + '/b1'
  function share(btn) {
    if (navigator.share) navigator.share({ title: '이어갈래?', text: '연말 방어회 모임 날짜 정하자!', url: SHARE_URL }).catch(function () {})
    else copy(SHARE_URL, btn)
  }

  // ---------- A1 인원 수 ----------
  if (id === 'a1') {
    var num = $$('span.tabular-nums').filter(function (s) { return /^\d+$/.test(text(s)) })[0]
    var info = $$('p, span').filter(function (s) { return /명 중 \d+명\(70%\)/.test(text(s)) && !s.children.length })[0]
    // 정한 인원 수는 저장해서 뒤 화면(people.js)에 반영한다
    var set = function (n) {
      n = Math.max(2, Math.min(15, n))
      num.textContent = n
      if (info) info.textContent = n + '명 중 ' + Math.ceil(n * 0.7) + '명(70%)이 답하면 결과가 나와'
      try { localStorage.setItem('ieogallae:n', String(n)) } catch (e) {}
    }
    var saved = 6
    try { saved = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
    if (saved !== 6) set(saved)
    on($$('[aria-label="인원 수 줄이기"]')[0], function () { set(+num.textContent - 1) })
    on($$('[aria-label="인원 수 늘리기"]')[0], function () { set(+num.textContent + 1) })
  }

  // ---------- A2 달력 범위 + 시간대 ----------
  if (id === 'a2') {
    single(['점심', '저녁', '상관없음'].map(function (t) { return byText(t) }), primary)

    var label = $$('span').filter(function (s) { return /^\d{4}년 \d{1,2}월$/.test(text(s)) })[0]
    var grid = $$('div.grid-cols-7')[0]
    var cells = $$('div.h-\\[36px\\]', grid)
    var cls = {
      start: cells[0].className,
      mid: cells[1].className,
      end: cells[cells.length - 1].className,
      out: 'h-[36px] text-on-surface flex items-center justify-center font-body text-body-md tabular-nums',
    }
    cls.one = cls.start.replace('rounded-l-full', 'rounded-full')
    var heads = $$('span', grid).filter(function (s) { return text(s) })
    var y = 2026, m = 11, start = new Date(2026, 11, 1), end = new Date(2026, 11, 31)
    var DAY = 86400000
    function render() {
      label.textContent = y + '년 ' + (m + 1) + '월'
      grid.innerHTML = ''
      heads.forEach(function (h) { grid.appendChild(h) })
      var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate()
      for (var i = 0; i < first; i++) grid.appendChild(document.createElement('span'))
      for (var d = 1; d <= days; d++) {
        var t = new Date(y, m, d), c = document.createElement('div'), k = 'out'
        if (end && +t === +start && +t === +end) k = 'one'
        else if (+t === +start) k = end ? 'start' : 'one'
        else if (end && +t === +end) k = 'end'
        else if (end && t > start && t < end) k = 'mid'
        c.className = cls[k]
        c.textContent = d
        c.style.cursor = 'pointer'
        c.addEventListener('click', pick.bind(null, t))
        grid.appendChild(c)
      }
    }
    function pick(t) {
      if (end || t < start) { start = t; end = null }
      else end = new Date(Math.min(+t, +start + 34 * DAY)) // 최대 5주
      render()
    }
    on($$('[aria-label="이전 달"]')[0], function () { m--; if (m < 0) { m = 11; y-- } render() })
    on($$('[aria-label="다음 달"]')[0], function () { m++; if (m > 11) { m = 0; y++ } render() })
    render()
  }

  // ---------- A3 마감 시각 토글 + 알림 ----------
  if (id === 'a3') {
    // 마감 시각: 켜면 A1 인원 수와 같은 픽셀 −/+ 칸이 나온다 (30분 단위)
    var sw = $$('[role="switch"]')[0]
    var swRow = sw.parentElement
    var caption = swRow.nextElementSibling
    var captionOff = caption.textContent
    var PX_MINUS = '<svg width="16" height="16" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="3" width="6" height="2" fill="#3B2A6B"></rect></svg>'
    var PX_PLUS = '<svg width="16" height="16" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="3" width="6" height="2" fill="#3B2A6B"></rect><rect x="3" y="1" width="2" height="6" fill="#3B2A6B"></rect></svg>'
    var BTN = 'min-w-[44px] min-h-[44px] border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] flex items-center justify-center'
    var timeBox = document.createElement('div')
    timeBox.className = 'w-full rounded bg-surface border-[1.5px] border-border px-gutter-md py-gutter-sm flex items-center justify-between'
    timeBox.innerHTML =
      '<button type="button" aria-label="마감 시각 30분 앞으로" class="' + BTN + ' bg-surface-subtle">' + PX_MINUS + '</button>' +
      '<span data-design-text-token="title-lg" class="font-title text-title-lg text-on-surface tabular-nums" aria-live="polite"></span>' +
      '<button type="button" aria-label="마감 시각 30분 뒤로" class="' + BTN + ' bg-yellow">' + PX_PLUS + '</button>'
    timeBox.style.display = 'none'
    swRow.parentElement.insertBefore(timeBox, caption)
    var mins = 18 * 60
    var timeText = timeBox.querySelector('span')
    function hhmm() { return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0') }
    // 정한 시각은 B1 초대 화면 '응답 마감'에 같이 보인다
    function saveTime(v) { try { if (v) localStorage.setItem('ieogallae:deadline-time', hhmm()); else localStorage.removeItem('ieogallae:deadline-time') } catch (e) {} }
    function showTime() { timeText.textContent = hhmm(); caption.textContent = '마감일 ' + hhmm() + '에 마감돼'; saveTime(true) }
    var tb = timeBox.querySelectorAll('button')
    on(tb[0], function () { mins = (mins + 1440 - 30) % 1440; showTime() })
    on(tb[1], function () { mins = (mins + 30) % 1440; showTime() })
    function setSwitch(v) {
      sw.setAttribute('aria-checked', String(v))
      sw.classList.toggle('bg-border', !v); sw.classList.toggle('bg-primary', v)
      sw.classList.toggle('justify-start', !v); sw.classList.toggle('justify-end', v)
      timeBox.style.display = v ? '' : 'none'
      if (v) showTime(); else { caption.textContent = captionOff; saveTime(false) }
    }
    on(sw, function () { setSwitch(sw.getAttribute('aria-checked') !== 'true') })
    var savedTime = null
    try { savedTime = localStorage.getItem('ieogallae:deadline-time') } catch (e) {}
    if (savedTime && /^\d\d:\d\d$/.test(savedTime)) { mins = +savedTime.slice(0, 2) * 60 + +savedTime.slice(3); setSwitch(true) }

    // 알림: 이메일 / 웹 푸시 (둘 다 켤 수 있다)
    var mail = byText('이메일로 받기'), push = byText('웹 푸시로 받기')
    var mailInput = $$('input[type="email"]')[0]
    var mailBox = mailInput && mailInput.closest('label')
    var onLook = mail.className, onSpan = mail.firstElementChild.className
    var offLook = push.className, offSpan = push.firstElementChild.className
    var mailOn = true, pushOn = false
    function setLook(b, v) {
      b.className = v ? onLook : offLook
      b.firstElementChild.className = v ? onSpan : offSpan
    }
    on(mail, function () {
      mailOn = !mailOn
      setLook(mail, mailOn)
      if (mailBox) mailBox.style.display = mailOn ? '' : 'none'
    })
    // 웹 푸시는 안내(B5-T)에서 "알림 허용했어"를 누르고 돌아오면 켜진다
    on(push, function () {
      if (pushOn) { pushOn = false; setLook(push, false); flag('a3', false) }
      else location.href = '/b5-t'
    })
    function syncPush() {
      pushOn = flag('a3')
      setLook(push, pushOn)
      // 방금 웹 푸시를 허용하고 돌아왔으면 웹 푸시만 선택된 상태로
      if (flag('a3:just')) {
        flag('a3:just', false)
        mailOn = false
        setLook(mail, false)
        if (mailBox) mailBox.style.display = 'none'
      }
    }
    syncPush()
    window.addEventListener('pageshow', syncPush)
    // 알림을 하나도 안 골랐으면 경고 모달(A3-M)로
    on(byText('초대장 꾸미기'), function () { location.href = mailOn || pushOn ? '/a3-c' : '/a3-m' })
  }

  // A3-C 초대장 꾸미기는 decorate.js

  // A3-C에서 꾸민 초대장이 있으면 그림 자리에 그대로 넣는다 (A4 카드, B1 초대 화면)
  function placeInvite(box, cls) {
    var invite = null
    try { invite = localStorage.getItem('ieogallae:invite') } catch (e) {}
    if (!invite || !box) return
    box.className = cls
    box.innerHTML = ''
    var pic = document.createElement('img')
    pic.src = invite
    pic.alt = '꾸민 초대장'
    pic.className = 'block w-full h-auto'
    box.appendChild(pic)
  }
  if (id === 'b1') placeInvite($$('main > div.h-\\[168px\\]')[0],
    'relative w-full rounded-lg bg-yellow border-[1.5px] border-border overflow-hidden')

  // 글자 조각 하나만 바꾸기
  function retext(re, to) {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) {
      var n = w.currentNode
      if (re.test(n.nodeValue)) { n.nodeValue = n.nodeValue.replace(re, to); return n }
    }
  }
  // A3-C에서 고친 초대 멘트
  var MSG = null
  try { MSG = localStorage.getItem('ieogallae:msg') } catch (e) {}

  if (id === 'b1') {
    retext(/모임에 초대했어(?!!)/, '모임에 초대했어!')
    // A3에서 마감 시각을 정했으면 응답 마감 날짜 옆에 시각도
    var dl = null
    try { dl = localStorage.getItem('ieogallae:deadline-time') } catch (e) {}
    if (dl) retext(/^(\s*\d+월 \d+일 \([^)]+\))\s*$/, '$1 ' + dl)
  }
  if (id === 'a4' && MSG) retext(/우리 이어갈래\? 되는 날 알려줘/, function () { return MSG })
  if (id === 'b2') retext(/단톡방에서 부르는 이름이면 돼/, '단톡방에서 부르는 이름이나 별명으로 써줘')

  // ---------- OG-1 링크 미리보기 카드 ----------
  // A3-C에서 꾸민 초대장과 멘트를 그대로 넣는다. ?preview면 A3-C에서 방금 꾸민 것(완성 전)
  if (id === 'og-1') {
    var preview = /[?&]preview\b/.test(location.search)
    var ogPic = null, ogMsg = MSG
    try {
      ogPic = localStorage.getItem(preview ? 'ieogallae:invite-preview' : 'ieogallae:invite')
      if (preview) ogMsg = localStorage.getItem('ieogallae:msg-preview') || ogMsg
    } catch (e) {}
    var ogBox = $$('div.col-span-5')[0]
    if (ogPic && ogBox) {
      ogBox.className = 'col-span-5 h-[360px] rounded-lg bg-yellow border-[1.5px] border-border overflow-hidden flex items-center justify-center'
      ogBox.innerHTML = ''
      var ogImg = document.createElement('img')
      ogImg.src = ogPic
      ogImg.alt = '꾸민 초대장'
      ogImg.className = 'block w-full h-full object-contain'
      ogBox.appendChild(ogImg)
    }
    if (ogMsg) retext(/우리 이어갈래\? 되는 날 알려줘!?/, function () { return ogMsg })
  }

  // ---------- A4 링크 복사 ----------
  if (id === 'a4') {
    placeInvite($$('article div.h-\\[144px\\]')[0],
      'relative w-full bg-yellow border-b-[1.5px] border-border overflow-hidden')
    on(byText('링크 복사'), function () { copy(SHARE_URL, this) })
    on(byText('복사'), function () { copy('https://' + $$('input[aria-label="관리 링크 주소"]')[0].value, this) })
  }

  // ---------- B3 캡처 추가/삭제 ----------
  // B3: 예시 캡처 없이 빈 칸 3개로 시작. "+ 추가"를 누르면 갤러리에서 캘린더 캡처를 골라 넣는다.
  //     고른 캡처는 칸에 작게, 아래 큰 칸([예시: 월간 캘린더 캡처 화면])에 크게 보인다.
  if (id === 'b3') {
    var slots = $$('section[aria-label="달력 캡처 업로드 슬롯"]')[0]
    var filledT = slots.children[0].cloneNode(true)
    var addT = $$('button', slots).filter(function (b) { return text(b) === '+ 추가' })[0].cloneNode(true)
    slots.replaceChild(addT.cloneNode(true), slots.children[0]) // 12월 캡처 예시 빼기
    var big = slots.nextElementSibling
    var bigEmpty = big.innerHTML, bigCls = big.className
    var picker = document.createElement('input')
    picker.type = 'file'; picker.accept = 'image/*'; picker.style.display = 'none'
    document.body.appendChild(picker)
    var target = null, shown = null
    // 고른 캡처는 B4에서 읽을 수 있게 브라우저 안에 보관 (처음 들어오면 비운다)
    function keep() {
      var files = Array.prototype.map.call(slots.children, function (el) { return el.__file }).filter(Boolean)
      if (window.CalRead) CalRead.saveCaps(files).catch(function () {})
    }
    keep()
    function show(f) {
      shown = f
      Array.prototype.forEach.call(slots.children, function (el) {
        if (el.__url) { el.classList.toggle('border-primary', el === f); el.classList.toggle('border-border', el !== f) }
      })
      if (!f) { big.className = bigCls; big.innerHTML = bigEmpty; return }
      big.className = 'w-full rounded-lg bg-surface-subtle border-[1.5px] border-border overflow-hidden flex items-center justify-center'
      big.innerHTML = ''
      var im = document.createElement('img')
      im.src = f.__url; im.alt = '내 캘린더 캡처'
      im.className = 'block w-full h-auto max-h-[420px] object-contain'
      big.appendChild(im)
    }
    function wire() {
      Array.prototype.forEach.call(slots.children, function (el) {
        if (el.__wired) return
        el.__wired = true
        if (!el.__url) { on(el, function () { target = el; picker.click() }); return }
        on(el, function (e) { if (!e.target.closest('button')) show(el) })
        on(el.querySelector('button'), function () {
          URL.revokeObjectURL(el.__url)
          slots.replaceChild(addT.cloneNode(true), el)
          keep()
          if (shown === el) show($$(':scope > div', slots).filter(function (d) { return d.__url }).pop() || null)
          wire()
        })
      })
    }
    picker.addEventListener('change', function () {
      var file = picker.files[0]
      if (!file || !target) return
      var f = filledT.cloneNode(true)
      f.__url = URL.createObjectURL(file)
      f.__file = file
      f.classList.add('overflow-hidden')
      f.classList.remove('p-gutter-sm')
      // 칸 안 그림 아이콘·글자 대신 고른 캡처
      $$(':scope > span', f).forEach(function (s) { s.remove() })
      var th = document.createElement('img')
      th.src = f.__url; th.alt = '캘린더 캡처'
      th.className = 'absolute inset-0 w-full h-full object-cover'
      f.insertBefore(th, f.firstChild)
      var x = f.querySelector('button')
      x.classList.add('z-10')
      x.setAttribute('aria-label', '캡처 삭제')
      slots.replaceChild(f, target)
      picker.value = ''
      wire()
      show(f)
      keep()
    })
    wire()
  }


  // ---------- B2 이름 입력 + 같은 이름 확인 ----------
  // Stitch B2는 "이름 화면 + 중복 모달"이 한 장에 같이 그려져 있다.
  // 처음엔 모달을 숨기고 이름 화면만 보여주다가, 이미 응답한 이름을 쓰면 모달을 띄운다.
  if (id === 'b2') {
    var ANSWERED = ['민서', '서윤'] // B1에서 이미 응답한 친구
    var overlay = $$('div.absolute.inset-0')[0]
    var title = document.getElementById('b2m-title')
    var under = $$('[aria-hidden="true"]').filter(function (el) { return el.parentElement === overlay.parentElement })
    under.forEach(function (el) { el.removeAttribute('aria-hidden') })
    overlay.style.display = 'none'
    // 모달 위에 한 번 더 그려진 B2 라벨은 아래 화면 라벨과 겹쳐 보여서 숨긴다
    if (overlay.firstElementChild) overlay.firstElementChild.style.visibility = 'hidden'

    // 이름 칸: 같은 모양의 진짜 입력칸으로
    var fieldBox = $$('div.min-h-\\[44px\\].rounded.border-\\[1\\.5px\\]').filter(function (d) { return !overlay.contains(d) })[0]
    var nameInput = document.createElement('input')
    nameInput.type = 'text'
    nameInput.placeholder = '예: 지안'
    nameInput.maxLength = 10
    nameInput.setAttribute('aria-label', '이름')
    nameInput.className = 'w-full min-h-[44px] px-gutter-md py-2 rounded bg-surface border-[1.5px] border-border font-body text-body-md text-on-surface placeholder:text-muted focus:border-primary focus:ring-0'
    fieldBox.replaceWith(nameInput)

    // 다음 버튼, 뒤로 화살표: 그림으로만 있던 걸 누를 수 있게
    var nextBox = $$('div.bg-primary').filter(function (d) { return !overlay.contains(d) && text(d) === '다음' })[0]
    var back = $$('.material-symbols-outlined').filter(function (s) { return text(s) === 'arrow_back' })[0]
    on(back && back.parentElement, function () { history.back() })

    function submit() {
      var name = nameInput.value.trim()
      if (!name) { nameInput.focus(); return }
      try { sessionStorage.setItem('ieogallae:name', name) } catch (e) {}
      if (ANSWERED.indexOf(name) >= 0) {
        title.textContent = "'" + name + "' 이름으로 응답이 이미 있어"
        overlay.style.display = ''
      } else location.href = '/b3'
    }
    on(nextBox, submit)
    nextBox.setAttribute('role', 'button')
    nextBox.tabIndex = 0
    nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit() })

    on(byText('다른 이름 쓸래'), function () {
      overlay.style.display = 'none'
      nameInput.value = ''
      nameInput.focus()
    })
    on(byText('나 맞아, 수정할래'), function () { location.href = '/b3' })
  }

  // ---------- B5-M 날짜 탭: 가능 <-> 불가 ----------
  if (id === 'b5-m') {
    var days = $$('button[aria-label^="12월 "]')
    var sample = {}
    days.forEach(function (b) {
      var st = b.getAttribute('aria-label').split(' ').pop()
      if (!sample[st]) sample[st] = { cls: b.className, html: b.innerHTML, num: text(b) }
    })
    days.forEach(function (b) {
      on(b, function () {
        var parts = b.getAttribute('aria-label').split(' ')
        var next = parts.pop() === '가능' ? '불가' : '가능'
        var s = sample[next]
        if (!s) return
        var d = text(b)
        b.className = s.cls
        b.innerHTML = s.html.replace('>' + s.num + '<', '>' + d + '<')
        b.setAttribute('aria-label', parts.join(' ') + ' ' + next)
      })
    })
  }

  // ---------- B5-N 이메일/웹 푸시 ----------
  if (id === 'b5-n') {
    var bm = byText('이메일로 알려줘'), bp = byText('웹 푸시로 알려줘')
    on(bm, function () { if (!primary(bm)) { swapLook(bp, bm); flag('b5-n', false) } })
    // 웹 푸시는 안내(B5-T)에서 "알림 허용했어"를 누르고 돌아오면 선택된다
    on(bp, function () { if (!primary(bp)) location.href = '/b5-t' })
    function syncPushN() { if (flag('b5-n') && !primary(bp)) swapLook(bm, bp) }
    syncPushN()
    window.addEventListener('pageshow', syncPushN)
  }

  // ---------- B5-T iOS / Android ----------
  if (id === 'b5-t') {
    // 어디서 왔는지(A3, B5-N) 기억해 두고, 돌아가면 그 화면에서 웹 푸시가 선택돼 있게
    var from = ''
    try { from = new URL(document.referrer).pathname.replace(/^\//, '').replace(/\.html$/, '') } catch (e) {}
    on(byText('알림 허용했어'), function () {
      if (from === 'a3' || from === 'b5-n') { flag(from, true); flag(from + ':just', true) }
    })
    var tabs = $$('[role="tab"]')
    var steps = $$('p').filter(function (p) { return /→|알림 허용/.test(text(p)) && !p.children.length })
    var IOS = steps.map(function (p) { return p.textContent })
    var ANDROID = ['카톡 오른쪽 위 ⋮ → 다른 브라우저로 열기', '크롬 오른쪽 위 ⋮ → 홈 화면에 추가', '홈 화면 아이콘으로 열고 알림 허용']
    single(tabs, function (t) { return t.getAttribute('aria-selected') === 'true' }, function (t) {
      var list = text(t) === 'Android' ? ANDROID : IOS
      steps.forEach(function (p, i) { if (list[i]) p.textContent = list[i] })
    })
  }

  // ---------- B6, C1 다시 공유 ----------
  if (id === 'b6' || id === 'c1') on(byText('다시 공유'), function () { share(this) })

  // ---------- D1 캘린더 추가 ----------
  if (id === 'd1') {
    var TITLE = '연말 방어회 모임', S = '20261220T180000', E = '20261220T210000'
    on(byText('구글 캘린더에 추가'), function () {
      window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(TITLE) +
        '&dates=' + S + '/' + E + '&ctz=Asia/Seoul', '_blank')
    })
    on(byText('폰 캘린더 (.ics)'), function () {
      var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ieogallae//KO', 'BEGIN:VEVENT',
        'UID:ieogallae-demo@ieogallae', 'DTSTAMP:20261129T000000Z',
        'DTSTART;TZID=Asia/Seoul:' + S, 'DTEND;TZID=Asia/Seoul:' + E,
        'SUMMARY:' + TITLE, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
      var a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
      a.download = 'ieogallae.ics'
      document.body.appendChild(a); a.click(); a.remove()
    })
  }
})()
