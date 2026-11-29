// 화면끼리 연결만 한다. 화면 모양은 건드리지 않는다.
// 각 화면에서 [버튼 글자(또는 CSS 선택자), 갈 화면] 순서로 적는다.
// 갈 화면이 'back'이면 이전 화면으로 돌아간다.
(function () {
  var LINKS = {
    's0': [],
    'l0': [['약속 만들기', 'a1']],
    'a1': [['다음', 'a2']],
    'a2': [['다음', 'a3']],
    'a3': [['초대장 꾸미기', 'a3-c'], ['웹 푸시로 받기', 'b5-t']],
    'a3-m': [['응, 괜찮아', 'a3-c'], ['알림 설정할래', 'a3']],
    'a3-c': [['이대로 완성하기', 'a4']],
    'a4': [['카톡으로 공유', 'b1'], ['내 일정도 넣기', 'b3']],
    'b1': [['내 일정 넣기', 'b2']],
    'b1-l': [['제출', 'b6'], ['이 중에 되는 날이 없어요', 'b3']],
    'b2': [['나 맞아, 수정할래', 'b3'], ['다른 이름 쓸래', 'b3']],
    'b3': [['분석하기', 'b4'], ['캘린더 안 써요', 'b5-m']],
    'b4': [['11월', 'b5'], ['12월', 'b5'], ['1월', 'b5']],
    'b5': [['시간 입력 필요', 'b5-s'], ['알림 설정', 'b5-n'], ['이대로 등록하기', 'b6']],
    'b5-m': [['제출', 'b6']],
    'b5-n': [['완료', 'b6'], ['웹 푸시로 설정하기', 'b5-t']],
    'b5-s': [['저장', 'b5']],
    'b5-t': [['알림 허용했어', 'back'], ['이메일로도 받을래', 'b5-n']],
    'b6': [['현황 보기', 'c1']],
    'c1': [['수정', 'b5']],
    'c2': [['날짜 확정하기', 'c3'], ['main section > div.min-h-\\[48px\\]', 'c2-s']],
    'c2-s': [['이 날짜로 확정', 'c3']],
    'c3': [['확정하기', 'd1'], ['확정할래', 'd1'], ['기다릴래', 'c2']],
    'c3-d': [['예', 'c3'], ['아니오', 'c1'], ['확정할래', 'c3'], ['미룰래', 'c1']],
    'd1': [['공유하기', 'd2'], ['확정 수정', 'c3'], ['확정 취소', 'c2']],
    'd2': [['카톡 공유', 'd1'], ['링크 복사', 'd1']],
  }
  // 버튼이 없는 화면은 잠깐 보여주고 넘어간다
  var AUTO = { 's0': ['l0', 1600] }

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

  // B5 달력 날짜를 누르면 그날 시트로
  if (id === 'b5') {
    clickables.forEach(function (el) {
      if (/^\d{1,2}$/.test(text(el))) el.addEventListener('click', function () { go('b5-s') })
    })
  }

  if (AUTO[id]) {
    var t = setTimeout(function () { go(AUTO[id][0]) }, AUTO[id][1])
    document.addEventListener('click', function () { clearTimeout(t); go(AUTO[id][0]) })
  }
})()
