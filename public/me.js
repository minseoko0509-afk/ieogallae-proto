// B2에서 쓴 이름과 고른 캐릭터를 뒤 화면의 "내 자리"에 넣는다.
// Stitch 예시에서 응답하는 사람은 '지안'이다 (B6 의자, C1 응답한 친구, C2-S 가능한 친구).
// people.js가 인원 수에 맞게 자리를 다시 만든 뒤에 실행된다.
(function () {
  var id = document.body.getAttribute('data-screen')
  if (['b6', 'c1', 'c2-s'].indexOf(id) < 0) return
  var name = null, ch = null
  try { name = sessionStorage.getItem('ieogallae:name'); ch = localStorage.getItem('ieogallae:char') } catch (e) {}
  if (!name && !ch) return
  var SAMPLE = '지안'
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)) }
  // 이름표/칩: 자기 글자가 이름인 요소
  function tagsOf(n) {
    return $$('.b6-nametag, span').filter(function (el) {
      var own = Array.prototype.filter.call(el.childNodes, function (k) { return k.nodeType === 3 }).map(function (k) { return k.nodeValue }).join('').trim()
      return own === n
    })
  }
  // 이미 응답한 이름으로 고치러 온 거면(예: 민서) 그 사람 자리에, 아니면 예시 '지안' 자리에
  // 주최자 이름을 바꿨어도 화면엔 아직 예시 이름(민서)으로 있다 (settings.js가 나중에 바꾼다)
  var host = null
  try { host = (JSON.parse(localStorage.getItem('ieogallae:setup')) || {}).host } catch (e) {}
  var look = name && host && name === host ? '민서' : name
  var me = look && look !== SAMPLE && tagsOf(look).length ? look : SAMPLE
  tagsOf(me).forEach(function (el) {
    if (name && me === SAMPLE) {
      Array.prototype.forEach.call(el.childNodes, function (k) { if (k.nodeType === 3 && k.nodeValue.trim()) k.nodeValue = name })
    }
    if (!ch) return
    // B6: 이름표가 든 의자 안 캐릭터 그림, C1·C2-S: 칩 안 작은 그림
    var img = el.classList.contains('b6-nametag')
      ? el.parentElement.querySelector('img.z-10, img[alt]:not([alt=""])')
      : el.querySelector('img')
    if (!img) return
    if (el.classList.contains('b6-nametag')) {
      // 같은 캐릭터인 친구가 있으면 그 친구는 내가 원래 앉던 캐릭터로 바꿔 겹치지 않게
      var LABEL = { bbiru: '삐루', cat: '고양이', rabbit: '토끼', duck: '오리', penguin: '펭귄', seal: '물범', sheep: '양' }
      $$('img[alt="' + LABEL[ch] + '"]').forEach(function (o) { if (o !== img) { o.src = img.src; o.alt = img.alt } })
      el.classList.remove('hidden') // 내 이름표는 처음부터 보이게
    }
    img.src = '/chars/' + ch + '.png'; img.alt = LABEL_ME()
  })
  function LABEL_ME() { return name || '나' }
})()
