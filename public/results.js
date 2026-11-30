// 잠정 결과(C2), 날짜 상세 시트(C2-S), 확정(C3, D1, D2, OG-2)
// - 내 응답: B5에서 저장한 날짜별 상태 (localStorage ieogallae:b5)
// - 다른 친구 응답: 프로토타입이라 날짜마다 고정된 값으로 만든다 (새로고침해도 같다)
// - Top3: 내가 O(가능)나 세모(부분 가능)로 표시한 날 중 A2 날짜 범위 안에서 가장 많이 되는 날 3개
// - 고른 날짜: localStorage ieogallae:final = 'YYYY-MM-DD' (C2-S "이 날짜로 확정", C3 라디오)
// B5 응답이 없으면 Stitch 예시 화면을 그대로 둔다.
window.RES = (function () {
  var id = document.body.getAttribute('data-screen')
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  function text(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim() }
  var mine = null
  try { mine = JSON.parse(localStorage.getItem('ieogallae:b5')) } catch (e) {}
  if (!mine || !mine.days || !mine.key) return { top: null }

  var Y = +mine.key.slice(0, 4), M = +mine.key.slice(5)
  var WK = '일월화수목금토'
  function label(d) { return M + '월 ' + d + '일 (' + WK[new Date(Y, M - 1, d).getDay()] + ')' }
  function iso(d) { return Y + '-' + String(M).padStart(2, '0') + '-' + String(d).padStart(2, '0') }

  // 응답한 사람들 (people.js와 같은 규칙: 70% 넘은 뒤 N-1명, 최소 70%)
  var N = 6
  try { N = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
  var high = Math.ceil(N * 0.7) // 응답한 사람 수: C2부터는 70%를 넘긴 뒤라 people.js와 같이 need명 (6명이면 5명, 7명이면 5명)
  var NAMES = ['민서', '지안', '서윤', '하린', '지운', '수빈', '도윤', '예린', '시우', '하은', '준서', '채원', '유진', '현우', '소율']
  var host = window.IG ? IG.get('host') : '민서'
  var myName = '지안', myChar = 'cat'
  try { myName = sessionStorage.getItem('ieogallae:name') || '지안'; myChar = localStorage.getItem('ieogallae:char') || 'cat' } catch (e) {}
  var others = ['penguin', 'rabbit', 'duck', 'seal', 'sheep', 'cat'].filter(function (c) { return c !== myChar })
  var people = []
  for (var i = 0; i < high; i++) {
    if (i === 0) people.push({ name: host, ch: 'bbiru' })
    else if (i === 1) people.push({ name: myName, ch: myChar, me: true })
    else people.push({ name: NAMES[i], ch: others[(i - 2) % others.length] })
  }
  // 날짜·사람마다 고정된 값 (0~1)
  function rnd(d, k) { var x = Math.sin(d * 97.13 + k * 13.7 + M * 3.1) * 43758.5453; return x - Math.floor(x) }
  function hm(h) { return Math.floor(h) + '시' + (h % 1 ? ' 30분' : '') }
  function hours(f, t) { return t >= 24 ? hm(f) + ' 이후' : hm(f) + '~' + hm(t) }
  function dayResult(d) {
    var r = { d: d, ok: [], part: [], no: [] }
    people.forEach(function (p, k) {
      if (p.me) {
        var s = mine.days[d] || { st: 'ok' }
        if (s.st === 'ok') r.ok.push(p)
        else if (s.st === 'part') r.part.push({ name: p.name, ch: p.ch, time: hours(s.from, s.to), from: s.from, to: s.to })
        else r.no.push(p)
        return
      }
      var v = rnd(d, k)
      if (v < 0.45) r.ok.push(p)
      else if (v < 0.78) { var f0 = 18 + Math.floor(rnd(d, k + 50) * 3); r.part.push({ name: p.name, ch: p.ch, time: hours(f0, 24), from: f0, to: 24 }) }
      else r.no.push(p)
    })
    r.score = r.ok.length * 2 + r.part.length
    return r
  }
  // 후보: 내가 O·세모인 날, A2 날짜 범위 안 (범위와 안 겹치면 그 달 전체)
  var days = new Date(Y, M, 0).getDate(), cand = []
  var lo = 1, hi = days
  if (window.IG) {
    var s = IG.date(IG.get('start')), e = IG.date(IG.get('end'))
    var a = new Date(Y, M - 1, 1), b = new Date(Y, M - 1, days)
    if (s <= b && e >= a) { lo = s < a ? 1 : s.getDate(); hi = e > b ? days : e.getDate() }
  }
  for (var d = lo; d <= hi; d++) {
    var st = (mine.days[d] || {}).st
    if (st === 'ok' || st === 'part') cand.push(dayResult(d))
  }
  // 내가 O인 날을 먼저 (1위는 응답자 모두 되는 날이어야 하니까)
  var myOk = function (r) { return (mine.days[r.d] || { st: 'ok' }).st === 'ok' ? 1 : 0 }
  cand.sort(function (x, y) { return myOk(y) - myOk(x) || y.score - x.score || y.ok.length - x.ok.length || x.d - y.d })
  var top = cand.slice(0, 3)
  if (!top.length) return { top: null }
  // 순위별 가능 인원: 1위 = 응답자 전원, 2위 = 응답자-1, 3위 = 응답자-2 (안 되는 사람은 뒤에서부터, 나는 B5 응답 그대로)
  top.forEach(function (r, k) {
    var meP = people.filter(function (p) { return p.me })[0]
    var meSt = meP ? (mine.days[r.d] || { st: 'ok' }) : null
    var rest = people.filter(function (p) { return !p.me })
    var nOk = Math.max(0, people.length - k - (meSt && meSt.st !== 'ok' ? 1 : 0))
    r.ok = []; r.part = []; r.no = []
    if (meSt && meSt.st === 'ok') { r.ok.push(meP); nOk-- }
    else if (meSt) r.part.push({ name: meP.name, ch: meP.ch, time: hours(meSt.from, meSt.to), from: meSt.from, to: meSt.to })
    rest.forEach(function (p, i) { (i < nOk ? r.ok : r.no).push(p) })
    r.ok.sort(function (a, b) { return people.indexOf(a) - people.indexOf(b) })
  })
  function count(r) { return r.part.length ? '가능 ' + r.ok.length + ' · 부분 ' + r.part.length : '가능 ' + r.ok.length + '명' }
  var final = null
  try { final = localStorage.getItem('ieogallae:final') } catch (e) {}
  var finalR = top.filter(function (r) { return iso(r.d) === final })[0] || top[0]
  function setFinal(r) {
    finalR = r
    try { localStorage.setItem('ieogallae:final', iso(r.d)) } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('ig:final', { detail: r })) } catch (e) {}
  }
  if (id === 'c2') setFinal(top[0]) // 잠정 결과를 다시 보면 1위가 기본

  // Stitch 예시 날짜 → 결과 날짜
  var SAMPLE = ['12월 20일 (일)', '12월 19일 (토)', '12월 26일 (토)']
  function swapText(map) {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), list = []
    while (w.nextNode()) list.push(w.currentNode)
    list.forEach(function (n) {
      var v = n.nodeValue
      map.forEach(function (m) { v = v.split(m[0]).join(m[1]) })
      if (v !== n.nodeValue) n.nodeValue = v
    })
  }

  // ---------- C2 ----------
  if (id === 'c2') {
    var title = $$('span').filter(function (x) { return /^\d{4}년 \d{1,2}월$/.test(text(x)) })[0]
    if (title) title.textContent = Y + '년 ' + M + '월'
    var grid = $$('section[data-component-id="card-calendar"] .grid-cols-7')[0]
    var rankCell = {}
    $$(':scope > div', grid).forEach(function (c) {
      var m = /([123])위/.exec(text(c))
      if (m) rankCell[m[1]] = c.cloneNode(true)
    })
    var heads = $$(':scope > span', grid).filter(function (x) { return text(x) })
    var plain = 'flex items-center justify-center font-caption text-caption-sm tabular-nums'
    var first = new Date(Y, M - 1, 1).getDay()
    var rankOf = {}
    top.forEach(function (r, k) { rankOf[r.d] = k + 1 })
    grid.innerHTML = ''
    heads.forEach(function (h) { grid.appendChild(h) })
    for (var e2 = 0; e2 < first; e2++) grid.appendChild(document.createElement('span'))
    for (var d2 = 1; d2 <= days; d2++) {
      var rowStart = d2 - ((first + d2 - 1) % 7), tall = false
      for (var q = rowStart; q < rowStart + 7; q++) if (rankOf[q]) tall = true
      var c
      if (rankOf[d2]) {
        c = rankCell[rankOf[d2]].cloneNode(true)
        c.firstElementChild.textContent = d2
        c.style.cursor = 'pointer'
        c.addEventListener('click', openSheet.bind(null, rankOf[d2] - 1))
      } else {
        c = document.createElement('div')
        c.className = (tall ? 'h-10 ' : 'h-9 ') + plain
        c.textContent = d2
      }
      grid.appendChild(c)
    }
    // Top3 칸
    var rows = $$('section[aria-label="Top 3 일정"] > div')
    rows.forEach(function (row, k) {
      var r = top[k]
      if (!r) { row.style.display = 'none'; return }
      var spans = $$('span', row)
      var date = spans.filter(function (x) { return /\d+월 \d+일/.test(text(x)) })[0]
      if (date) date.textContent = label(r.d)
      var cnt = spans.filter(function (x) { return /^가능/.test(text(x)) })[0]
      if (cnt) cnt.textContent = count(r)
      row.style.cursor = 'pointer'
      row.setAttribute('role', 'button')
      row.addEventListener('click', openSheet.bind(null, k))
    })
  }

  // ---------- C2-S 시트 (C2 위에 띄운다) ----------
  var sheet = null
  function buildSheet(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html')
    var ov = document.importNode(doc.querySelector('div.absolute.inset-0'), true)
    ov.classList.remove('absolute'); ov.classList.add('fixed', 'z-50', 'max-w-[390px]', 'mx-auto')
    ov.firstElementChild.style.visibility = 'hidden' // C2-S 라벨
    var sec = ov.querySelector('section')
    sec.classList.add('max-h-[88vh]', 'overflow-y-auto')
    var groups = $$(':scope > div.flex-col', sec)
    var okChip = groups[0].querySelector('.flex-wrap > span').cloneNode(true)
    var partChip = groups[1].querySelector('.flex-wrap > span').cloneNode(true)
    var S = {
      ov: ov, sec: sec,
      badge: sec.querySelector('h2').previousElementSibling, h2: sec.querySelector('h2'),
      groups: groups, okChip: okChip, partChip: partChip,
    }
    // 불가 칸: 이름 칩 자리 만들기 ("없음" 글자는 0명일 때만)
    var noWrap = document.createElement('div')
    noWrap.className = 'flex flex-wrap gap-gutter-sm'
    groups[2].appendChild(noWrap)
    S.noNone = groups[2].children[1]
    // 가능·부분 가능도 0명이면 '없음'
    S.none = [0, 1].map(function (k) { var n = S.noNone.cloneNode(true); groups[k].appendChild(n); return n })
    S.noWrap = noWrap
    var btn = $$('button', sec).filter(function (x) { return text(x) === '이 날짜로 확정' })[0]
    btn.addEventListener('click', function () { setFinal(S.r); location.href = '/c3' })
    ov.addEventListener('click', function (e) { if (!sec.contains(e.target)) close() })
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() })
    function close() { ov.style.display = 'none'; document.body.style.overflow = '' }
    ov.style.display = 'none'
    document.body.appendChild(ov)
    return S
  }
  function chip(tpl, p, extra) {
    var c = tpl.cloneNode(true)
    var im = c.querySelector('img')
    if (im) { im.src = '/chars/' + p.ch + '.png'; im.alt = '' }
    c.lastChild.nodeValue = p.name + (extra ? ' · ' + extra : '')
    return c
  }
  function openSheet(k) {
    var r = top[k]
    var ready = sheet ? Promise.resolve(sheet) : fetch('/c2-s').then(function (x) { return x.text() }).then(function (h) { return (sheet = buildSheet(h)) })
    ready.then(function (S) {
      S.r = r
      S.badge.textContent = (k + 1) + '위'
      S.h2.textContent = label(r.d)
      var g = S.groups
      g[0].firstElementChild.textContent = '가능 ' + r.ok.length
      var w0 = g[0].querySelector('.flex-wrap'); w0.innerHTML = ''
      r.ok.forEach(function (p) { w0.appendChild(chip(S.okChip, p)) })
      w0.style.display = r.ok.length ? '' : 'none'; S.none[0].style.display = r.ok.length ? 'none' : ''
      g[1].firstElementChild.textContent = '부분 가능 ' + r.part.length
      var w1 = g[1].querySelector('.flex-wrap'); w1.innerHTML = ''
      r.part.forEach(function (p) { w1.appendChild(chip(S.partChip, p, p.time)) })
      w1.style.display = r.part.length ? '' : 'none'; S.none[1].style.display = r.part.length ? 'none' : ''
      g[2].firstElementChild.textContent = '불가 ' + r.no.length
      S.noWrap.innerHTML = ''
      r.no.forEach(function (p) { S.noWrap.appendChild(chip(S.okChip, p)) })
      S.noNone.style.display = r.no.length ? 'none' : ''
      S.noWrap.style.display = r.no.length ? '' : 'none'
      S.ov.style.display = ''
      document.body.style.overflow = 'hidden'
    })
  }

  // ---------- C3: Top3와 고른 날짜 ----------
  if (id === 'c3') {
    var radios = $$('input[name="c3-date"]')
    radios.forEach(function (rd, k) {
      var row = rd.closest('label') || rd.parentElement
      var r = top[k]
      if (!r) { row.style.display = 'none'; return }
      var spans = $$('span', row)
      var date = spans.filter(function (x) { return /\d+월 \d+일/.test(text(x)) })[0]
      if (date) date.textContent = label(r.d)
      var cnt = spans.filter(function (x) { return /^가능/.test(text(x)) })[0]
      if (cnt) cnt.textContent = count(r)
      rd.addEventListener('change', function () { if (rd.checked) setFinal(r) })
    })
    var fk = top.indexOf(finalR)
    if (radios[fk] && !radios[fk].checked) radios[fk].click()
  }
  // ---------- 확정 뒤 화면: 고른 날짜 ----------
  if (['d1', 'd2', 'og-2'].indexOf(id) >= 0) swapText([[SAMPLE[0], label(finalR.d)]])
  if (id === 'c2-s') swapText(SAMPLE.map(function (s, k) { return [s, top[k] ? label(top[k].d) : s] }))

  return { top: top, final: function () { return { y: Y, m: M, d: finalR.d } }, finalDay: function () { return finalR } }
})()
