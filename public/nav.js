// 화면끼리 연결만 한다. 화면 모양은 건드리지 않는다.
// 각 화면에서 [버튼 글자(또는 CSS 선택자), 갈 화면] 순서로 적는다.
// 갈 화면이 'back'이면 이전 화면으로 돌아간다.
(function () {
  // 주최자가 A4에서 "내 일정도 넣기"로 들어온 경우: B5까지 넣고 등록하면 B6 대신 A4로 돌아간다.
  //   sessionStorage ieogallae:host-cal = 'go'(넣는 중) / 'done'(넣고 돌아옴 → A4에서 버튼 숨김)
  var HC = null
  try { HC = sessionStorage.getItem('ieogallae:host-cal') } catch (e) {}
  var setHC = function (v) { try { v ? sessionStorage.setItem('ieogallae:host-cal', v) : sessionStorage.removeItem('ieogallae:host-cal') } catch (e) {} HC = v }
  var curId = document.body.getAttribute('data-screen')
  if (['s0', 'l0', 'a0', 'a1', 'b0', 'b0-k', 'b1'].indexOf(curId) >= 0) setHC(null) // 새로 만들기·참여자 흐름에서는 원래대로
  var AFTER = HC === 'go' ? 'a4' : 'b6'
  var LINKS = {
    's0': [],
    'l0': [['약속 만들기', 'a0']],
    'a1': [['다음', 'a2']],
    'a2': [['다음', 'a3']],
    'a3': [], // 웹 푸시로 받기, 초대장 꾸미기는 interact.js에서 (알림 상태에 따라 갈 곳이 바뀜)
    'a3-m': [['응, 괜찮아', 'a3-c'], ['알림 설정할래', 'a3']],
    'a3-c': [['이대로 완성하기', 'a4']],
    'a4': [['카톡으로 공유', 'a4-k'], ['내 일정도 넣기', 'b3']],
    'b1': [['내 일정 넣기', 'b2']],
    'b1-l': [['제출', 'b6'], ['이 중에 되는 날이 없어요', 'b3']],
    'b2': [], // 이름 입력·중복 확인은 interact.js
    'b3': [['분석하기', 'b4'], ['캘린더 안 써요', 'b5-m']],
    'b4': [], // 캡처 읽기·달 고르기는 calscreens.js
    'b5': [['알림 설정', 'b5-n'], ['이대로 등록하기', AFTER]], // 날짜를 누르면 뜨는 시트는 calscreens.js
    'b5-m': [['제출', AFTER]],
    'b5-n': [['완료', AFTER], ['웹 푸시로 설정하기', 'b5-t']],
    'b5-s': [['저장', 'b5']],
    'b5-t': [['알림 허용했어', 'back'], ['이메일로도 받을래', 'b5-n']],
    'b6': [['현황 보기', 'c1']],
    // 자물쇠 칸: 아직 70% 전이면 3장(C0)으로, C0-K 카톡 링크로 다시 오면(?open) 열려서 C2로
    'c1': [['수정', 'b5'], ['article div.absolute.inset-0', /[?&]open\b/.test(location.search) ? 'c2' : 'c0'], ['일정 등록 끝내기', 'c0']], // 확정하기 버튼은 잠긴 C1에만 (interact.js)
    'c2': [['날짜 확정하기', 'c3']], // Top3 칸·달력 날짜를 누르면 뜨는 시트는 results.js
    'c2-s': [['이 날짜로 확정', 'c3']],
    'c3': [['확정할래', 'd1'], ['기다릴래', 'c2']], // 확정하기(미응답자 있으면 경고 모달)는 interact.js
    'c3-d': [['예', 'd1'], ['확정할래', 'd1'], ['미룰래', 'c2']], // 아니오 → 두 번째 모달은 interact.js
    'd1': [['공유하기', 'd2'], ['확정 수정', 'c3'], ['확정 취소', 's0']],
    'd2': [], // 공유하기·링크 복사는 interact.js
  }
  // 버튼이 없는 화면은 아무 데나 누르면 넘어간다
  var TAP = { 's0': 'l0', 'a0': 'a1', 'b0': 'b0-k', 'c0': 'c0-k' }

  var id = document.body.getAttribute('data-screen')
  function go(to) {
    if (to === 'back') history.back()
    else location.href = '/' + to
  }
  function text(el) { return (el.innerText || '').replace(/\s+/g, ' ').trim() }

  var clickables = Array.prototype.slice.call(document.querySelectorAll('button, a, [role="button"]'))

  // 뒤로 화살표
  clickables.forEach(function (el) {
    if (text(el) === 'arrow_back') el.addEventListener('click', function () { history.back() })
  })

  if (id === 'a4') {
    var mine = clickables.filter(function (el) { return text(el) === '내 일정도 넣기' })
    if (HC === 'done') mine.forEach(function (el) { el.style.display = 'none' })
    else mine.forEach(function (el) { el.addEventListener('click', function () { setHC('go') }) })
  }
  if (HC === 'go' && AFTER === 'a4') {
    clickables.filter(function (el) { var t = text(el); return (id === 'b5' && t === '이대로 등록하기') || (id === 'b5-m' && t === '제출') || (id === 'b5-n' && t === '완료') })
      .forEach(function (el) { el.addEventListener('click', function () { setHC('done') }) })
  }

  ;(LINKS[id] || []).forEach(function (pair) {
    var key = pair[0], to = pair[1], targets
    if (/[>.\[#]/.test(key)) {
      targets = Array.prototype.slice.call(document.querySelectorAll(key))
    } else {
      // 글자가 정확히 같은 버튼 먼저, 없으면 그 글자로 시작하는 버튼
      targets = clickables.filter(function (el) { return text(el).replace(/^chat_bubble /, '') === key })
      if (!targets.length) targets = clickables.filter(function (el) { return text(el).indexOf(key) === 0 })
    }
    targets.forEach(function (el) {
      el.style.cursor = 'pointer'
      el.addEventListener('click', function (e) { e.preventDefault(); go(to) })
    })
  })

  // 위쪽 로고(이어갈래?)를 누르면 어느 화면에서든 스플래시(S0)로
  if (!/^og-/.test(id)) {
    var logos = Array.prototype.slice.call(document.querySelectorAll('svg[aria-label="이어갈래?"], img[alt="이어갈래?"]'))
      .concat(Array.prototype.slice.call(document.querySelectorAll('span')).filter(function (s) { return text(s) === '이어갈래?' && !s.children.length }))
    logos.forEach(function (el) {
      el.style.cursor = 'pointer'
      el.setAttribute('role', 'link')
      el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); go('s0') })
    })
  }

  // 화면 이름 표시(S0, L0, A1 … D2, OG-1 등)는 숨긴다.
  // 양끝 정렬 줄에 있는 표시는 자리를 남겨 두어(visibility) 로고 위치가 그대로 있게 한다.
  Array.prototype.slice.call(document.querySelectorAll('span')).forEach(function (s) {
    if (s.children.length || !/border-border/.test(s.className)) return
    var t = text(s)
    if (!/^(S0|L0|OG-\d|[A-D]\d(-[A-Z])?)$/.test(t) && t !== 'C3 경고 모달') return
    var p = s.parentElement
    if (p && /justify-between/.test(p.className)) s.style.visibility = 'hidden'
    else s.style.display = 'none'
  })

  if (TAP[id]) {
    document.body.style.cursor = 'pointer'
    document.addEventListener('click', function () { go(TAP[id]) })
  }
})()
