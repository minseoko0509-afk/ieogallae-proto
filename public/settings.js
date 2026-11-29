// 약속 만들기(A1~A3)에서 정한 값을 뒤 화면에 반영한다.
//   localStorage ieogallae:setup = { title, host, start, end, slot, deadline }
//   start/end/deadline은 'YYYY-MM-DD'
// Stitch 예시 글자(연말 방어회 모임, 민서, 12월 1일 ~ 31일, 저녁, 12월 10일 (목))를 정한 값으로 바꾼다.
// people.js, me.js 다음, interact.js 전에 실행된다. interact.js 등은 window.IG를 쓴다.
window.IG = (function () {
  var DEF = { title: '연말 방어회 모임', host: '민서', start: '2026-12-01', end: '2026-12-31', slot: '저녁', deadline: '2026-12-10' }
  var S = {}
  var saved = null
  try { saved = JSON.parse(localStorage.getItem('ieogallae:setup')) } catch (e) {}
  Object.keys(DEF).forEach(function (k) { S[k] = saved && saved[k] ? saved[k] : DEF[k] })
  var WK = '일월화수목금토'
  function date(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]) }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  function day(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WK[d.getDay()] + ')' }
  function range(a, b) {
    var x = date(a), y = date(b)
    var left = (x.getMonth() + 1) + '월 ' + x.getDate() + '일'
    if (+x === +y) return left
    return left + ' ~ ' + (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? '' : (y.getMonth() + 1) + '월 ') + y.getDate() + '일'
  }
  function set(k, v) {
    S[k] = v
    try { localStorage.setItem('ieogallae:setup', JSON.stringify(S)) } catch (e) {}
  }

  var id = document.body.getAttribute('data-screen')
  // 값을 정하는 화면(A1~A3)은 바꾸지 않는다
  if (['a1', 'a2', 'a3'].indexOf(id) < 0) {
    var pairs = []
    if (S.title !== DEF.title) pairs.push([DEF.title, S.title])
    if (S.host !== DEF.host) {
      // '민서가' → '도윤이' / '하나가' (받침에 따라)
      var c = S.host.charCodeAt(S.host.length - 1) - 0xac00
      pairs.push([DEF.host + '가', S.host + (c >= 0 && c < 11172 && c % 28 ? '이' : '가')])
      pairs.push([DEF.host, S.host])
    }
    if (S.deadline !== DEF.deadline) pairs.push([day(date(DEF.deadline)), day(date(S.deadline))])
    if (id === 'b1') {
      if (S.start !== DEF.start || S.end !== DEF.end) pairs.push([range(DEF.start, DEF.end), range(S.start, S.end)])
      if (S.slot !== DEF.slot) pairs.push([/^\s*저녁\s*$/, S.slot])
    }
    if (pairs.length) {
      var fix = function (s) {
        pairs.forEach(function (p) { s = typeof p[0] === 'string' ? s.split(p[0]).join(p[1]) : s.replace(p[0], p[1]) })
        return s
      }
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) { var t = n.parentNode && n.parentNode.nodeName; return t === 'SCRIPT' || t === 'STYLE' ? 2 : 1 },
      })
      var list = []
      while (w.nextNode()) list.push(w.currentNode)
      list.forEach(function (n) { var v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v })
      Array.prototype.forEach.call(document.querySelectorAll('[title], [alt], [aria-label]'), function (el) {
        ;['title', 'alt', 'aria-label'].forEach(function (a) {
          var v = el.getAttribute(a)
          if (v) { var f = fix(v); if (f !== v) el.setAttribute(a, f) }
        })
      })
      document.title = fix(document.title)
    }
  }
  return { get: function (k) { return S[k] }, set: set, DEF: DEF, date: date, iso: iso, day: day, range: range }
})()
