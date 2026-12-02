// UT 모드: /ut에서 시작하면 켜진다. 평소 프로토타입에는 아무것도 하지 않는다.
// - 과제 지시 카드(T1 → T2 → T3)를 띄우고, 과제 중에는 오른쪽 가장자리에 작은 'T1' 탭만 보인다
// - 과제마다 걸린 시간, 지나간 화면과 머문 시간, 탭 수, 반응 없는 곳을 누른 수(헛탭), 뒤로 가기 수를 남긴다
// - 끝 조건: T1 = A4-K에서 초대장 전송, T2 = B6 제출 화면, T3 = D2-K에서 확정 카드 전송
// - 기록은 이 브라우저 localStorage에만 남는다 (ieogallae:ut = 진행 중, ieogallae:ut-all = 끝난 참가자들)
window.UT = (function () {
  var KEY = 'ieogallae:ut', ALL = 'ieogallae:ut-all'
  var SCENE = '연말에 친구 6명이랑 방어회를 먹으러 가려고 해요.'
  var TASKS = [
    { id: 'T1', name: '약속 만들기', who: '주최자', start: 'a0',
      text: "당신은 모임 주최자입니다. '연말 방어회 모임' 이름으로 12월 중에 6명이 모이는 저녁 약속 잡기 링크를 만들어, 단톡방에 공유해 주세요." },
    { id: 'T2', name: '캡처로 응답', who: '초대받은 친구', start: 'b0',
      text: '이번엔 초대받은 친구의 관점입니다. 받은 초대장 링크에 접속해서 내 일정을 넣어주세요. 직접 본인의 12월 캘린더 사진을 캡처해 첨부하고, 분석하는 기능을 사용해주세요.' },
    { id: 'T3', name: '확정·공유', who: '주최자', start: 'c1',
      text: '다시 당신은 주최자입니다. 친구들 응답이 모였으니 응답 현황을 보고, 가장 많은 사람이 가능한 날짜로 확정해주세요. 확정 후, 구글 캘린더 혹은 폰 캘린더에 일정을 등록하고, 최종 일정을 단톡방에 공유해주세요.' },
  ]
  // 기록을 받을 구글 시트 웹 앱 주소 (scripts/ut-sheet.gs). 비어 있으면 시트로 보내지 않는다
  var SHEET = 'https://script.google.com/macros/s/AKfycbzAaDOqvT5ixal5NEJCk5A0R5W8qsJjwZ0Hjn_kra7vC1BkTkMfrqXWQu6SYjy_xpm0/exec'
  var SEQ_Q = '이 과제는 얼마나 쉬웠나요?'
  var RESULTS = ['성공', '도움 받고 성공', '실패']

  function load(k) { try { return JSON.parse(localStorage.getItem(k || KEY)) } catch (e) { return null } }
  function save(v, k) { try { localStorage.setItem(k || KEY, JSON.stringify(v)) } catch (e) {} }
  function label(s) { return String(s || '').toUpperCase() }

  // 프로토타입이 남긴 값(입력, 캡처, 응답)을 지워 매번 처음 상태로 시작한다. UT 기록은 남긴다.
  function resetPrototype() {
    try {
      Object.keys(localStorage).forEach(function (k) { if (/^ieogallae:/.test(k) && k !== KEY && k !== ALL) localStorage.removeItem(k) })
    } catch (e) {}
    try { sessionStorage.clear() } catch (e) {}
    try { indexedDB.deleteDatabase('ieogallae') } catch (e) {}
  }

  // 한 과제의 정리: 시간, 화면별 머문 시간, 막힌 화면
  function summary(t) {
    var out = { sec: null, path: [], stuck: [] }
    if (!t || !t.t0) return out
    var end = t.t1 || Date.now()
    out.sec = Math.round((end - t.t0) / 1000)
    var dwell = {}
    ;(t.screens || []).forEach(function (v, i, a) {
      var next = a[i + 1] ? a[i + 1].t : end
      dwell[v.s] = (dwell[v.s] || 0) + Math.max(0, next - v.t)
      if (!i || a[i - 1].s !== v.s) out.path.push(label(v.s))
    })
    Object.keys(dwell).forEach(function (s) {
      var sec = Math.round(dwell[s] / 1000), dead = (t.deadBy || {})[s] || 0
      if (sec >= 30 || dead >= 3) out.stuck.push(label(s) + '(' + sec + '초' + (dead ? ', 헛탭 ' + dead : '') + ')')
    })
    return out
  }

  // H3: B5에서 분석 결과와 달라진 날짜 (상태가 바뀌었거나, 세모 날짜의 시간이 바뀐 것)
  function b5Changes() {
    var b5; try { b5 = JSON.parse(localStorage.getItem('ieogallae:b5')) } catch (e) {}
    if (!b5 || !b5.orig || !b5.days) return null
    var days = []
    Object.keys(b5.days).forEach(function (d) {
      var a = b5.orig[d] || {}, b = b5.days[d] || {}
      if (a.st !== b.st || (b.st === 'part' && (a.from !== b.from || a.to !== b.to))) days.push(+d)
    })
    return days.sort(function (x, y) { return x - y })
  }
  // B5에서 "?" 배지(확인 필요)가 떴던 날짜
  function b5Unsure() {
    var b5; try { b5 = JSON.parse(localStorage.getItem('ieogallae:b5')) } catch (e) {}
    if (!b5 || !b5.orig) return null
    return Object.keys(b5.orig).filter(function (d) { return b5.orig[d] && b5.orig[d].chk }).map(Number).sort(function (x, y) { return x - y })
  }

  function sheetRows(sessions) {
    // 15번째 칸은 기록 ID (시트에서 겹침 막기용). 확인 필요 칸은 그 뒤에 붙인다 (Apps Script는 그대로)
    var head = ['참가자', '과제', '결과', '시간(초)', 'SEQ', '막힌 화면', '메모', '탭 수', '헛탭 수', '뒤로 가기', '화면 순서', '시작 시각', 'B5 고친 날짜 수', '고친 날짜',
      '기록 ID', '확인 필요 날짜 수', '확인 필요 중 고친 수']
    var rows = [head]
    sessions.forEach(function (S) {
      TASKS.forEach(function (T) {
        var t = (S.tasks || {})[T.id] || {}, m = summary(t)
        rows.push([S.pid, T.id, t.result || (t.t0 ? '' : '안 함'), m.sec == null ? '' : m.sec, t.seq || '', m.stuck.join(' / '), t.memo || '',
          t.taps || 0, t.dead || 0, t.back || 0, m.path.join(' > '), t.t0 ? new Date(t.t0).toLocaleString('ko-KR') : '',
          t.fixed ? t.fixed.length : '', t.fixed ? t.fixed.map(function (d) { return d + '일' }).join(', ') : '',
          S.pid + '-' + (S.startedAt || ''),
          t.unsure ? t.unsure.length : '', t.unsure && t.fixed ? t.unsure.filter(function (d) { return t.fixed.indexOf(d) >= 0 }).length : ''])
      })
    })
    return rows
  }
  // 구글 시트로 보내기: 끝난 참가자 중 아직 안 보낸 것만. 같은 기록 ID는 시트에서 한 번만 들어간다
  function sendSheet(done) {
    var all = load(ALL) || []
    var todo = all.filter(function (S) { return !S.sent })
    if (!SHEET || !todo.length) return done && done(SHEET ? 'none' : 'off')
    var rows = sheetRows(todo).slice(1)
    fetch(SHEET, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ rows: rows }) })
      .then(function () {
        var now = load(ALL) || []
        now.forEach(function (S) { if (todo.some(function (x) { return x.pid === S.pid && x.startedAt === S.startedAt })) S.sent = Date.now() })
        save(now, ALL); done && done('ok')
      })
      .catch(function () { done && done('fail') })
  }

  var api = { KEY: KEY, ALL: ALL, TASKS: TASKS, SCENE: SCENE, load: load, save: save, resetPrototype: resetPrototype, summary: summary, sheetRows: sheetRows, sendSheet: sendSheet, hasSheet: function () { return !!SHEET }, label: label }

  var id = document.body.getAttribute('data-screen')
  var S = load()
  if (id === 'ut' || !S || S.phase === 'done' || S.cur == null) return api

  // ---------- 화면 위 UT 요소 ----------
  var css = document.createElement('style')
  css.textContent =
    '.ut-ov{position:fixed;inset:0;z-index:9999;background:rgba(43,30,82,.88);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;font-family:"Noto Sans KR",sans-serif}' +
    '.ut-card{width:100%;max-width:358px;background:#F4EEFF;color:#3B2A6B;border:3px solid #3B2A6B;box-shadow:6px 6px 0 #FF5FA2;padding:22px 18px 18px;box-sizing:border-box;max-height:92vh;overflow:auto}' +
    '.ut-tag{display:inline-block;font-size:12px;font-weight:700;letter-spacing:1px;background:#FFE27A;border:2px solid #3B2A6B;padding:2px 8px}' +
    '.ut-card h2{margin:12px 0 6px;font-size:22px;line-height:30px}' +
    '.ut-card p{margin:0 0 10px;font-size:15px;line-height:24px;word-break:keep-all}' +
    '.ut-scene{background:#fff;border:2px dashed #7B5CD6;padding:8px 10px;font-size:14px!important}' +
    '.ut-btn{display:block;width:100%;min-height:48px;margin-top:10px;border:2px solid #3B2A6B;background:#7B5CD6;color:#fff;font:700 16px "Noto Sans KR",sans-serif;box-shadow:3px 3px 0 #3B2A6B;cursor:pointer}' +
    '.ut-btn.sub{background:#fff;color:#3B2A6B}' +
    '.ut-row{display:flex;gap:6px;margin-top:8px}' +
    '.ut-row button{flex:1;min-height:44px;border:2px solid #3B2A6B;background:#fff;color:#3B2A6B;font:700 15px "Noto Sans KR",sans-serif;cursor:pointer;padding:0}' +
    '.ut-row button.on{background:#7B5CD6;color:#fff}' +
    '.ut-ends{display:flex;justify-content:space-between;font-size:12px;color:#6B5B95;margin-top:4px}' +
    '.ut-sep{border-top:2px dashed #b9aee0;margin:16px 0 10px;padding-top:10px;font-size:12px;color:#6B5B95}' +
    '.ut-card textarea{width:100%;box-sizing:border-box;min-height:56px;border:2px solid #3B2A6B;font:14px "Noto Sans KR",sans-serif;padding:6px;margin-top:6px}' +
    '.ut-tab{position:fixed;right:0;top:42%;z-index:9998;background:#FFE27A;color:#3B2A6B;border:2px solid #3B2A6B;border-right:0;font:700 12px "Noto Sans KR",sans-serif;padding:8px 5px;writing-mode:vertical-rl;box-shadow:-2px 2px 0 #3B2A6B;cursor:pointer;opacity:.92}'
  document.head.appendChild(css)

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  function task() { return TASKS[S.cur] }
  function rec() { var T = task(); S.tasks = S.tasks || {}; return (S.tasks[T.id] = S.tasks[T.id] || {}) }
  var ov = null
  function closeOv() { if (ov) { ov.remove(); ov = null } }
  function show(html) {
    closeOv()
    ov = el('<div class="ut-ov" data-ut="1"><div class="ut-card">' + html + '</div></div>')
    // UT 카드를 누른 것이 뒤 화면(아무 데나 누르면 넘어가는 화면)으로 전달되지 않게
    ov.addEventListener('click', function (e) { e.stopPropagation() })
    document.body.appendChild(ov)
    return ov
  }

  // 과제 지시 카드
  function intro() {
    var T = task()
    var o = show('<span class="ut-tag">과제 ' + (S.cur + 1) + ' / ' + TASKS.length + ' · ' + T.id + '</span>' +
      '<h2>' + esc(T.name) + '</h2>' +
      (S.cur === 0 ? '<p class="ut-scene">' + esc(SCENE) + '</p>' : '') +
      '<p>' + esc(T.text) + '</p>' +
      '<p style="font-size:13px;color:#6B5B95">다 됐다고 생각되면 "끝"이라고 말해 주세요.</p>' +
      '<button type="button" class="ut-btn">시작하기</button>')
    o.querySelector('.ut-btn').addEventListener('click', function () {
      var r = rec()
      r.t0 = Date.now(); r.screens = []; r.taps = 0; r.dead = 0; r.back = 0; r.deadBy = {}
      S.phase = 'run'; save(S)
      if (id === T.start) { closeOv(); visit(); tab() } else location.href = '/' + T.start
    })
  }

  // 과제 중: 오른쪽 탭을 누르면 지시를 다시 보고, 진행자가 끝·포기를 누를 수 있다
  function tab() {
    if (document.querySelector('.ut-tab')) return
    var b = el('<button type="button" class="ut-tab" data-ut="1">' + task().id + ' 지시</button>')
    document.body.appendChild(b)
    b.addEventListener('click', function (e) {
      e.stopPropagation()
      var T = task()
      var o = show('<span class="ut-tag">' + T.id + ' · ' + esc(T.name) + '</span>' +
        '<p style="margin-top:12px">' + esc(T.text) + '</p>' +
        '<button type="button" class="ut-btn sub" data-a="close">계속하기</button>' +
        '<div class="ut-sep">진행자용</div>' +
        '<div class="ut-row"><button type="button" data-a="end">끝났어요</button><button type="button" data-a="give">포기</button></div>')
      o.addEventListener('click', function (e) {
        var a = e.target.getAttribute && e.target.getAttribute('data-a')
        if (a === 'close') closeOv()
        if (a === 'end') finish('성공')
        if (a === 'give') finish('실패')
      })
    })
  }

  // 화면 기록
  function visit() {
    var r = rec()
    r.screens = r.screens || []
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}
    if (nav.type === 'back_forward' && r.screens.length) r.back = (r.back || 0) + 1
    if (nav.type === 'reload' && r.screens.length && r.screens[r.screens.length - 1].s === id) { save(S); return }
    r.screens.push({ s: id, t: Date.now() })
    save(S)
  }
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return
    S = load(); if (!S || S.phase !== 'run') return
    var r = rec(); r.back = (r.back || 0) + 1; r.screens.push({ s: id, t: Date.now() }); save(S)
  })

  // 탭·헛탭: 버튼·링크·입력칸이나 누를 수 있게 만든 곳(손가락 커서)이 아니면 헛탭
  var TAP_ANY = ['s0', 'a0', 'b0', 'c0']
  function interactive(t) {
    if (TAP_ANY.indexOf(id) >= 0) return true
    for (var n = t; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL)$/.test(n.tagName)) return true
      var role = n.getAttribute('role')
      if (role && /button|link|radio|checkbox|tab|option/.test(role)) return true
      if (getComputedStyle(n).cursor === 'pointer') return true
    }
    return false
  }
  document.addEventListener('click', function (e) {
    if (!S || S.phase !== 'run') return
    if (e.target.closest && e.target.closest('[data-ut]')) return
    var r = rec()
    r.taps = (r.taps || 0) + 1
    if (!interactive(e.target)) { r.dead = (r.dead || 0) + 1; r.deadBy = r.deadBy || {}; r.deadBy[id] = (r.deadBy[id] || 0) + 1 }
    save(S)
  }, true)

  // 과제 끝 → SEQ와 진행자 판단
  function finish(result) {
    S = load() || S
    if (S.phase !== 'run') return
    var r = rec()
    r.t1 = Date.now(); r.result = result
    if (task().id === 'T2') { var fx = b5Changes(); if (fx) r.fixed = fx; var un = b5Unsure(); if (un) r.unsure = un }
    S.phase = 'seq'; save(S)
    var b = document.querySelector('.ut-tab'); if (b) b.remove()
    seq()
  }
  function seq() {
    var T = task(), r = rec()
    var nums = ''
    for (var i = 1; i <= 7; i++) nums += '<button type="button" data-seq="' + i + '"' + (r.seq === i ? ' class="on"' : '') + '>' + i + '</button>'
    var res = RESULTS.map(function (x) { return '<button type="button" data-res="' + x + '"' + (r.result === x ? ' class="on"' : '') + '>' + x + '</button>' }).join('')
    var last = S.cur === TASKS.length - 1
    var o = show('<span class="ut-tag">' + T.id + ' 끝</span>' +
      '<h2>' + SEQ_Q + '</h2>' +
      '<div class="ut-row">' + nums + '</div><div class="ut-ends"><span>매우 어려움</span><span>매우 쉬움</span></div>' +
      '<div class="ut-sep">진행자용 · 과제 결과</div>' +
      '<div class="ut-row" style="flex-wrap:wrap">' + res + '</div>' +
      '<textarea placeholder="메모 (막힌 곳, 한 말)">' + esc(r.memo || '') + '</textarea>' +
      '<button type="button" class="ut-btn" data-a="next"' + (r.seq ? '' : ' disabled style="opacity:.5"') + '>' + (last ? '결과 보기 ▶' : '다음 과제 ▶') + '</button>')
    var nextB = o.querySelector('[data-a="next"]')
    o.addEventListener('click', function (e) {
      var t = e.target
      if (t.hasAttribute('data-seq')) { r.seq = +t.getAttribute('data-seq'); [].forEach.call(o.querySelectorAll('[data-seq]'), function (x) { x.classList.toggle('on', x === t) }); nextB.disabled = false; nextB.style.opacity = '' }
      if (t.hasAttribute('data-res')) { r.result = t.getAttribute('data-res'); [].forEach.call(o.querySelectorAll('[data-res]'), function (x) { x.classList.toggle('on', x === t) }) }
      save(S)
      if (t === nextB && r.seq) {
        r.memo = o.querySelector('textarea').value.trim()
        if (last) {
          S.phase = 'done'; S.endedAt = Date.now(); save(S)
          var all = load(ALL) || []; all.push(S); save(all, ALL)
          location.href = '/ut'
        } else {
          S.cur++; S.phase = 'intro'; save(S); intro()
        }
      }
    })
    o.querySelector('textarea').addEventListener('input', function () { r.memo = this.value; save(S) })
  }

  // 과제별 끝 조건
  function watchSent() {
    var next = document.querySelector('.next')
    if (!next) return
    new MutationObserver(function () { if (next.classList.contains('on')) setTimeout(function () { finish('성공') }, 1200) })
      .observe(next, { attributes: true, attributeFilter: ['class'] })
  }

  // ---------- 시작 ----------
  function boot() {
    // UT에서는 A4 "내 일정도 넣기"를 막는다 (모양은 그대로, 눌러도 반응 없음)
    if (id === 'a4') [].forEach.call(document.querySelectorAll('button'), function (b) {
      if ((b.innerText || '').replace(/\s+/g, ' ').trim() === '내 일정도 넣기') { b.style.pointerEvents = 'none'; b.tabIndex = -1 }
    })
    if (S.phase === 'intro') return intro()
    if (S.phase === 'seq') return seq()
    if (S.phase !== 'run') return
    visit(); tab()
    var T = task().id
    if (T === 'T1' && id === 'a4-k') watchSent()
    if (T === 'T3' && id === 'd2-k') watchSent()
    if (T === 'T2' && id === 'b6') setTimeout(function () { finish('성공') }, 1500)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
  return api
})()
