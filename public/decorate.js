// A3-C 초대장 꾸미기.
// - 처음엔 꾸미기 전 상태 (테이프, 스티커 없음)
// - 마스킹테이프는 모서리에 대각선으로 붙는다
// - 내 갤러리: 실제 사진 고르기 (폰에서는 갤러리/카메라가 열린다)
// - 사진, 테이프, 스티커는 초대장 안에서 손으로 옮길 수 있다
// - 펜: 와이어프레임 색으로 픽셀 펜 그리기
// Stitch 원래 스크립트 대신 여기서 처리한다 (클릭을 먼저 받아서 막는다).
(function () {
  if (document.body.getAttribute('data-screen') !== 'a3-c') return
  function $(s, r) { return (r || document).querySelector(s) }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  function pressed(b, v, offBg) {
    b.classList.toggle('bg-yellow', v); b.classList.toggle('border-primary', v)
    b.classList.toggle(offBg || 'bg-surface', !v); b.classList.toggle('border-border', !v)
  }

  var stage = $('#preview-stage')
  var photoBox = $('#preview-photo-box')
  var img = $('#preview-img')
  var galleryBox = $('#preview-gallery-box')
  var tabDefault = $('#tab-default-bbiru'), tabGallery = $('#tab-my-gallery')
  var picks = $$('.photo-pick')
  var addPhoto = $('#btn-gallery-pick')
  var charClass = img.className
  var z = 10

  // ---------- 처음엔 꾸미기 전 상태 ----------
  ;['tape-tl', 'tape-tr'].forEach(function (k) { var t = document.getElementById(k); if (t) t.remove() })
  var stickerBtns = $$('.sticker-btn')
  stickerBtns.forEach(function (b) {
    pressed(b, false)
    var s = document.getElementById(b.getAttribute('data-sticker'))
    if (s) { s.classList.add('hidden'); draggable(s) }
  })
  var tapeBtns = $$('.tape-btn')
  tapeBtns.forEach(function (b) { pressed(b, false) })
  photoBox.style.zIndex = 1
  img.draggable = false
  draggable(photoBox)

  // ---------- 끌어서 옮기기 ----------
  function pinToStage(el) {
    if (el.__pinned) return
    var l = el.offsetLeft, t = el.offsetTop
    if (l === undefined) { // svg 스티커는 offsetLeft가 없어서 화면 위치로 계산
      var r = el.getBoundingClientRect(), s = stage.getBoundingClientRect()
      l = r.left - s.left - stage.clientLeft; t = r.top - s.top - stage.clientTop
    }
    el.style.position = 'absolute'
    el.style.left = l + 'px'; el.style.top = t + 'px'
    el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.margin = '0'
    el.__pinned = true
  }
  function draggable(el) {
    el.classList.remove('pointer-events-none')
    el.style.touchAction = 'none'
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', function (e) {
      if (pen.on) return
      e.preventDefault()
      pinToStage(el)
      var sx = e.clientX, sy = e.clientY
      var l0 = parseFloat(el.style.left), t0 = parseFloat(el.style.top)
      var w = el.offsetWidth || el.getBoundingClientRect().width, h = el.offsetHeight || el.getBoundingClientRect().height
      var sw = stage.clientWidth, sh = stage.clientHeight
      if (el !== photoBox) el.style.zIndex = ++z
      el.style.cursor = 'grabbing'
      el.setPointerCapture(e.pointerId)
      function move(ev) {
        var l = Math.max(-w / 2, Math.min(sw - w / 2, l0 + ev.clientX - sx))
        var t = Math.max(-h / 2, Math.min(sh - h / 2, t0 + ev.clientY - sy))
        el.style.left = l + 'px'; el.style.top = t + 'px'
      }
      function up() {
        el.style.cursor = 'grab'
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerup', up)
        el.removeEventListener('pointercancel', up)
      }
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerup', up)
      el.addEventListener('pointercancel', up)
    })
  }

  // ---------- 마스킹테이프: 모서리에 대각선으로 ----------
  var TAPE_W = 56, TAPE_H = 24
  var CORNERS = ['tl', 'tr', 'br', 'bl']
  var tapes = {} // data-tape -> { el, corner }
  function cornerPos(c) {
    var sw = stage.clientWidth, sh = stage.clientHeight
    return {
      tl: { l: -10, t: 8, r: -35 },
      tr: { l: sw - TAPE_W + 10, t: 8, r: 35 },
      br: { l: sw - TAPE_W + 10, t: sh - TAPE_H - 8, r: -35 },
      bl: { l: -10, t: sh - TAPE_H - 8, r: 35 },
    }[c]
  }
  function addTape(b) {
    var used = Object.keys(tapes).map(function (k) { return tapes[k].corner })
    var corner = CORNERS.filter(function (c) { return used.indexOf(c) < 0 })[0] || 'tl'
    var p = cornerPos(corner)
    var src = b.querySelector('svg')
    var el = document.createElement('div')
    el.className = 'absolute'
    el.style.cssText = 'left:' + p.l + 'px;top:' + p.t + 'px;width:' + TAPE_W + 'px;height:' + TAPE_H + 'px;' +
      'transform:rotate(' + p.r + 'deg);opacity:.92;z-index:' + (++z)
    el.__pinned = true
    el.innerHTML = '<svg viewBox="' + src.getAttribute('viewBox') + '" preserveAspectRatio="none" shape-rendering="crispEdges" ' +
      'style="display:block;width:100%;height:100%" aria-hidden="true">' + src.innerHTML + '</svg>'
    stage.appendChild(el)
    draggable(el)
    tapes[b.getAttribute('data-tape')] = { el: el, corner: corner }
  }
  function toggleTape(b) {
    var k = b.getAttribute('data-tape')
    if (k === 'none') {
      Object.keys(tapes).forEach(function (t) { tapes[t].el.remove() })
      tapes = {}
    } else if (tapes[k]) {
      tapes[k].el.remove(); delete tapes[k]
    } else addTape(b)
    tapeBtns.forEach(function (x) { pressed(x, !!tapes[x.getAttribute('data-tape')]) })
  }

  // ---------- 스티커: 켜고 끄기 ----------
  function toggleSticker(b) {
    var s = document.getElementById(b.getAttribute('data-sticker'))
    if (!s) return
    var show = s.classList.contains('hidden')
    s.classList.toggle('hidden', !show)
    if (show) s.style.zIndex = ++z
    pressed(b, show)
  }

  // ---------- 사진: 기본 삐루 / 내 갤러리 ----------
  var picker = document.createElement('input')
  picker.type = 'file'; picker.accept = 'image/*'; picker.style.display = 'none'
  document.body.appendChild(picker)
  var myPhoto = null, lastPick = img.getAttribute('src')
  function tab(which) {
    var g = which === 'gallery'
    ;[[tabDefault, !g], [tabGallery, g]].forEach(function (x) {
      x[0].classList.toggle('bg-primary', x[1]); x[0].classList.toggle('text-on-primary', x[1])
      x[0].classList.toggle('bg-surface-subtle', !x[1]); x[0].classList.toggle('text-on-surface', !x[1])
    })
  }
  function showPhoto(src, cls) {
    img.src = src; img.className = cls
    photoBox.classList.remove('hidden')
    galleryBox.classList.add('hidden'); galleryBox.classList.remove('flex')
  }
  function showPlaceholder() {
    photoBox.classList.add('hidden')
    galleryBox.classList.remove('hidden'); galleryBox.classList.add('flex')
  }
  function markPick(b) {
    picks.forEach(function (p) { pressed(p, p === b, 'bg-surface-subtle') })
    pressed(addPhoto, b === addPhoto, 'bg-surface-subtle')
  }
  var MY_PHOTO_CLASS = 'w-40 h-28 object-cover border-2 border-border shadow-[2px_2px_0_#3B2A6B]'
  picker.addEventListener('change', function () {
    var f = picker.files && picker.files[0]
    if (!f) return
    if (myPhoto) URL.revokeObjectURL(myPhoto)
    myPhoto = URL.createObjectURL(f)
    picker.value = ''
    tab('gallery'); markPick(addPhoto)
    showPhoto(myPhoto, MY_PHOTO_CLASS)
  })
  galleryBox.style.cursor = 'pointer'

  // ---------- 펜 ----------
  var PENS = [
    ['진보라', '#3B2A6B'], ['보라', '#7B5CD6'], ['핑크', '#FF5FA2'],
    ['노랑', '#FFE27A'], ['흰색', '#FFFFFF'], ['연보라', '#6B5B95'],
  ]
  var CELL = 2   // 픽셀 한 칸 = 화면 2px
  var BRUSH = 2  // 펜 굵기 = 2칸
  var pen = { on: false, color: PENS[0][1] }
  var tools = $('section[aria-label="꾸미기 도구"]')
  var penRow = document.createElement('div')
  penRow.className = 'flex flex-col gap-gutter-xs'
  var TILE = 'min-h-[44px] bg-surface border-2 border-border shadow-[2px_2px_0_#3B2A6B] flex items-center justify-center'
  penRow.innerHTML =
    '<div class="flex items-center justify-between">' +
      '<span data-design-text-token="body-bold" class="font-body text-body-bold text-on-surface">펜</span>' +
      '<span data-design-text-token="caption-sm" class="pen-hint font-caption text-caption-sm text-muted"></span>' +
    '</div>' +
    '<div class="grid grid-cols-6 gap-gutter-sm">' +
      PENS.map(function (p) {
        return '<button type="button" class="pen-btn ' + TILE + '" data-color="' + p[1] + '" aria-label="' + p[0] + ' 펜">' +
          '<span class="block w-5 h-5 border-[1.5px] border-border" style="background:' + p[1] + '"></span></button>'
      }).join('') +
    '</div>' +
    '<div class="grid grid-cols-2 gap-gutter-sm">' +
      '<button type="button" class="pen-off ' + TILE + '"><span data-design-text-token="caption-sm" class="font-caption text-caption-sm text-on-surface">펜 끄기</span></button>' +
      '<button type="button" class="pen-clear ' + TILE + '"><span data-design-text-token="caption-sm" class="font-caption text-caption-sm text-on-surface">다 지우기</span></button>' +
    '</div>'
  tools.appendChild(penRow)
  var hint = $('.pen-hint', penRow)
  var penBtns = $$('.pen-btn', penRow)

  var canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', '펜으로 그린 그림')
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:5;pointer-events:none;image-rendering:pixelated'
  stage.appendChild(canvas)
  var ctx
  function sizeCanvas() {
    canvas.width = Math.ceil(stage.clientWidth / CELL)
    canvas.height = Math.ceil(stage.clientHeight / CELL)
    ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false
  }
  sizeCanvas()

  function setPen(color) {
    pen.on = !!color
    if (color) pen.color = color
    penBtns.forEach(function (b) { pressed(b, pen.on && b.getAttribute('data-color') === pen.color) })
    hint.textContent = pen.on ? '초대장에 그려봐 · 옮기려면 펜 끄기' : '색을 고르면 그릴 수 있어'
    stage.style.touchAction = pen.on ? 'none' : ''
    stage.style.cursor = pen.on ? 'crosshair' : ''
  }
  setPen(null)

  function cellAt(e) {
    var r = stage.getBoundingClientRect()
    return { x: Math.floor((e.clientX - r.left) / CELL), y: Math.floor((e.clientY - r.top) / CELL) }
  }
  function dot(x, y) { ctx.fillRect(x - (BRUSH >> 1), y - (BRUSH >> 1), BRUSH, BRUSH) }
  function line(a, b) { // 브레젠험: 칸 단위로 이어서 찍는다
    var dx = Math.abs(b.x - a.x), dy = -Math.abs(b.y - a.y)
    var sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1, err = dx + dy, x = a.x, y = a.y
    for (;;) {
      dot(x, y)
      if (x === b.x && y === b.y) break
      var e2 = 2 * err
      if (e2 >= dy) { err += dy; x += sx }
      if (e2 <= dx) { err += dx; y += sy }
    }
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!pen.on) return
    e.preventDefault(); e.stopPropagation()
    stage.setPointerCapture(e.pointerId)
    ctx.fillStyle = pen.color
    var last = cellAt(e)
    dot(last.x, last.y)
    function move(ev) { var c = cellAt(ev); line(last, c); last = c }
    function up() {
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerup', up)
      stage.removeEventListener('pointercancel', up)
    }
    stage.addEventListener('pointermove', move)
    stage.addEventListener('pointerup', up)
    stage.addEventListener('pointercancel', up)
  }, true)

  // ---------- 완성: 꾸민 초대장을 그림으로 만들어 A4로 넘긴다 ----------
  function loadImg(src) {
    return new Promise(function (res) {
      var i = new Image()
      i.onload = function () { res(i) }
      i.onerror = function () { res(null) }
      i.src = src
    })
  }
  function svgSrc(svg) {
    var c = svg.cloneNode(true)
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    c.removeAttribute('class'); c.removeAttribute('style')
    c.setAttribute('width', svg.getBoundingClientRect().width || 24)
    c.setAttribute('height', svg.getBoundingClientRect().height || 24)
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c))
  }
  function visible(el) { return el.offsetParent !== null && !el.classList.contains('hidden') }
  async function renderInvite() {
    var W = stage.clientWidth, H = stage.clientHeight, S = 2
    var out = document.createElement('canvas')
    out.width = W * S; out.height = H * S
    var g = out.getContext('2d')
    g.scale(S, S)
    g.fillStyle = '#FFE27A'; g.fillRect(0, 0, W, H)
    var sr = stage.getBoundingClientRect()
    var layers = Array.prototype.slice.call(stage.children).filter(function (el) {
      return el !== galleryBox && visible(el)
    }).map(function (el, i) { return { el: el, z: +(el.style.zIndex || 0), i: i } })
    layers.sort(function (a, b) { return a.z - b.z || a.i - b.i })
    for (var k = 0; k < layers.length; k++) {
      var el = layers[k].el
      if (el === canvas) {
        g.imageSmoothingEnabled = false
        g.drawImage(canvas, 0, 0, canvas.width * CELL, canvas.height * CELL)
        g.imageSmoothingEnabled = true
      } else if (el === photoBox) {
        var r = img.getBoundingClientRect(), x = r.left - sr.left, y = r.top - sr.top, w = r.width, h = r.height
        var pic = await loadImg(img.src)
        if (!pic) continue
        if (img.classList.contains('object-cover')) {
          g.fillStyle = '#3B2A6B'; g.fillRect(x + 2, y + 2, w, h) // 픽셀 그림자
          g.fillRect(x, y, w, h)                                   // 테두리
          var iw = w - 4, ih = h - 4, s = Math.max(iw / pic.width, ih / pic.height)
          var cw = iw / s, ch = ih / s
          g.drawImage(pic, (pic.width - cw) / 2, (pic.height - ch) / 2, cw, ch, x + 2, y + 2, iw, ih)
        } else {
          var f = Math.min(w / pic.width, h / pic.height), dw = pic.width * f, dh = pic.height * f
          g.drawImage(pic, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
        }
      } else {
        // 테이프(회전된 div 안의 svg)와 스티커(svg)
        var svg = el.tagName.toLowerCase() === 'svg' ? el : el.querySelector('svg')
        if (!svg) continue
        var im = await loadImg(svgSrc(svg))
        if (!im) continue
        var ew = el.offsetWidth || el.getBoundingClientRect().width
        var eh = el.offsetHeight || el.getBoundingClientRect().height
        var lx, ty
        if (el.__pinned || el.style.left) { lx = parseFloat(el.style.left); ty = parseFloat(el.style.top) }
        else { var b = el.getBoundingClientRect(); lx = b.left - sr.left; ty = b.top - sr.top }
        var rot = (/rotate\((-?[\d.]+)deg\)/.exec(el.style.transform) || [0, 0])[1] * Math.PI / 180
        g.save()
        g.globalAlpha = +(el.style.opacity || 1)
        g.translate(lx + ew / 2, ty + eh / 2); g.rotate(rot)
        g.drawImage(im, -ew / 2, -eh / 2, ew, eh)
        g.restore()
      }
    }
    return out.toDataURL('image/png')
  }
  async function finish() {
    saveMsg()
    try {
      var url = await renderInvite()
      localStorage.setItem('ieogallae:invite', url)
    } catch (e) {
      try { localStorage.removeItem('ieogallae:invite') } catch (e2) {}
    }
    location.href = '/a4'
  }

  // ---------- 초대 멘트: 직접 고칠 수 있게 ----------
  var DEFAULT_MSG = '우리 이어갈래? 되는 날 알려줘'
  var msgP = $$('p').filter(function (p) { return p.textContent.trim() === DEFAULT_MSG })[0]
  var msgInput = document.createElement('input')
  msgInput.type = 'text'
  msgInput.maxLength = 30
  msgInput.placeholder = DEFAULT_MSG
  msgInput.setAttribute('aria-label', '초대 멘트')
  try { msgInput.value = localStorage.getItem('ieogallae:msg') || DEFAULT_MSG } catch (e) { msgInput.value = DEFAULT_MSG }
  msgInput.className = 'w-full min-w-0 p-0 px-1 bg-surface-subtle border-0 border-b-[1.5px] border-dashed border-border font-caption text-caption-sm text-on-surface focus:ring-0 focus:border-primary'
  if (msgP) {
    msgP.replaceWith(msgInput)
    msgInput.parentElement.classList.add('flex-1', 'min-w-0')
    var hint = document.createElement('span')
    hint.className = 'font-caption text-caption-sm text-muted'
    hint.textContent = '멘트를 눌러서 고칠 수 있어'
    msgInput.insertAdjacentElement('afterend', hint)
  }
  function msgValue() { return msgInput.value.trim() || DEFAULT_MSG }
  function saveMsg() { try { localStorage.setItem('ieogallae:msg', msgValue()) } catch (e) {} }
  msgInput.addEventListener('input', saveMsg)
  msgInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') msgInput.blur() })

  // ---------- 미리보기: 링크 미리보기 카드(OG-1)에 지금 꾸민 그대로 ----------
  var badge = $$('span').filter(function (s) { return s.textContent.trim() === '미리보기' && !s.children.length })[0]
  if (badge) {
    var pb = document.createElement('button')
    pb.type = 'button'
    pb.className = badge.className + ' shadow-[2px_2px_0_#3B2A6B] min-h-[32px] cursor-pointer active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
    pb.textContent = '미리보기'
    badge.replaceWith(pb)
    pb.addEventListener('click', openPreview)
  }
  async function openPreview() {
    try {
      localStorage.setItem('ieogallae:invite-preview', await renderInvite())
      localStorage.setItem('ieogallae:msg-preview', msgValue())
    } catch (e) {}
    var W = 1200, H = 630
    var wrap = document.createElement('div')
    wrap.className = 'fixed inset-0 z-50 bg-[#3B2A6B]/60 flex flex-col items-center justify-center gap-gutter-md px-page-margin'
    wrap.setAttribute('role', 'dialog')
    wrap.setAttribute('aria-label', '초대장 미리보기')
    var cap = document.createElement('p')
    cap.className = 'font-body text-body-bold text-on-deep-purple'
    cap.textContent = '단톡방에 이렇게 보여'
    var frame = document.createElement('div')
    frame.className = 'w-full max-w-[358px] border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] bg-surface overflow-hidden relative'
    var ifr = document.createElement('iframe')
    ifr.src = '/og-1?preview=' + Date.now()
    ifr.title = 'OG-1 초대 미리보기'
    ifr.setAttribute('scrolling', 'no')
    ifr.style.cssText = 'width:' + W + 'px;height:' + H + 'px;border:0;transform-origin:0 0;position:absolute;left:0;top:0;pointer-events:none'
    frame.appendChild(ifr)
    var close = document.createElement('button')
    close.type = 'button'
    close.className = 'min-h-[44px] px-gutter-lg bg-yellow border-[1.5px] border-border shadow-[2px_2px_0_#3B2A6B] font-body text-body-bold text-on-yellow'
    close.textContent = '닫기'
    wrap.appendChild(cap); wrap.appendChild(frame); wrap.appendChild(close)
    document.body.appendChild(wrap)
    function fit() {
      var s = frame.clientWidth / W
      ifr.style.transform = 'scale(' + s + ')'
      frame.style.height = H * s + 'px'
    }
    fit()
    window.addEventListener('resize', fit)
    function done() { window.removeEventListener('resize', fit); wrap.remove() }
    close.addEventListener('click', done)
    wrap.addEventListener('click', function (e) { if (e.target === wrap) done() })
  }

  // ---------- 버튼 클릭: Stitch 원래 스크립트보다 먼저 받아서 처리 ----------
  document.addEventListener('click', function (e) {
    var t = e.target, b
    if (!t || !t.closest) return
    if ((b = t.closest('.tape-btn'))) toggleTape(b)
    else if ((b = t.closest('.sticker-btn'))) toggleSticker(b)
    else if ((b = t.closest('.photo-pick'))) {
      lastPick = b.getAttribute('data-img')
      tab('default'); markPick(b); showPhoto(lastPick, charClass)
    }
    else if (t.closest('#tab-default-bbiru')) {
      tab('default')
      markPick(picks.filter(function (p) { return p.getAttribute('data-img') === lastPick })[0] || picks[0])
      showPhoto(lastPick, charClass)
    }
    else if (t.closest('#tab-my-gallery')) {
      tab('gallery')
      if (myPhoto) { markPick(addPhoto); showPhoto(myPhoto, MY_PHOTO_CLASS) } else { markPick(null); showPlaceholder() }
    }
    else if (t.closest('#btn-gallery-pick') || t.closest('#preview-gallery-box')) picker.click()
    else if ((b = t.closest('.pen-btn'))) {
      var c = b.getAttribute('data-color')
      setPen(pen.on && pen.color === c ? null : c)
    }
    else if (t.closest('.pen-off')) setPen(null)
    else if (t.closest('.pen-clear')) ctx.clearRect(0, 0, canvas.width, canvas.height)
    else if ((b = t.closest('button')) && b.innerText.trim() === '처음으로') location.reload()
    else if (b && b.innerText.trim() === '이대로 완성하기') finish()
    else return
    e.stopPropagation()
  }, true)
})()
