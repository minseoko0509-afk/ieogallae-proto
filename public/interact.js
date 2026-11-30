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
    if (navigator.share) navigator.share({ title: '이어갈래?', text: IG.get('title') + ' 날짜 정하자!', url: SHARE_URL }).catch(function () {})
    else copy(SHARE_URL, btn)
  }

  // ---------- S0 삐루 눈 깜빡임 ----------
  // 그림 3장(뜬 눈 → 반쯤 → 감은 눈)을 겹쳐 두고 한 칸씩 바꾼다. 부드럽게 넘기지 않아서 픽셀 애니메이션처럼 보인다.
  if (id === 's0') {
    var bird = $$('img[alt="이어갈래 마스코트 삐루"]')[0]
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (bird && !still) {
      var box = bird.parentElement
      box.style.position = 'relative'
      var layer = function (name) {
        var im = document.createElement('img')
        im.src = '/chars/bbiru-s0-' + name + '.png'; im.alt = ''; im.setAttribute('aria-hidden', 'true')
        im.className = bird.className
        im.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);visibility:hidden'
        box.appendChild(im)
        return im
      }
      var half = layer('half'), shut = layer('closed')
      var show = function (k) {
        half.style.visibility = k === 1 ? 'visible' : 'hidden'
        shut.style.visibility = k === 2 ? 'visible' : 'hidden'
        bird.style.visibility = k ? 'hidden' : '' // 겹치면 반투명 그림자가 진해지니 원래 그림은 잠깐 숨긴다
      }
      var blink = function (twice) {
        var seq = [1, 2, 2, 1, 0], i = 0
        var step = function () {
          show(seq[i++])
          if (i < seq.length) setTimeout(step, 70)
          else if (twice) setTimeout(function () { blink(false) }, 160)
        }
        step()
      }
      var loop = function () {
        setTimeout(function () { blink(Math.random() < 0.3); loop() }, 1800 + Math.random() * 1800)
      }
      setTimeout(function () { blink(false); loop() }, 700)
    }
  }

  // ---------- 캐릭터 움직임 (B4 쪼기, B6 말풍선, D1 통통) ----------
  // 픽셀 느낌이 나게 부드럽게 넘기지 않고 칸칸이(steps) 움직인다. 움직임 줄이기 설정이면 멈춘다.
  var noMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!noMotion && ['b4', 'b6', 'd1'].indexOf(id) >= 0) {
    var css = document.createElement('style')
    css.textContent = [
      // B4: 부리로 콕콕 (몸 아래를 축으로 앞으로 숙였다 올라오기 두 번, 그다음 쉬기)
      '@keyframes ig-peck{0%,46%,100%{transform:translateY(0) scaleY(1)}',
      '50%{transform:translateY(4px) scaleY(.96)}54%{transform:translateY(10px) scaleY(.9)}58%{transform:translateY(3px) scaleY(.97)}',
      '64%{transform:translateY(10px) scaleY(.9)}68%{transform:translateY(0) scaleY(1)}}',
      '.ig-peck{transform-origin:50% 100%;animation:ig-peck 1.6s steps(1,end) infinite}',
      // D1: 통통 (뛰기 전 살짝 눌렸다가 위로, 내려와서 한 번 더 눌림)
      '@keyframes ig-hop{0%,100%{transform:translateY(0) scale(1,1)}',
      '10%{transform:translateY(0) scale(1.06,.92)}20%{transform:translateY(-8px) scale(.96,1.04)}',
      '30%{transform:translateY(-14px) scale(1,1)}40%{transform:translateY(-8px) scale(.98,1.02)}',
      '50%{transform:translateY(0) scale(1.06,.92)}60%{transform:translateY(0) scale(1,1)}}',
      '.ig-hop{transform-origin:50% 100%;animation:ig-hop 1.1s steps(1,end) infinite}',
      // B6: 말풍선이 뿅 하고 나타나기
      '@keyframes ig-pop{0%{transform:translateX(-50%) scale(.6)}50%{transform:translateX(-50%) scale(1.1)}100%{transform:translateX(-50%) scale(1)}}',
      '.ig-bubble{position:absolute;left:50%;bottom:100%;margin-bottom:2px;z-index:40;white-space:nowrap;pointer-events:none;',
      'transform:translateX(-50%);transform-origin:50% 100%;animation:ig-pop .18s steps(3,end)}',
      '.ig-bubble i{position:absolute;left:50%;top:100%;width:6px;height:6px;margin-left:-3px;background:#3B2A6B}',
      '.ig-bubble i:after{content:"";position:absolute;left:0;top:-3px;width:3px;height:3px;background:#fff}',
    ].join('')
    document.head.appendChild(css)
  }
  if (!noMotion && id === 'b4') {
    var pecker = $$('img[alt="달력을 확인하는 삐루"]')[0]
    if (pecker) pecker.classList.add('ig-peck')
  }
  if (!noMotion && id === 'd1') {
    $$('div.bg-yellow img').forEach(function (im, k) {
      im.classList.add('ig-hop')
      im.style.animationDelay = (k * 0.18) + 's'
    })
  }
  if (!noMotion && id === 'b6') {
    var LINES = ['언제 와?', '다 모인거야?', '보고싶어', '배고파']
    var line = 0, lastSeat = null
    var seats = function () {
      // 캐릭터가 앉아 있는(보이는) 의자만
      return $$('img.z-10').filter(function (im) {
        return im.alt !== '원형 책상' && im.offsetParent && getComputedStyle(im).visibility !== 'hidden'
      }).map(function (im) { return im.parentElement })
    }
    var say = function () {
      var list = seats()
      if (list.length) {
        var pick = list.filter(function (s) { return s !== lastSeat })
        var seat = (pick.length ? pick : list)[Math.floor(Math.random() * (pick.length || list.length))]
        lastSeat = seat
        var bub = document.createElement('span')
        bub.className = 'ig-bubble font-caption text-caption-sm text-on-surface bg-surface-subtle border-2 border-border shadow-[2px_2px_0_#3B2A6B] px-gutter-sm py-gutter-xs'
        bub.textContent = LINES[line++ % LINES.length]
        bub.appendChild(document.createElement('i'))
        seat.appendChild(bub)
        setTimeout(function () { bub.remove() }, 1900)
      }
      setTimeout(say, 2300 + Math.random() * 900)
    }
    setTimeout(say, 800)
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
    // 약속 이름, 내 이름: 저장해서 뒤 화면(settings.js)에 반영
    var a1Inputs = $$('input[type="text"]')
    var counter = $$('span').filter(function (s) { return /^\d+\/20$/.test(text(s)) })[0]
    ;[['title', a1Inputs[0]], ['host', a1Inputs[1]]].forEach(function (f) {
      var inp = f[1]
      if (!inp) return
      inp.value = IG.get(f[0])
      if (f[0] === 'title') inp.maxLength = 20
      var sync = function () {
        if (f[0] === 'title' && counter) counter.textContent = inp.value.length + '/20'
        IG.set(f[0], inp.value.trim() || IG.DEF[f[0]])
      }
      inp.addEventListener('input', sync)
      if (f[0] === 'title' && counter) counter.textContent = inp.value.length + '/20'
    })
    on($$('[aria-label="인원 수 줄이기"]')[0], function () { set(+num.textContent - 1) })
    on($$('[aria-label="인원 수 늘리기"]')[0], function () { set(+num.textContent + 1) })
  }

  // ---------- A2 달력 범위 + 시간대 ----------
  if (id === 'a2') {
    var slots = ['점심', '저녁', '상관없음'].map(function (t) { return byText(t) })
    single(slots, primary, function (b) { IG.set('slot', text(b)) })
    var savedSlot = slots.filter(function (b) { return text(b) === IG.get('slot') })[0]
    if (savedSlot && !primary(savedSlot)) swapLook(slots.filter(primary)[0], savedSlot)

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
    var start = IG.date(IG.get('start')), end = IG.date(IG.get('end'))
    var y = start.getFullYear(), m = start.getMonth()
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
      // 날짜 범위 저장 (끝을 고르기 전엔 하루짜리로)
      IG.set('start', IG.iso(start)); IG.set('end', IG.iso(end || start))
      render()
    }
    on($$('[aria-label="이전 달"]')[0], function () { m--; if (m < 0) { m = 11; y-- } render() })
    on($$('[aria-label="다음 달"]')[0], function () { m++; if (m > 11) { m = 0; y++ } render() })
    render()
  }

  // ---------- A3 마감 시각 토글 + 알림 ----------
  if (id === 'a3') {
    var dlInput = $$('input[readonly]')[0]
    if (dlInput) {
      dlInput.value = IG.day(IG.date(IG.get('deadline')))
      datePicker(dlInput, IG.date(IG.get('deadline')), '응답 마감일 고르기', function (d) { IG.set('deadline', IG.iso(d)) })
    }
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
    retext(/에 초대했어(?!!)/, '에 초대했어!')
    // A3에서 마감 시각을 정했으면 응답 마감 날짜 옆에 시각도
    var dl = null
    try { dl = localStorage.getItem('ieogallae:deadline-time') } catch (e) {}
    if (dl) retext(/^(\s*\d+월 \d+일 \([^)]+\))\s*$/, '$1 ' + dl)
  }
  if (id === 'a4' && MSG) retext(/우리 이어갈래\? 되는 날 알려줘/, function () { return MSG })
  if (id === 'b2') retext(/단톡방에서 부르는 이름이면 돼/, '단톡방에서 부르는 이름이나 별명으로 써줘')

  // 초대장 그림에서 노란 바탕(#FFE27A)이 아닌 부분만 남기고 자른다
  function cropToContent(src, done) {
    var im = new Image()
    im.onload = function () {
      var W = im.naturalWidth, H = im.naturalHeight
      var c = document.createElement('canvas'); c.width = W; c.height = H
      var g = c.getContext('2d'); g.drawImage(im, 0, 0)
      var px = g.getImageData(0, 0, W, H).data
      var x0 = W, y0 = H, x1 = -1, y1 = -1
      for (var y = 0; y < H; y += 2) for (var x = 0; x < W; x += 2) {
        var i = (y * W + x) * 4
        if (Math.abs(px[i] - 255) + Math.abs(px[i + 1] - 226) + Math.abs(px[i + 2] - 122) > 40) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
        }
      }
      if (x1 < 0) return done(src)
      var pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06)
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad)
      var o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height)
      done(o.toDataURL('image/png'))
    }
    im.onerror = function () { done(src) }
    im.src = src
  }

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
      // 그림 칸을 넓혀서(5→7칸) 꾸민 그림 전체를 크게
      ogBox.className = 'col-span-7 h-[360px] rounded-lg bg-yellow border-[1.5px] border-border overflow-hidden flex items-center justify-center'
      if (ogBox.nextElementSibling) { ogBox.nextElementSibling.classList.remove('col-span-7'); ogBox.nextElementSibling.classList.add('col-span-5') }
      ogBox.innerHTML = ''
      var ogImg = document.createElement('img')
      ogImg.alt = '꾸민 초대장'
      // 노란 바탕 여백을 잘라내서 캐릭터와 꾸민 것들이 크게 보이게
      cropToContent(ogPic, function (url) { ogImg.src = url })
      ogImg.className = 'block w-full h-full object-contain' // 잘라낸 그림 전체가 보이게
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
    // 안내 문구가 "읽/은"처럼 단어 중간에서 끊기지 않게, 문장 단위로 두 줄로 나눈다.
    $$('p').forEach(function (p) {
      if (text(p).indexOf('캡처는 분석 후 바로 지워.') === 0) {
        p.style.wordBreak = 'keep-all'
        p.innerHTML = '캡처는 분석 후 바로 지워.<br>읽은 일정 내용은 너만 볼 수 있어'
      }
    })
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
    var ANSWERED = [IG.get('host'), '서윤'] // B1에서 이미 응답한 친구 (주최자 포함)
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

    // 내 캐릭터 고르기 (뒤 화면에서 내 자리·이름표에 들어간다, me.js)
    var CHARS = [['bbiru', '삐루'], ['cat', '냥냥'], ['rabbit', '토비'], ['duck', '삐삐'], ['penguin', '펭구'], ['seal', '둥둥'], ['sheep', '몽실']]
    // 이미 누가 고른 캐릭터는 못 고른다 (지금은 주최자 삐루만)
    var TAKEN = { bbiru: IG.get('host') }
    // 기본은 냥냥. 이번 방문에서 직접 고른 적이 있으면 그 캐릭터
    var myChar = 'cat'
    try { if (sessionStorage.getItem('ieogallae:char-picked')) myChar = localStorage.getItem('ieogallae:char') || 'cat' } catch (e) {}
    if (TAKEN[myChar]) myChar = 'cat'
    var charBox = document.createElement('div')
    charBox.className = 'flex flex-col gap-gutter-xs'
    charBox.innerHTML = '<span class="font-body text-body-bold text-on-surface">내 캐릭터</span>' +
      '<div class="grid grid-cols-4 gap-gutter-sm" role="radiogroup" aria-label="내 캐릭터"></div>' +
      '<span class="font-caption text-caption-sm text-on-surface">친구들한테 이 캐릭터로 보여</span>'
    var charGrid = charBox.querySelector('[role="radiogroup"]')
    var PICK_ON = 'min-h-[72px] bg-yellow border-2 border-primary shadow-[2px_2px_0_#3B2A6B] flex flex-col items-center justify-center gap-0.5 p-1'
    var PICK_OFF = 'min-h-[72px] bg-surface-subtle border-2 border-border shadow-[2px_2px_0_#3B2A6B] flex flex-col items-center justify-center gap-0.5 p-1'
    CHARS.forEach(function (c) {
      var b = document.createElement('button')
      b.type = 'button'
      b.setAttribute('role', 'radio')
      b.setAttribute('aria-label', c[1])
      var who = TAKEN[c[0]]
      b.innerHTML = '<img src="/chars/' + c[0] + '.png" alt="" class="w-10 h-10 object-contain' + (who ? ' opacity-40 grayscale' : '') + '">' +
        '<span class="font-caption text-caption-sm text-on-surface leading-none">' + c[1] + '</span>' +
        (who ? '<span class="font-caption text-[11px] text-muted leading-none">' + who + ' 캐릭터</span>' : '')
      b.__key = c[0]
      if (who) {
        b.disabled = true
        b.setAttribute('aria-label', c[1] + ', ' + who + ' 캐릭터')
        b.__taken = true
        charGrid.appendChild(b)
        return
      }
      on(b, function () { myChar = c[0]; paint(); try { localStorage.setItem('ieogallae:char', myChar); sessionStorage.setItem('ieogallae:char-picked', '1') } catch (e) {} })
      charGrid.appendChild(b)
    })
    function paint() {
      Array.prototype.forEach.call(charGrid.children, function (b) {
        b.className = b.__taken ? PICK_OFF.replace('bg-surface-subtle', 'bg-surface').replace('shadow-[2px_2px_0_#3B2A6B]', 'border-dashed cursor-not-allowed') : b.__key === myChar ? PICK_ON : PICK_OFF
        b.setAttribute('aria-checked', String(b.__key === myChar))
      })
    }
    paint()
    try { localStorage.setItem('ieogallae:char', myChar) } catch (e) {}
    nameInput.parentElement.insertAdjacentElement('afterend', charBox)

    // 다음 버튼, 뒤로 화살표: 그림으로만 있던 걸 누를 수 있게
    var nextBox = $$('div.bg-primary').filter(function (d) { return !overlay.contains(d) && text(d) === '다음' })[0]
    var back = $$('.material-symbols-outlined').filter(function (s) { return text(s) === 'arrow_back' })[0]
    on(back && back.parentElement, function () { history.back() })

    function submit() {
      var name = nameInput.value.trim()
      if (!name) { nameInput.focus(); return }
      try { sessionStorage.setItem('ieogallae:name', name); localStorage.setItem('ieogallae:char', myChar) } catch (e) {}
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
    // 처음엔 모든 날 가능(O)으로 시작한다. 안 되는 날만 눌러서 바꾼다 (Stitch 예시의 불가 날짜는 비운다)
    function paint(b, st) {
      var s = sample[st]
      if (!s) return
      var d = text(b)
      b.className = s.cls
      b.innerHTML = s.html.replace('>' + s.num + '<', '>' + d + '<')
      b.setAttribute('aria-label', b.getAttribute('aria-label').split(' ').slice(0, -1).join(' ') + ' ' + st)
    }
    days.forEach(function (b) { if (!/ 가능$/.test(b.getAttribute('aria-label'))) paint(b, '가능') })
    // 부분 가능(△): B5의 노란 칸·세모 모양 그대로
    sample['부분'] = {
      cls: 'h-11 rounded-xl bg-yellow border-[1.5px] border-border flex flex-col items-center justify-center gap-0.5',
      html: '<span class="font-caption text-caption-sm leading-none tabular-nums text-on-yellow">0</span>' +
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.6L13.4 12.4H2.6L8 2.6Z" fill="#FFFFFF" stroke="#3B2A6B" stroke-width="2.2" stroke-linejoin="round"></path></svg>',
      num: '0',
    }
    var stOf = function (b) { return b.getAttribute('aria-label').split(' ').pop() }
    // 탭: 가능 ↔ 불가 / 길게 누르기: 부분 가능(△) + 되는 시간 시트(B5-S 모양). △ 칸을 탭하면 시트를 다시 연다.
    var mSheet = null
    function openTime(b) {
      var ready = mSheet ? Promise.resolve(mSheet) : fetch('/b5-s').then(function (r) { return r.text() }).then(function (h) { return (mSheet = buildTimeSheet(h)) })
      ready.then(function (S) { S.open(b) })
    }
    function buildTimeSheet(html) {
      var doc = new DOMParser().parseFromString(html, 'text/html')
      var ov = document.importNode(doc.querySelector('div.absolute.inset-0'), true)
      ov.classList.remove('absolute'); ov.classList.add('fixed', 'z-50', 'max-w-[390px]', 'mx-auto')
      ov.firstElementChild.style.visibility = 'hidden' // B5-S 라벨
      var sec = ov.querySelector('section')
      sec.classList.add('max-h-[88vh]', 'overflow-y-auto')
      var art = sec.querySelector('article'); if (art) art.remove() // 캡처가 없으니 '읽힌 일정'은 빼기
      var h2 = sec.querySelector('h2')
      // 고르기: 돼요 / 시간 맞으면 돼요 / 안 돼요
      var labels = $$('[role="radiogroup"] label', sec)
      var look = {
        on: { l: labels[1].className, s: labels[1].querySelector('span').className, i: labels[1].querySelector('input').className },
        off: { l: labels[0].className, s: labels[0].querySelector('span').className, i: labels[0].querySelector('input').className },
      }
      var KEYS = ['가능', '부분', '불가'], cur = '부분'
      var sel = sec.querySelector('select'), timeBox = sel.closest('label')
      function setSt(k) {
        cur = k
        labels.forEach(function (L, i) {
          var o = KEYS[i] === k ? look.on : look.off
          L.className = o.l; L.querySelector('span').className = o.s
          var inp = L.querySelector('input'); inp.className = o.i; inp.checked = KEYS[i] === k
        })
        timeBox.style.display = k === '부분' ? '' : 'none'
      }
      labels.forEach(function (L, i) { L.querySelector('input').addEventListener('change', function () { setSt(KEYS[i]) }) })
      // 되는 시간: ~부터 ~까지 (30분 단위)
      var hm = function (h) { return String(Math.floor(h)).padStart(2, '0') + ':' + (h % 1 ? '30' : '00') }
      function hours(a, z) {
        var x = sel.cloneNode(false)
        x.className = sel.className.replace('w-full', 'flex-1 min-w-0')
        for (var h = a; h <= z; h += 0.5) { var o = document.createElement('option'); o.value = h; o.textContent = hm(h); x.appendChild(o) }
        return x
      }
      var from = hours(0, 23.5), to = hours(0.5, 24)
      from.setAttribute('aria-label', '되는 시간 시작'); to.setAttribute('aria-label', '되는 시간 끝')
      function word(t) { var w = document.createElement('span'); w.className = 'font-body text-body-md text-on-surface shrink-0'; w.textContent = t; return w }
      var row = document.createElement('div')
      row.className = 'flex items-center gap-gutter-sm'
      row.appendChild(from); row.appendChild(word('부터')); row.appendChild(to); row.appendChild(word('까지'))
      sel.replaceWith(row)
      from.addEventListener('change', function () { if (+to.value <= +from.value) to.value = Math.min(24, +from.value + 1) })
      to.addEventListener('change', function () { if (+to.value <= +from.value) from.value = Math.max(0, +to.value - 1) })
      var target = null
      function close() { ov.style.display = 'none'; document.body.style.overflow = '' }
      $$('button', sec).filter(function (x) { return text(x) === '저장' })[0].addEventListener('click', function () {
        if (cur === '부분') { target.dataset.from = from.value; target.dataset.to = to.value }
        setDay(target, cur); close()
      })
      ov.addEventListener('click', function (e) { if (!sec.contains(e.target)) close() })
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() })
      ov.style.display = 'none'
      document.body.appendChild(ov)
      return {
        open: function (b) {
          target = b
          var d = +text(b)
          h2.textContent = '12월 ' + d + '일 (' + '일월화수목금토'[new Date(2026, 11, d).getDay()] + ')'
          var lunch = window.IG && IG.get('slot') === '점심'
          from.value = b.dataset.from || (lunch ? 11 : 18)
          to.value = b.dataset.to || (lunch ? 15 : 22)
          setSt('부분')
          ov.style.display = ''
          document.body.style.overflow = 'hidden'
        },
      }
    }
    function setDay(b, st) {
      var parts = b.getAttribute('aria-label').split(' ')
      parts.pop()
      var s = sample[st]
      if (!s) return
      var d = text(b)
      b.className = s.cls
      b.innerHTML = s.html.replace('>' + s.num + '<', '>' + d + '<')
      b.setAttribute('aria-label', parts.join(' ') + ' ' + st)
    }
    days.forEach(function (b) {
      b.style.webkitTouchCallout = 'none'; b.style.userSelect = 'none'; b.style.webkitUserSelect = 'none'
      var timer = null, fired = false, sx = 0, sy = 0
      var stop = function () { clearTimeout(timer); timer = null }
      b.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return
        fired = false; sx = e.clientX; sy = e.clientY
        stop()
        timer = setTimeout(function () {
          timer = null; fired = true
          if (navigator.vibrate) try { navigator.vibrate(15) } catch (x) {}
          setDay(b, '부분'); openTime(b)
        }, 450)
      })
      b.addEventListener('pointermove', function (e) { if (timer && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) stop() })
      ;['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, stop) })
      b.addEventListener('contextmenu', function (e) { e.preventDefault() })
      on(b, function (e) {
        if (fired) { fired = false; e.preventDefault(); return }
        var st = stOf(b)
        if (st === '부분') openTime(b)
        else setDay(b, st === '가능' ? '불가' : '가능')
      })
    })
  }

  // 픽셀 달력: 칸(readonly) 옆 달력 아이콘이나 칸을 누르면 열리고, 고른 날이 칸에 들어간다 (A3 마감일, B5-N)
  function datePicker(dayInput, initial, label, onPick) {
    var WK = '일월화수목금토'
    var picked = initial
    var view = new Date(initial.getFullYear(), initial.getMonth(), 1)
    var today = new Date(); today.setHours(0, 0, 0, 0)
    var fieldWrap = dayInput.parentElement
    var icon = fieldWrap.querySelector('svg')
    var openBtn = document.createElement('button')
    openBtn.type = 'button'
    openBtn.setAttribute('aria-label', '달력 열기')
    openBtn.className = 'absolute right-0 top-0 h-full min-w-[44px] flex items-center justify-center'
    if (icon) { icon.classList.remove('absolute', 'right-3', 'pointer-events-none'); openBtn.appendChild(icon) }
    fieldWrap.appendChild(openBtn)
    var cal = document.createElement('div')
    cal.className = 'w-full bg-surface-subtle border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] flex flex-col'
    cal.style.display = 'none'
    cal.setAttribute('role', 'dialog')
    cal.setAttribute('aria-label', label)
    var NAV = 'min-w-[36px] min-h-[36px] bg-surface border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] flex items-center justify-center font-body text-body-bold text-on-surface'
    cal.innerHTML = '<div class="flex items-center justify-between bg-yellow border-b-[1.5px] border-border px-gutter-sm py-gutter-xs">' +
      '<button type="button" aria-label="이전 달" class="' + NAV + '">‹</button>' +
      '<span class="font-body text-body-bold text-on-yellow tabular-nums"></span>' +
      '<button type="button" aria-label="다음 달" class="' + NAV + '">›</button></div>' +
      '<div class="grid grid-cols-7 gap-1 p-gutter-sm text-center"></div>'
    fieldWrap.parentElement.insertBefore(cal, fieldWrap.nextSibling)
    cal.addEventListener('click', function (e) { e.preventDefault() }) // label 안이라 빈 곳을 눌러도 칸이 눌리지 않게
    var calTitle = cal.querySelector('span'), calGrid = cal.querySelector('.grid')
    var calNav = cal.querySelectorAll('button')
    function fmt(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WK[d.getDay()] + ')' }
    function drawCal() {
      calTitle.textContent = view.getFullYear() + '년 ' + (view.getMonth() + 1) + '월'
      calGrid.innerHTML = ''
      for (var w = 0; w < 7; w++) {
        var h = document.createElement('span')
        h.className = 'font-caption text-caption-sm text-on-surface py-1'
        h.textContent = WK[w]
        calGrid.appendChild(h)
      }
      for (var e = 0; e < view.getDay(); e++) calGrid.appendChild(document.createElement('span'))
      var n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
      for (var d = 1; d <= n; d++) (function (day) {
        var dt = new Date(view.getFullYear(), view.getMonth(), day)
        var b = document.createElement('button')
        b.type = 'button'
        b.textContent = day
        var sel = dt.getTime() === picked.getTime(), past = dt < today
        b.disabled = past
        b.setAttribute('aria-label', fmt(dt))
        b.className = 'h-9 font-caption text-caption-sm tabular-nums border-[1.5px] ' + (sel
          ? 'bg-primary text-on-primary border-border shadow-[2px_2px_0_#3B2A6B]'
          : past ? 'bg-surface-subtle text-muted border-transparent' : 'bg-surface text-on-surface border-border')
        if (!past) on(b, function () { picked = dt; dayInput.value = fmt(dt); cal.style.display = 'none'; if (onPick) onPick(dt) })
        calGrid.appendChild(b)
      })(d)
    }
    function toggleCal() {
      var open = cal.style.display === 'none'
      if (open) { view = new Date(picked.getFullYear(), picked.getMonth(), 1); drawCal() }
      cal.style.display = open ? '' : 'none'
    }
    // 칸이 <label> 안이라 누르면 두 번 열리지 않게 기본 동작은 막는다
    openBtn.addEventListener('click', function (e) { e.preventDefault(); toggleCal() })
    dayInput.style.cursor = 'pointer'
    dayInput.addEventListener('click', function (e) { e.preventDefault(); toggleCal() })
    on(calNav[0], function (e) { e.preventDefault(); view.setMonth(view.getMonth() - 1); drawCal() })
    on(calNav[1], function (e) { e.preventDefault(); view.setMonth(view.getMonth() + 1); drawCal() })
  }

  // ---------- B5-N 이메일/웹 푸시 ----------
  if (id === 'b5-n') {
    // 일정 나오는 날: 달력 아이콘(또는 칸)을 누르면 픽셀 달력이 열리고, 고른 날이 칸에 들어간다
    var dayInput = $$('input[readonly]')[0]
    retext(/그날 알려줄게\. 응답 고치러 와줘/, '그날 알려줄게. 다시 답장하러 와줘.')
    if (dayInput) datePicker(dayInput, new Date(2026, 11, 5), '일정 나오는 날 고르기')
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

  // ---------- B6 캐릭터를 누르면 이름표 (다시 누르면 숨김, 한 번에 하나만) ----------
  if (id === 'b6') {
    $$('.b6-nametag').forEach(function (tag) {
      var seat = tag.parentElement
      on(seat, function () {
        var was = tag.classList.contains('hidden')
        $$('.b6-nametag').forEach(function (t) { t.classList.add('hidden') })
        if (was) tag.classList.remove('hidden')
      })
    })
  }

  // ---------- B6, C1 다시 공유 ----------
  if (id === 'b6' || id === 'c1') on(byText('다시 공유'), function () { share(this) })

  // ---------- C1 자물쇠 칸 ----------
  // 처음(70% 전): 칸을 누르면 3장(C0)으로 (nav.js)
  // C0-K 카톡 링크로 다시 오면(/c1?open): 자물쇠가 열리고 멘트가 바뀌며, 누르면 C2 (nav.js)
  if (id === 'c1') {
    var lockBox = $$('article div.absolute.inset-0')[0]
    if (lockBox) {
      lockBox.style.cursor = 'pointer'
      lockBox.setAttribute('role', 'button')
      if (/[?&]open\b/.test(location.search)) {
        var lockSvg = lockBox.querySelector('svg')
        // 고리가 위로 빠지고 왼쪽 다리가 몸통에서 떨어진 열린 자물쇠 (같은 11×12 픽셀)
        if (lockSvg) lockSvg.innerHTML =
          '<rect x="3" y="0" width="5" height="1" fill="#3B2A6B"></rect>' +
          '<rect x="2" y="1" width="1" height="2" fill="#3B2A6B"></rect>' +
          '<rect x="8" y="1" width="1" height="4" fill="#3B2A6B"></rect>' +
          '<rect x="1" y="5" width="9" height="6" fill="#FFE27A" stroke="#3B2A6B" stroke-width="1"></rect>' +
          '<rect x="5" y="7" width="1" height="2" fill="#3B2A6B"></rect>'
        var lockCircle = lockBox.querySelector('div.rounded-full')
        if (lockCircle) {
          lockCircle.style.background = '#FFE27A'
          lockCircle.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches && lockCircle.animate(
            [{ transform: 'scale(.6)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }],
            { duration: 360, easing: 'steps(3, end)' })
        }
        var lockText = lockBox.querySelector('p')
        if (lockText) lockText.textContent = '날짜 Top3 공개! 지금 바로 확인해봐.'
        lockBox.setAttribute('aria-label', '날짜 Top3 보기')
      } else {
        // 아직 잠긴 C1: 맨 아래 "일정 등록 끝내기" 버튼 → 3장(C0) (nav.js). 모양은 C2 "날짜 확정하기" 버튼 그대로
        var page = lockBox.closest('main') && lockBox.closest('main').parentElement
        if (page) {
          var foot = document.createElement('footer')
          foot.className = 'pt-gutter-md pb-gutter-xs'
          foot.style.marginTop = 'auto'
          foot.innerHTML = '<button type="button" class="min-h-[48px] w-full px-gutter-lg py-gutter-md bg-primary text-on-primary border-2 border-border shadow-[inset_0_2px_0_rgba(255,255,255,0.28),4px_4px_0_#3B2A6B] flex items-center justify-center">' +
            '<span class="font-body text-body-bold">일정 등록 끝내기 ▶</span></button>'
          page.appendChild(foot)
        }
      }
    }
  }

  // ---------- C2 미응답자: 이름 대신 사람 수 ----------
  if (id === 'c2' || id === 'c2-s') {
    var nAll = 6
    try { nAll = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
    var nMiss = nAll - Math.ceil(nAll * 0.7) - 1
    retext(/미응답: [^·|]*?$/, '미응답자: ' + nMiss + '명')
  }

  // ---------- Top3 가능 인원 (B5 응답 없이 Stitch 예시 날짜로 볼 때) ----------
  // 1위 = 응답자 전원, 2위 = 응답자-1, 3위 = 응답자-2. B5 응답이 있으면 results.js가 같은 규칙으로 채운다.
  if ((id === 'c2' || id === 'c3') && !(window.RES && RES.top)) {
    var nR = 6
    try { nR = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
    nR = Math.ceil(nR * 0.7)
    var tRows = id === 'c2' ? $$('section[aria-label="Top 3 일정"] > div')
      : $$('input[name="c3-date"]').map(function (rd) { return rd.closest('label') || rd.parentElement })
    tRows.forEach(function (row, k) {
      var cnt = $$('span', row).filter(function (x) { return /^가능 \d/.test(text(x)) && !x.querySelector('span') })[0]
      if (cnt) cnt.textContent = '가능 ' + Math.max(0, nR - k) + '명'
    })
  }

  // ---------- C3 만나는 시간, 미응답자 경고 ----------
  // 시간: A2 점심 12:00 / 저녁·상관없음 18:00. 고른 날짜에 부분 가능인 사람이 있으면 다 같이 되는 시간으로.
  //   직접 고친 값은 localStorage ieogallae:time 에 남고, 날짜를 바꾸면 다시 계산한다.
  if (id === 'c3') {
    var timeIn = $$('label input[type="text"]').filter(function (x) { return /^\d{1,2}:\d{2}$/.test(x.value) })[0]
    var hh = function (h) { return String(Math.floor(h)).padStart(2, '0') + (h % 1 ? ':30' : ':00') }
    var autoTime = function (r) {
      var base = IG.get('slot') === '점심' ? 12 : 18
      var parts = (r && r.part) || []
      if (!parts.length) return hh(base)
      var lo = Math.max.apply(null, parts.map(function (p) { return p.from }))
      var hi = Math.min.apply(null, parts.map(function (p) { return p.to }))
      return hh(base >= lo && base < hi ? base : lo)
    }
    var saveTime = function () { try { localStorage.setItem('ieogallae:time', timeIn.value) } catch (e) {} }
    if (timeIn) {
      var savedT = null
      try { savedT = localStorage.getItem('ieogallae:time-edit') === '1' ? localStorage.getItem('ieogallae:time') : null } catch (e) {}
      timeIn.value = savedT || autoTime(window.RES && RES.finalDay && RES.finalDay())
      saveTime()
      timeIn.addEventListener('input', function () { saveTime(); try { localStorage.setItem('ieogallae:time-edit', '1') } catch (e) {} })
      document.addEventListener('ig:final', function (e) {
        timeIn.value = autoTime(e.detail); saveTime()
        try { localStorage.removeItem('ieogallae:time-edit') } catch (e2) {}
      })
    }
    // B5 응답 없이 Stitch 예시 날짜로 볼 때도 고른 날짜를 D1에 넘긴다
    if (!(window.RES && RES.top)) {
      $$('input[name="c3-date"]').forEach(function (rd) {
        rd.addEventListener('change', function () {
          var m = text(rd.closest('label') || rd.parentElement).match(/(\d+)월 (\d+)일/)
          if (rd.checked && m) try { localStorage.setItem('ieogallae:final-sample', m[1] + '-' + m[2]) } catch (e) {}
        })
      })
    }
    // 경고 모달: 화면에서는 빼 두고, 확정하기를 눌렀을 때 답 안 한 사람이 있으면 띄운다
    var modal = $$('section[aria-label="미응답자 경고 모달 변형"]')[0]
    var nPeople = 6
    try { nPeople = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
    var answered = Math.ceil(nPeople * 0.7) // C2와 같은 응답 수 (6명이면 5명)
    var NAMES = ['민서', '지안', '서윤', '하린', '지운', '수빈', '도윤', '예린', '시우', '하은', '준서', '채원', '유진', '현우', '소율']
    var missing = NAMES.slice(answered, nPeople)
    if (modal) {
      modal.parentNode.removeChild(modal)
      var badge = modal.firstElementChild
      if (badge && text(badge) === 'C3 경고 모달') badge.style.display = 'none'
      modal.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center'
      var box = modal.querySelector('[role="alertdialog"]')
      if (box) box.style.maxWidth = '358px'
      var h2 = modal.querySelector('h2')
      if (h2 && missing.length) {
        h2.textContent = '아직 ' + missing.length + '명이 답장 안 했어. 그래도 확정할까?'
      }
      document.body.appendChild(modal)
      modal.addEventListener('click', function (e) { if (e.target === modal) { modal.style.display = 'none'; document.body.style.overflow = '' } })
    }
    // C3-D 경고: 확정하기를 누르면 답 안 한 사람이 있을 때 항상 두 단계로 하나씩 띄운다
    //   1) "마감됐는데 N명만 답했어. 이대로 확정할까?"  아니오 → 2) / 예 → D1
    //   2) "확정 안 하면 공유 링크가 안 만들어져. 그래도 미룰까?"  미룰래 → C2 / 확정할래 → D1
    var late = true
    var showM = function (m) { m.style.display = 'flex'; document.body.style.overflow = 'hidden' }
    var hideM = function (m) { m.style.display = 'none'; document.body.style.overflow = '' }
    var lateModal = function (msg, left, right, onLeft, onRight) {
      var m = modal.cloneNode(true)
      m.querySelector('h2').textContent = msg
      var bs = $$('footer button', m)
      bs[0].querySelector('span').textContent = left
      bs[1].querySelector('span').textContent = right
      on(bs[0], function (e) { e.preventDefault(); e.stopPropagation(); onLeft() })
      on(bs[1], function (e) { e.preventDefault(); e.stopPropagation(); onRight() })
      m.addEventListener('click', function (e) { if (e.target === m) hideM(m) })
      document.body.appendChild(m)
      return m
    }
    var late1 = null, late2 = null
    if (modal && missing.length && late) {
      late2 = lateModal('확정 안 하면 공유 링크가 안 만들어져. 그래도 미룰까?', '미룰래', '확정할래',
        function () { location.href = '/c2' }, function () { location.href = '/d1' })
      late1 = lateModal('마감됐는데 ' + answered + '명만 답했어. 이대로 확정할까?', '아니오', '예',
        function () { hideM(late1); showM(late2) }, function () { location.href = '/d1' })
    }
    on(byText('확정하기'), function (e) {
      e.preventDefault()
      if (timeIn) saveTime()
      if (late1) showM(late1)
      else if (modal && missing.length) showM(modal)
      else location.href = '/d1'
    })
  }
  // C3-D 화면을 바로 열었을 때도 모달을 하나씩: 처음엔 첫 번째만, [아니오]를 누르면 두 번째로
  if (id === 'c3-d') {
    var dBoxes = $$('[role="alertdialog"]')
    var dChip = $$('span').filter(function (s) { return /\[아니오\]를 누르면/.test(text(s)) })[0]
    if (dBoxes.length === 2) {
      dBoxes[1].style.display = 'none'
      if (dChip) dChip.style.display = 'none'
      on(byText('아니오'), function (e) { e.preventDefault(); dBoxes[0].style.display = 'none'; dBoxes[1].style.display = '' })
    }
  }
  // ---------- 확정 뒤 화면: 고른 날짜·만나는 시간·참석 인원 ----------
  var MEET = null
  try { MEET = localStorage.getItem('ieogallae:time') } catch (e) {}
  if (MEET && !/^\d{1,2}:\d{2}$/.test(MEET)) MEET = null
  // C2·C3에서 고른 날짜 (B5 응답 없이 예시 날짜로 골랐으면 그 날짜)
  var fy = 2026, fm = 12, fd = 20
  if (window.RES && RES.top) { var fin = RES.final(); fy = fin.y; fm = fin.m; fd = fin.d }
  else {
    var fs = null
    try { fs = localStorage.getItem('ieogallae:final-sample') } catch (e) {}
    if (fs) { fm = +fs.split('-')[0]; fd = +fs.split('-')[1] }
  }
  var FINAL_LABEL = fm + '월 ' + fd + '일 (' + '일월화수목금토'[new Date(fy, fm - 1, fd).getDay()] + ')'
  if (['d1', 'd2', 'og-2'].indexOf(id) >= 0) {
    if (!(window.RES && RES.top) && FINAL_LABEL !== '12월 20일 (일)') retext(/12월 20일 \(일\)/, FINAL_LABEL)
    if (MEET && MEET !== '18:00') retext(/(\d+월 \d+일 \([일월화수목금토]\)) 18:00/, '$1 ' + MEET)
  }
  var N_ALL = 6
  try { N_ALL = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
  var N_GO = Math.ceil(N_ALL * 0.7) // C2부터 응답 수와 같게 (6명이면 5명)

  // D1·D2 물범 그림: Stitch 그림 위쪽에 남은 흰 줄을 지운 그림으로
  if (id === 'd1' || id === 'd2') {
    var sealImg = id === 'd1' ? $$('img[alt="물범 친구"]')[0] : $$('div.bg-yellow img')[0]
    if (sealImg) sealImg.src = '/chars/seal.png'
  }

  // OG-2: 확정 시간과 참석 인원도 카드에
  if (id === 'og-2') {
    var ogH1 = $$('h1')[0]
    if (ogH1) { ogH1.textContent = FINAL_LABEL + ' ' + (MEET || '18:00'); ogH1.style.fontSize = '64px' }
    var ogP = $$('p').filter(function (p) { return / 확정$/.test(text(p)) })[0]
    if (ogP) {
      var att = ogP.cloneNode(false)
      att.textContent = '참석 ' + N_GO + ' / ' + N_ALL
      att.style.fontSize = '26px'; att.style.fontWeight = '500'
      ogP.parentNode.appendChild(att)
    }
  }

  // ---------- D2 공유하기: OG-2 확정 카드 + 메시지 ----------
  if (id === 'd2') {
    var dlg = $$('section[role="dialog"]')[0]
    var h2d = dlg && dlg.querySelector('h2')
    if (h2d) h2d.textContent = '친구들한테 공유해줘'
    var msgBox = dlg && dlg.querySelector('textarea')
    if (msgBox) msgBox.value = '캘린더에 바로 저장해줘!'
    var CONFIRM_URL = location.origin + '/d1'
    // 시트 바깥(어두운 곳)을 누르면 D1로 돌아간다
    var backdrop = dlg && dlg.parentElement
    if (backdrop) backdrop.addEventListener('click', function (e) { if (!dlg.contains(e.target)) location.href = '/d1' })

    // 카드: OG-2(1200×630)와 같은 짜임을 캔버스에 그려 미리보기와 공유 파일에 같이 쓴다
    var cardBox = document.createElement('div')
    cardBox.className = 'w-full bg-surface border-2 border-border shadow-[2px_2px_0_#3B2A6B]'
    cardBox.style.aspectRatio = '1200 / 630'
    var cardImg = document.createElement('img')
    cardImg.alt = '확정 카드'
    cardImg.style.cssText = 'display:block;width:100%;height:100%'
    cardBox.appendChild(cardImg)
    if (h2d) h2d.parentNode.insertBefore(cardBox, h2d.nextSibling)

    var cardFile = null
    var loadImg = function (src) {
      return new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im) }; im.onerror = function () { ok(null) }; im.src = src })
    }
    var logoP = fetch('/og-2').then(function (r) { return r.text() }).then(function (h) {
      var svg = new DOMParser().parseFromString(h, 'text/html').querySelector('svg[aria-label="이어갈래?"]')
      if (!svg) return null
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      return loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML))
    }).catch(function () { return null })
    var FONT = '"Noto Sans KR", sans-serif'
    var fontsP = document.fonts ? Promise.all(['700 64px', '500 26px', '700 32px', '500 22px'].map(function (f) {
      return document.fonts.load(f + ' "Noto Sans KR"', '가1')
    })).catch(function () {}) : Promise.resolve()
    Promise.all([loadImg('/chars/duck.png'), loadImg('/chars/sheep.png'), logoP, fontsP]).then(function (got) {
      var W = 1200, H = 630, P = 48
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H
      var g = cv.getContext('2d')
      g.fillStyle = '#F4EEFF'; g.fillRect(0, 0, W, H)
      g.strokeStyle = '#3B2A6B'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3)
      if (got[2]) g.drawImage(got[2], W - P - 160, P, 160, 40)
      g.fillStyle = '#3B2A6B'; g.textBaseline = 'middle'
      // 가운데 글자
      var date = FINAL_LABEL, time = MEET || '18:00'
      var title = IG.get('title') + ' 확정'
      var people = '참석 ' + N_GO + ' / ' + N_ALL
      var fit = function (s, weight, size, max) {
        do { g.font = weight + ' ' + size + 'px ' + FONT; size -= 2 } while (g.measureText(s).width > max && size > 20)
      }
      var colW = 560, cx = W / 2, cy = 300
      // 일정 확정 배지
      g.font = '700 22px ' + FONT
      var bw = g.measureText('일정 확정').width + 48, bh = 44, by = cy - 190
      g.fillStyle = '#FFE27A'; g.beginPath()
      if (g.roundRect) g.roundRect(cx - bw / 2, by, bw, bh, bh / 2); else g.rect(cx - bw / 2, by, bw, bh)
      g.fill(); g.lineWidth = 2; g.strokeStyle = '#3B2A6B'; g.stroke()
      g.fillStyle = '#3B2A6B'; g.textAlign = 'center'; g.fillText('일정 확정', cx, by + bh / 2 + 1)
      fit(date, '700', 64, colW); g.fillText(date, cx, cy - 92)
      fit(time, '700', 64, colW); g.fillText(time, cx, cy - 18)
      fit(title, '700', 34, colW); g.fillText(title, cx, cy + 58)
      fit(people, '500', 26, colW); g.fillText(people, cx, cy + 108)
      // 양옆 캐릭터 (h-44 = 176px)
      var drawChar = function (im, right) {
        if (!im) return
        var h = 176, w = im.width * h / im.height
        g.drawImage(im, right ? W - P - 8 - w : P + 8, cy - h / 2 - 10, w, h)
      }
      drawChar(got[0], false); drawChar(got[1], true)
      // 아래 줄
      g.fillStyle = '#3B2A6B'; g.fillRect(P, H - P - 44, W - 2 * P, 2)
      g.font = '500 22px ' + FONT; g.textAlign = 'left'
      g.fillText('캘린더에 바로 넣어줘!', P, H - P - 14)
      g.textAlign = 'right'; g.fillText('ieogallae.kr', W - P, H - P - 14)
      cardImg.src = cv.toDataURL('image/png')
      // 공유 파일은 누르는 순간 바로 쓸 수 있게 미리 만든다 (파일 이름은 영어로: 한글 이름은 일부 폰에서 공유가 막힌다)
      try {
        var bin = atob(cardImg.src.split(',')[1]), u8 = new Uint8Array(bin.length)
        for (var bi = 0; bi < bin.length; bi++) u8[bi] = bin.charCodeAt(bi)
        cardFile = new File([u8], 'ieogallae-card.png', { type: 'image/png' })
      } catch (e) {}
    })

    // 카톡 공유: 실제로 공유하지 않고, 주최자 폰 카톡 화면(D2-K)에서 카드와 메시지를 보낸다
    var shareBtn = $$('button', dlg).filter(function (b) { return /카톡 공유$/.test(text(b)) })[0]
    on(shareBtn, function () {
      var go = function () {
        try {
          if (cardImg.src) localStorage.setItem('ieogallae:final-card', cardImg.src)
          localStorage.setItem('ieogallae:final-line', FINAL_LABEL + ' ' + (MEET || '18:00'))
          localStorage.setItem('ieogallae:final-msg', (msgBox ? msgBox.value : '').trim())
        } catch (e) {}
        location.href = '/d2-k'
      }
      // 카드 그림이 아직이면 잠깐 기다렸다가
      var tries = 0
      var wait = function () { if (cardImg.src || tries++ > 15) go(); else setTimeout(wait, 100) }
      wait()
    })
    // 링크 복사: "복사됐습니다!" 알림
    var copyBtn = byText('링크 복사')
    var toast = function (msg) {
      var t = document.getElementById('ig-toast')
      if (!t) {
        t = document.createElement('div'); t.id = 'ig-toast'; t.setAttribute('role', 'status')
        t.className = 'font-body text-body-bold bg-surface text-on-surface border-2 border-border shadow-[2px_2px_0_#3B2A6B] px-gutter-lg py-gutter-md'
        t.style.cssText = 'position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:80;white-space:nowrap;transition:opacity .2s'
        document.body.appendChild(t)
      }
      t.textContent = msg; t.style.opacity = '1'
      clearTimeout(t.__t); t.__t = setTimeout(function () { t.style.opacity = '0' }, 1500)
    }
    on(copyBtn, function () {
      var ok = function () { toast('복사됐습니다!') }
      var bad = function () { if (legacyCopy(CONFIRM_URL)) ok(); else window.prompt('이 링크를 길게 눌러 복사해줘', CONFIRM_URL) }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(CONFIRM_URL).then(ok, bad)
      else bad()
    })
  }

  // ---------- D1 캘린더 추가 ----------
  if (id === 'd1') {
    // 버튼 글자: "폰 캘린더 (.ics)" → "폰 캘린더에 추가"
    var phoneBtn = byText('폰 캘린더 (.ics)')
    if (phoneBtn) { var pbs = phoneBtn.querySelector('span') || phoneBtn; pbs.textContent = '폰 캘린더에 추가' }
    // "주도자에게만" 점선 칸은 없애고, 확정 수정·확정 취소 버튼만 더 작게 남긴다
    var hostBox = $$('article').filter(function (a) { return /^주도자에게만/.test(text(a)) })[0]
    if (hostBox) {
      hostBox.className = 'w-full flex justify-center'
      var cap = hostBox.querySelector('span'); if (cap && text(cap) === '주도자에게만') cap.remove()
      var hg = hostBox.querySelector('.grid')
      if (hg) {
        hg.className = 'flex gap-gutter-sm'
        $$('button', hg).forEach(function (hb) {
          hb.className = 'min-h-[32px] px-gutter-md bg-surface border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] text-on-surface flex items-center justify-center'
          var hs = hb.querySelector('span'); if (hs) hs.className = 'font-caption text-caption-sm'
        })
      }
    }
    var TITLE = IG.get('title')
    var tm = (MEET || '18:00').split(':'), t0 = +tm[0], t1 = t0 + 3
    var hms = function (h, m) { return 'T' + String(h).padStart(2, '0') + String(m).padStart(2, '0') + '00' }
    var ymd = fy + String(fm).padStart(2, '0') + String(fd).padStart(2, '0')
    var S = ymd + hms(t0, +tm[1]), E = ymd + (t1 > 23 ? hms(23, 59) : hms(t1, +tm[1]))
    // .ics는 시간대 정의 없이도 어느 폰에서나 맞게 UTC로 적는다
    var utc = function (h, m) { var d = new Date(Date.UTC(fy, fm - 1, fd, h - 9, m)); return d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z' }
    var US = utc(t0, +tm[1]), UE = t1 > 23 ? utc(23, 59) : utc(t1, +tm[1])
    on(byText('구글 캘린더에 추가'), function () {
      window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(TITLE) +
        '&dates=' + S + '/' + E + '&ctz=Asia/Seoul', '_blank')
    })
    on(phoneBtn, function () {
      var ua = navigator.userAgent || ''
      var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      var android = /Android/i.test(ua)
      var kakao = /KAKAOTALK/i.test(ua)
      var icsUrl = location.origin + '/api/ics?title=' + encodeURIComponent(TITLE) + '&start=' + US + '&end=' + UE
      if (android) {
        // 갤럭시 등 안드로이드: 폰 기본 캘린더 앱(삼성 캘린더, 구글 캘린더)의 '일정 추가' 화면을 바로 연다
        //   캘린더 앱을 못 찾으면 구글 캘린더 웹으로
        var ms = function (u) { return Date.UTC(+u.slice(0, 4), +u.slice(4, 6) - 1, +u.slice(6, 8), +u.slice(9, 11), +u.slice(11, 13)) }
        var gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(TITLE) + '&dates=' + S + '/' + E + '&ctz=Asia/Seoul'
        location.href = 'intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/event;' +
          'S.title=' + encodeURIComponent(TITLE) + ';l.beginTime=' + ms(US) + ';l.endTime=' + ms(UE) + ';' +
          'S.browser_fallback_url=' + encodeURIComponent(gcal) + ';end'
        return
      }
      if (iOS) {
        // 아이폰: 일정 파일 주소를 Safari로 열면 '캘린더에 추가' 창이 뜬다
        var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|whale/i.test(ua)
        if (safari) { location.href = icsUrl; return }
        // 카톡 안 브라우저는 Safari로 넘겨서 연다
        if (kakao) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(icsUrl); return }
        // 크롬 등 다른 앱 안: Safari로 넘기고(iOS 17+), 안 되면 캘린더 앱 구독 창으로
        location.href = 'x-safari-' + icsUrl
        setTimeout(function () { if (!document.hidden) location.href = icsUrl.replace(/^https?:/, 'webcal:') }, 1200)
        return
      }
      // PC: 파일로 받으면 캘린더 앱으로 열린다
      var now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
      var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ieogallae//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
        'UID:ieogallae-' + ymd + '-' + Date.now() + '@ieogallae', 'DTSTAMP:' + now,
        'DTSTART:' + US, 'DTEND:' + UE,
        'SUMMARY:' + TITLE.replace(/([,;\\])/g, '\\$1'), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
      var a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
      a.download = 'ieogallae.ics'
      document.body.appendChild(a); a.click(); a.remove()
    })
  }
})()
