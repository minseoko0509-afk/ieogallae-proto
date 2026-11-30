// A1에서 정한 인원 수(N)를 뒤 화면에 반영한다.
// 화면마다 상황(몇 명이 답했는지)은 Stitch 예시와 같은 흐름으로 맞춘다.
//   70% 기준 need = ceil(N × 0.7)
//   B1~C1은 응답한 사람이 need-1명 (5명이면 3명, 6명이면 4명)
//   C0-K에서 마지막 친구가 답한 뒤(C1?open, C2부터 끝까지)는 need명 (6명이면 5명)
//   N이 6이면 의자·칩 배치는 Stitch 그대로 두고 숫자만 맞춘다
(function () {
  var id = document.body.getAttribute('data-screen')
  var N = 6
  try { N = +localStorage.getItem('ieogallae:n') || 6 } catch (e) {}
  var need = Math.ceil(N * 0.7)
  var NAMES = ['민서', '지안', '서윤', '하린', '지운', '수빈', '도윤', '예린', '시우', '하은', '준서', '채원', '유진', '현우', '소율']
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }

  // 화면의 글자 조각마다 fn을 적용
  function eachText(fn) {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode && n.parentNode.nodeName
        return p === 'SCRIPT' || p === 'STYLE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
      },
    })
    var list = []
    while (w.nextNode()) list.push(w.currentNode)
    list.forEach(function (n) { var v = fn(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v })
  }
  // "가능 5명 · 부분 1명 (19시 이후)" 같은 숫자가 응답한 사람 수를 넘지 않게
  function clampCounts(r) {
    eachText(function (s) {
      // "가능 22일"처럼 날짜 수(일)는 건드리지 않는다
      return s.replace(/가능 (\d+)(명?)(?![\d일])(?: · 부분 (\d+)(명?)((?: \([^)]*\))?))?/, function (m, a, u1, b, u2, tail) {
        a = Math.min(+a, r)
        var out = '가능 ' + a + u1
        if (b !== undefined) { b = Math.min(+b, r - a); if (b > 0) out += ' · 부분 ' + b + u2 + (tail || '') }
        return out
      })
    })
  }
  var low = need - 1 // 응답한 사람 수
  var high = need // C2부터는 70%를 넘긴 뒤 (6명이면 5명)

  // A4: 주최자가 "내 일정도 넣기"로 일정을 넣고 돌아왔으면 1명 응답 (nav.js ieogallae:host-cal)
  if (id === 'a4') {
    var hostIn = false
    try { hostIn = sessionStorage.getItem('ieogallae:host-cal') === 'done' } catch (e) {}
    eachText(function (s) { return s.replace(/(\d+)\/6 응답/, function (m, a) { return (hostIn ? 1 : a) + '/' + N + ' 응답' }) })
  }

  if (id === 'b1') {
    var r = low
    eachText(function (s) {
      return s.replace(/6명 중 2명 응답/, N + '명 중 ' + r + '명 응답')
        .replace(/70%까지 3명/, '70%까지 ' + (need - r) + '명')
    })
    var filled = $$('div[title]').filter(function (d) { return d.querySelector('img') && d.className.indexOf('rounded-full') >= 0 })
    var row = filled[0] && filled[0].parentElement
    if (row) {
      var empty = $$('div.border-dashed.rounded-full', row)[0].cloneNode(true)
      row.innerHTML = ''
      row.style.flexWrap = 'wrap'
      for (var i = 0; i < N; i++) row.appendChild(i < r ? filled[i % filled.length].cloneNode(true) : empty.cloneNode(true))
    }
  }

  if (id === 'b1-l') clampCounts(low)

  if (id === 'b6') {
    var r6 = low
    eachText(function (s) {
      return s.replace(/6명 중에 4명이 왔네/, N + '명 중에 ' + r6 + '명이 왔네')
        .replace(/(\d+)명만 더 오면/, (need - r6) + '명만 더 오면')
    })
    var box = $$('div[aria-label^="원형 책상과"]')[0]
    if (box && N !== 6) {
      box.setAttribute('aria-label', '원형 책상과 ' + N + '개 의자에 둘러앉은 친구들')
      var seats = $$(':scope > div', box)
      var sat = seats.filter(function (s) { return s.getAttribute('aria-label') !== '빈 자리' })
      var free = seats.filter(function (s) { return s.getAttribute('aria-label') === '빈 자리' })[0]
      seats.forEach(function (s) { s.remove() })
      var CX = 132, CY = 72, RX = 124, RY = 70 // 좌석 왼쪽 위 기준 타원 (상자 320×208, 좌석 56×64)
      var scale = N > 8 ? Math.max(0.62, 8 / N) : 1
      for (var k = 0; k < N; k++) {
        var a = -Math.PI / 2 + (2 * Math.PI * k) / N - Math.PI / N
        var x = CX + RX * Math.cos(a), y = CY + RY * Math.sin(a)
        var seat = (k < r6 ? sat[k % sat.length] : free).cloneNode(true)
        seat.className = 'absolute w-14 h-16'
        seat.style.left = x + 'px'; seat.style.top = y + 'px'
        seat.style.zIndex = y < 40 ? 10 : y < 100 ? 20 : 30
        if (scale !== 1) seat.style.transform = 'scale(' + scale + ')'
        var tag = seat.querySelector('.b6-nametag')
        if (tag) tag.textContent = NAMES[k] // 누르면 이름표: interact.js
        box.appendChild(seat)
      }
    }
  }

  // C0-K 카톡 링크로 다시 들어오면(/c1?open) 마지막 친구까지 답해 70%를 넘긴 상태
  var OPEN = id === 'c1' && /[?&]open\b/.test(location.search)
  if (OPEN) low = need
  if (id === 'c1') {
    eachText(function (s) { return s.replace(/응답 4 \/ 6/, '응답 ' + low + ' / ' + N) })
    var chips = $$('[aria-label="응답한 친구"]')[0]
    if (chips && (N !== 6 || OPEN)) {
      var tpl = $$(':scope > span', chips)
      chips.innerHTML = ''
      for (var c = 0; c < low; c++) {
        var chip = tpl[c % tpl.length].cloneNode(true)
        chip.lastChild.nodeValue = NAMES[c]
        chips.appendChild(chip)
      }
    }
    clampCounts(low)
    // 진행 바 채우기
    var fill = $$('div.bg-pink.h-full')[0]
    if (fill) { fill.classList.remove('w-2/3'); fill.style.width = (low / N * 100) + '%' }
  }

  if (id === 'c2' || id === 'c2-s') {
    var missing = NAMES.slice(high, N)
    eachText(function (s) {
      return s.replace(/응답 5 \/ 6/, '응답 ' + high + ' / ' + N)
        .replace(/미응답: 수빈/, '미응답자: ' + missing.length + '명')
    })
    clampCounts(high)
  }
  if (id === 'c2-s' && high < 5) {
    // 시트 안 이름 목록: 가능 4명(민서·지안·서윤·하린) + 부분 1명(지운)
    var avail = Math.min(4, high), part = Math.min(1, high - avail)
    eachText(function (s) { return s.replace(/부분 가능 1/, '부분 가능 ' + part) })
    // 이름 칩(안에 작은 그림 + 이름)을 찾는다: 자기 글자가 이름이고, 같은 글자를 가진 자식 요소가 없는 것
    function chip(test) {
      return $$('span, div, li').filter(function (el) {
        var t = el.textContent.trim()
        if (!test(t)) return false
        return !Array.prototype.some.call(el.children, function (k) { return k.textContent.trim() === t })
      })
    }
    chip(function (t) { return NAMES.indexOf(t) >= 0 }).forEach(function (el, i) { if (i >= avail) el.style.display = 'none' })
    if (!part) chip(function (t) { return /^지운 · /.test(t) }).forEach(function (el) { el.style.display = 'none' })
  }

  if (id === 'c3') {
    clampCounts(high)
    // 경고 모달: 아직 안 답한 사람 이름
    var miss = NAMES.slice(high, N)
    var josa = function (w) { var c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? '이' : '가') }
    eachText(function (s) {
      return s.replace(/아직 수빈이 답 안 했어\. 그래도 확정할까\?/, miss.length
        ? '아직 ' + josa(miss.join(', ')) + ' 답 안 했어. 그래도 확정할까?'
        : '모두 답했어. 이 날짜로 확정할까?')
    })
  }
  // C3-D 마감 경고: C2와 같은 응답 수(high)
  if (id === 'c3-d') eachText(function (s) {
    return s.replace(/응답 4 \/ 6/, '응답 ' + high + ' / ' + N)
      .replace(/마감됐는데 4명만 답했어\./, high < N ? '마감됐는데 ' + high + '명만 답했어.' : '마감됐는데 모두 답했어.')
  })
  if (id === 'd1') eachText(function (s) { return s.replace(/참석 5 \/ 6/, '참석 ' + high + ' / ' + N) })
})()
