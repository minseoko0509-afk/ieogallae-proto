// 캘린더 캡처 읽기 (B3 → B4 → B5)
// - B3에서 고른 캡처는 브라우저 안(IndexedDB)에만 잠깐 둔다. 서버로 보내지 않는다.
// - B4에서 tesseract.js(사이트 안 /ocr/)로 글자와 위치를 읽고, 다 읽으면 IndexedDB 캡처는 지운다.
//   B5 원본 비교에 쓸 작게 줄인 사본만 이 탭의 sessionStorage에 둔다 (탭을 닫으면 사라진다).
// - B5에서 고른 달에 맞춰 날짜 칸을 찾고, 칸 안에 글자가 있으면 그날은 일정 있음.
//   날짜 칸 위치가 확실하면(align) 캡처의 그 날짜 칸을 B5 같은 날짜 칸 배경으로 쓴다.
window.CalRead = (function () {
  // ---------- 캡처 보관 (IndexedDB) ----------
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('ieogallae', 1)
      r.onupgradeneeded = function () { r.result.createObjectStore('caps') }
      r.onsuccess = function () { ok(r.result) }
      r.onerror = function () { no(r.error) }
    })
  }
  function put(v) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var tx = d.transaction('caps', 'readwrite')
        tx.objectStore('caps').put(v, 'list')
        tx.oncomplete = function () { ok() }
        tx.onerror = function () { no(tx.error) }
      })
    })
  }
  function saveCaps(files) { return put({ id: Date.now() + ':' + files.length, files: files }) }
  // 분석이 끝나면 원본 파일은 지우고 id만 남긴다 (B4로 돌아와도 다시 읽지 않게)
  function clearCaps(id) { return put({ id: id, files: [], done: true }).catch(function () {}) }
  // B5 원본 비교용 사본 (sessionStorage에만 둔다)
  // 작은 일정 글자가 뭉개지지 않게 원래 해상도(가로 1440px까지) PNG로 둔다.
  // PNG가 너무 크면 고화질 JPEG, 저장 공간이 모자라면(small) 가로 900px JPEG로 한 번 더.
  function snapshot(files, small) {
    return Promise.all((files || []).map(function (f) {
      return createImageBitmap(f).then(function (bm) {
        var k = Math.min(1, (small ? 900 : 1440) / bm.width)
        var c = document.createElement('canvas')
        c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k)
        var g = c.getContext('2d')
        g.imageSmoothingQuality = 'high'
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
        g.drawImage(bm, 0, 0, c.width, c.height)
        if (small) return c.toDataURL('image/jpeg', 0.85)
        var png = c.toDataURL('image/png')
        return png.length < 1500000 ? png : c.toDataURL('image/jpeg', 0.94)
      }).catch(function () { return null })
    }))
  }
  function loadCaps() {
    return db().then(function (d) {
      return new Promise(function (ok) {
        var r = d.transaction('caps').objectStore('caps').get('list')
        r.onsuccess = function () { ok(r.result || null) }
        r.onerror = function () { ok(null) }
      })
    }).catch(function () { return null })
  }

  // ---------- 글자 읽기 ----------
  function loadScript(src) {
    return new Promise(function (ok, no) {
      if (window.Tesseract) return ok()
      var s = document.createElement('script')
      s.src = src; s.onload = ok; s.onerror = no
      document.head.appendChild(s)
    })
  }
  // 너무 작은 캡처는 키워서 읽는다
  function prep(blob) {
    return createImageBitmap(blob).then(function (bm) {
      var k = bm.width < 1000 ? 2 : 1
      var c = document.createElement('canvas')
      c.width = bm.width * k; c.height = bm.height * k
      var g = c.getContext('2d')
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
      g.drawImage(bm, 0, 0, c.width, c.height)
      c.bars = findBars(g, c.width, c.height)
      flattenChips(g, c.width, c.height)
      return c
    })
  }
  // 색칠된 일정 칸(파란 바탕 + 흰 글자 등)은 글자 읽기가 통째로 놓친다.
  // 줄마다 "색이 진하게 꽉 찬 구간"을 찾아 그 안만 흰 바탕 + 검은 글자로 뒤집는다.
  // 빨간 공휴일 글자처럼 색 글자만 있는 곳은 색 비율이 낮아서 건드리지 않는다.
  function flattenChips(g, W, H) {
    var img = g.getImageData(0, 0, W, H), px = img.data
    // 다크 모드 캡처면 먼저 통째로 뒤집어 밝은 바탕으로
    var tot = 0, cnt = 0
    for (var q = 0; q < px.length; q += 4 * 16) { tot += 0.299 * px[q] + 0.587 * px[q + 1] + 0.114 * px[q + 2]; cnt++ }
    if (tot / cnt < 110) for (q = 0; q < px.length; q += 4) { px[q] = 255 - px[q]; px[q + 1] = 255 - px[q + 1]; px[q + 2] = 255 - px[q + 2] }
    var gap = Math.max(4, Math.round(W * 0.04)), minLen = Math.round(W * 0.06)
    var col = new Uint8Array(W), lum = new Float32Array(W)
    for (var y = 0; y < H; y++) {
      var row = y * W * 4
      for (var x = 0; x < W; x++) {
        var i = row + x * 4, r = px[i], gg = px[i + 1], b = px[i + 2]
        var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b)
        lum[x] = 0.299 * r + 0.587 * gg + 0.114 * b
        col[x] = mx > 0 && (mx - mn) / mx > 0.3 && lum[x] < 200 ? 1 : 0
      }
      var x0 = 0
      while (x0 < W) {
        if (!col[x0]) { x0++; continue }
        // 색 칸 하나: 색 사이 빈틈이 gap 이하면 같은 칸
        var x1 = x0, last = x0, n = 0, sum = 0
        while (x1 < W && x1 - last <= gap) { if (col[x1]) { last = x1; n++; sum += lum[x1] } x1++ }
        var len = last - x0 + 1
        if (len >= minLen && n / len > 0.55) {
          var bg = sum / n
          for (var k = x0; k <= last; k++) {
            // 칸 바탕과 밝기가 다를수록 진하게 (흰 글자든, 다크 모드를 뒤집어 생긴 검은 글자든)
            var v = col[k] ? 255 : Math.max(0, Math.min(255, 255 - Math.abs(lum[k] - bg) / Math.max(bg, 255 - bg) * 255))
            var j = row + k * 4
            px[j] = px[j + 1] = px[j + 2] = v
          }
        }
        x0 = last + 1
      }
    }
    // 연한 바탕(연파랑 일정 칸, 회색 줄)은 하얗게 지운다
    for (q = 0; q < px.length; q += 4) {
      if (0.299 * px[q] + 0.587 * px[q + 1] + 0.114 * px[q + 2] > 215) px[q] = px[q + 1] = px[q + 2] = 255
    }
    g.putImageData(img, 0, 0)
  }
  // 일정 막대(색칠된 칸) 찾기: 바탕과 다른 색이 가로로 길게 꽉 찬 줄들을 묶어 사각형으로.
  // 여러 날에 걸친 일정(여행 등)은 글자가 첫날에만 있어서, 막대가 지나가는 날짜를 따로 알아야 한다.
  // 결과: [[x0, y0, x1, y1], ...] (캡처 픽셀)
  function findBars(g, W, H) {
    var px = g.getImageData(0, 0, W, H).data
    function lumAt(i) { return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] }
    // 바탕 밝기: 가장 흔한 밝기
    var hist = new Uint32Array(256)
    for (var q = 0; q < px.length; q += 4 * 7) hist[Math.round(lumAt(q))]++
    var bgL = 0
    for (var v = 1; v < 256; v++) if (hist[v] > hist[bgL]) bgL = v
    var gap = Math.max(2, Math.round(W * 0.003)), minLen = Math.round(W * 0.09)
    var runs = []
    for (var y = 0; y < H; y++) {
      var row = y * W * 4, x = 0
      var on = function (x) {
        var i = row + x * 4, r = px[i], gg = px[i + 1], b = px[i + 2]
        var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b)
        return Math.abs(lumAt(i) - bgL) > 14 || (mx > 40 && (mx - mn) / mx > 0.25)
      }
      while (x < W) {
        if (!on(x)) { x++; continue }
        var x0 = x, last = x, n = 0
        while (x < W && x - last <= gap) { if (on(x)) { last = x; n++ } x++ }
        if (last - x0 + 1 >= minLen && n / (last - x0 + 1) > 0.7) runs.push([y, x0, last])
        x = last + 1
      }
    }
    // 위아래로 이어지는 줄끼리 묶기
    var open = [], rects = []
    runs.forEach(function (r) {
      var y = r[0], m = null
      for (var k = 0; k < open.length; k++) {
        var o = open[k]
        if (o.y1 >= y - 1 && Math.abs(o.x0 - r[1]) < W * 0.015 && Math.abs(o.x1 - r[2]) < W * 0.015) { m = o; break }
      }
      if (m) { m.y1 = y; m.x0 = Math.min(m.x0, r[1]); m.x1 = Math.max(m.x1, r[2]) }
      else open.push({ x0: r[1], x1: r[2], y0: y, y1: y })
      open = open.filter(function (o) { if (o.y1 < y - 1) { rects.push(o); return false } return true })
    })
    rects = rects.concat(open)
    // 막대 높이: 글자 한 줄 정도 (구분선·버튼·큰 상자는 뺀다)
    return rects.filter(function (o) {
      var h = o.y1 - o.y0 + 1
      return h >= Math.max(8, H * 0.008) && h <= H * 0.035 && (o.x1 - o.x0) > h * 2
    }).map(function (o) { return [o.x0, o.y0, o.x1, o.y1] })
  }
  // progress(0~1)
  function read(files, progress) {
    var worker, pages = [], i = 0
    progress = progress || function () {}
    return loadScript('/ocr/tesseract.min.js').then(function () {
      return Tesseract.createWorker(['kor', 'eng'], 1, {
        workerPath: '/ocr/worker.min.js',
        corePath: '/ocr/core',
        langPath: '/ocr/lang',
        logger: function (m) {
          var base = 0.25
          if (m.status === 'recognizing text') progress(base + (1 - base) * (i + m.progress) / files.length)
          else if (m.progress != null) progress(base * m.progress)
        },
      })
    }).then(function (w) {
      worker = w
      return worker.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' })
    }).then(function next() {
      if (i >= files.length) return
      return prep(files[i]).then(function (c) {
        return worker.recognize(c, {}, { blocks: true }).then(function (res) {
          var words = []
          ;(res.data.blocks || []).forEach(function (b) {
            b.paragraphs.forEach(function (p) {
              p.lines.forEach(function (l) {
                l.words.forEach(function (w) {
                  var t = (w.text || '').trim()
                  if (t) words.push([t, w.bbox.x0, w.bbox.y0, w.bbox.x1, w.bbox.y1, Math.round(w.confidence)])
                })
              })
            })
          })
          pages.push({ w: c.width, h: c.height, words: words, bars: c.bars || [] })
          i++
          progress(0.25 + 0.75 * i / files.length)
          return next()
        })
      })
    }).then(function () {
      worker.terminate()
      return pages
    }, function (e) {
      if (worker) worker.terminate()
      throw e
    })
  }

  // 캡처 글자에서 "12월" 같은 달 찾기 (여러 장이면 처음 찾은 달)
  function guessMonth(pages) {
    for (var p = 0; p < (pages || []).length; p++) {
      var v = monthOf(pages[p])
      if (v) return v
    }
    return null
  }
  // 한 장에서 달 찾기, 못 찾으면 null
  function monthOf(pg) {
    var ws = pg.words.slice().sort(function (a, b) { return a[2] - b[2] })
    for (var k = 0; k < ws.length; k++) {
      var m = /^(?:\d{4}[.년/\s]*)?(\d{1,2})월/.exec(ws[k][0]) || /^(\d{4})[./](\d{1,2})$/.exec(ws[k][0])
      if (m) { var v = +(m[2] || m[1]); if (v >= 1 && v <= 12) return v }
      // "12" "월"처럼 따로 읽힌 경우
      // tesseract는 "12" 상자를 "월" 글자까지 겹쳐 잡기도 한다 → "월"이 숫자 시작보다 오른쪽이고 바로 붙어 있으면 된다
      var n = /^(\d{1,2})$/.exec(ws[k][0])
      if (n && +n[1] >= 1 && +n[1] <= 12) {
        var h = ws[k][4] - ws[k][2]
        var nx = ws.filter(function (o) { return /^월/.test(o[0]) && Math.abs((o[2] + o[4]) / 2 - (ws[k][2] + ws[k][4]) / 2) < h && o[1] > ws[k][1] && o[1] - ws[k][3] < h * 1.5 })[0]
        if (nx) return +n[1]
      }
      var en = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(ws[k][0])
      if (en) return 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(en[1].toLowerCase()) / 3 + 1
    }
    // 달력 위에 "12"만 크게 쓰는 앱: 날짜 숫자보다 훨씬 큰 1~12 숫자가 날짜들보다 위에 있으면 그 달
    var nums = pg.words.filter(function (w) { return /^\d{1,2}$/.test(w[0]) })
    if (nums.length >= 8) {
      var hs = nums.map(function (w) { return w[4] - w[2] }).sort(function (a, b) { return a - b })
      var mh = hs[hs.length >> 1]
      var big = nums.filter(function (w) { return +w[0] >= 1 && +w[0] <= 12 && w[4] - w[2] > mh * 1.6 })
        .sort(function (a, b) { return a[2] - b[2] })[0]
      if (big && nums.filter(function (w) { return w[2] < big[2] && w !== big }).length === 0) return +big[0]
    }
    return null
  }

  // ---------- 날짜 칸 찾기 ----------
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y }); return s.length ? s[s.length >> 1] : 0 }
  function fit(pts) { // 최소제곱 y = a + b x
    var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0
    pts.forEach(function (p) { sx += p[0]; sy += p[1]; sxx += p[0] * p[0]; sxy += p[0] * p[1] })
    var d = n * sxx - sx * sx
    if (!d) return null
    var b = (n * sxy - sx * sy) / d
    return { a: (sy - b * sx) / n, b: b }
  }
  // 한 장의 캡처에서 그 달 날짜별 글자 → { 날짜: '글자' }, 못 찾으면 null
  function page(pg, year, month) {
    var days = new Date(year, month, 0).getDate()
    var first = new Date(year, month - 1, 1).getDay()
    var W = pg.words.map(function (w) {
      return { t: w[0], x0: w[1], y0: w[2], x1: w[3], y1: w[4], c: w[5], xc: (w[1] + w[3]) / 2, yc: (w[2] + w[4]) / 2 }
    })
    var nums = W.filter(function (w) {
      var m = /^(\d{1,2})일?$/.exec(w.t)
      if (!m) return false
      w.v = +m[1]
      return w.v >= 1 && w.v <= 31
    })
    if (nums.length < 3) return null
    // 줄(주) 나누기
    var hgt = median(nums.map(function (w) { return w.y1 - w.y0 })) || 10
    // 날짜 숫자는 글자 크기가 같다: 일정 글자 속 작은 숫자(JLPT N3의 3 등)나 큰 달 제목은 빼야 주 순서가 밀리지 않는다
    nums = nums.filter(function (w) { var h = w.y1 - w.y0; return h >= hgt * 0.75 && h <= hgt * 1.6 })
    if (nums.length < 3) return null
    var rows = []
    nums.slice().sort(function (a, b) { return a.yc - b.yc }).forEach(function (w) {
      var r = rows[rows.length - 1]
      if (r && Math.abs(w.yc - r.y) < hgt * 0.7) { r.ws.push(w); r.y = (r.y * (r.ws.length - 1) + w.yc) / r.ws.length }
      else rows.push({ y: w.yc, ws: [w] })
    })
    // 줄 번호(몇째 주): 날짜가 3개 이상 있는 줄 간격으로 정한다.
    // 달력 안 "12월" 글자, 일정 속 "12시"·"11시" 같은 숫자가 따로 한 줄로 잡혀도 주 순서가 밀리지 않게,
    // 그 간격에 맞지 않는 줄은 버린다.
    var strong = rows.filter(function (r) { return r.ws.length >= 3 })
    if (strong.length >= 2) {
      var gaps = []
      for (var gi = 1; gi < strong.length; gi++) gaps.push(strong[gi].y - strong[gi - 1].y)
      var gmin = Math.min.apply(null, gaps)
      var gap = median(gaps.map(function (d) { return d / Math.max(1, Math.round(d / gmin)) }))
      rows = rows.filter(function (r) {
        var n = (r.y - strong[0].y) / gap
        if (Math.abs(n - Math.round(n)) > 0.2) return false
        r.k = Math.round(n)
        return true
      })
      rows.forEach(function (r) { r.ws.forEach(function (w) { w.k = r.k }) })
      nums = [].concat.apply([], rows.map(function (r) { return r.ws }))
    } else rows.forEach(function (r, k) { r.ws.forEach(function (w) { w.k = k }) })

    var best = null
    ;[first, (first + 6) % 7].forEach(function (off, si) { // 일요일 시작, 월요일 시작 둘 다 해보기
      var votes = {}
      nums.forEach(function (w) {
        var idx = w.v + off - 1, s = w.k - Math.floor(idx / 7)
        votes[s] = (votes[s] || 0) + 1
      })
      Object.keys(votes).forEach(function (s) {
        s = +s
        var inl = nums.filter(function (w) { return w.k - Math.floor((w.v + off - 1) / 7) === s })
        // 칸 가로 위치가 고르게 맞는 것만
        for (var it = 0; it < 2; it++) {
          var fx = fit(inl.map(function (w) { return [(w.v + off - 1) % 7, w.xc] }))
          if (!fx || fx.b <= 0) return
          inl = inl.filter(function (w) { return Math.abs(fx.a + fx.b * ((w.v + off - 1) % 7) - w.xc) < fx.b * 0.4 })
          if (inl.length < 3) return
        }
        var score = inl.length - si * 0.5
        if (!best || score > best.score) best = { score: score, off: off, inl: inl, fx: fx }
      })
    })
    if (!best || best.inl.length < 4) return null
    var off = best.off, fx = best.fx, inl = best.inl
    var weekOf = function (w) { return Math.floor((w.v + off - 1) / 7) }
    var fy = fit(inl.map(function (w) { return [weekOf(w), w.y0] }))
    var weeks = {}
    inl.forEach(function (w) { weeks[weekOf(w)] = 1 })
    var realRows = !(!fy || Object.keys(weeks).length < 2 || fy.b <= 0)
    if (!realRows) {
      fy = { a: median(inl.map(function (w) { return w.y0 })) - fx.b * 1.3 * weekOf(inl[0]), b: fx.b * 1.3 }
    }
    var colW = fx.b, rowH = fy.b
    var top = fy.a - rowH * 0.12, left = fx.a - colW / 2
    // 폰 달력은 보통 화면 가로를 7칸으로 나눈다: 그러면 숫자가 칸 왼쪽에 붙어 있어도 칸 경계는 화면 기준
    if (Math.abs(colW * 7 - pg.w) < pg.w * 0.06) {
      var gl = (pg.w - colW * 7) / 2
      var k0 = Math.round((left - gl) / colW)
      if (Math.abs(left - gl - k0 * colW) < colW * 0.45) left = gl + k0 * colW
    }
    var lastWeek = Math.floor((days + off - 1) / 7)
    // 칸 위치를 믿어도 되는지: 그 달 모든 날짜 칸이 캡처 안에 들어오고, 읽힌 날짜 숫자가 고르게 맞아야 한다
    var why = ''
    var colsSeen = {}
    inl.forEach(function (w) { colsSeen[(w.v + off - 1) % 7] = 1 })
    var res = inl.map(function (w) { return Math.abs(fx.a + fx.b * ((w.v + off - 1) % 7) - w.xc) / colW })
    if (!realRows || Object.keys(weeks).length < 3) why = 'rows'
    else if (inl.length < Math.max(7, days * 0.3)) why = 'few'
    else if (Object.keys(colsSeen).length < 5) why = 'cols'
    else if (median(res) > 0.15) why = 'fit'
    else if (left < -colW * 0.35 || left + colW * 7 > pg.w + colW * 0.35) why = 'x'
    else if (top < -rowH * 0.4 || top + rowH * (lastWeek + 1) > pg.h + rowH * 0.6) why = 'y'
    var out = {}
    W.forEach(function (w) {
      if (inl.indexOf(w) >= 0) return
      var r = Math.floor((w.yc - top) / rowH), c = Math.floor((w.xc - left) / colW)
      if (r < 0 || r > lastWeek || c < 0 || c > 6) return
      var d = r * 7 + c - off + 1
      if (d < 1 || d > days) return
      var t = w.t.replace(/[^0-9A-Za-z가-힣:~\-./()]/g, '')
      if (!t) return
      if (/^\d{1,2}일?$/.test(t) && (w.y0 - (top + r * rowH)) < rowH * 0.3) return // 날짜 숫자(겹쳐 읽힘, 지난/다음 달)
      if (w.c < 30 && !/[가-힣]{2}|[A-Za-z]{3}|\d{1,2}:\d{2}/.test(t)) return // 흐릿한 잡티
      ;(out[d] = out[d] || []).push(w)
    })
    var txt = {}
    Object.keys(out).forEach(function (d) {
      var ws = out[d].sort(function (a, b) { return Math.abs(a.yc - b.yc) < hgt * 0.6 ? a.x0 - b.x0 : a.yc - b.yc })
      // 글자 사이가 붙어 있으면 띄어쓰기 없이 ("종 강 파티" → "종강 파티")
      txt[d] = ws.reduce(function (str, w, i) {
        var prev = ws[i - 1]
        var gap = prev && Math.abs(prev.yc - w.yc) < hgt * 0.6 ? w.x0 - prev.x1 : Infinity
        return str + (i === 0 ? '' : gap < (w.y1 - w.y0) * 0.5 ? '' : ' ') + w.t
      }, '')
    })
    // 확인 필요한 날짜 (B5 "?" 배지용, 위 글자 결과는 바꾸지 않는다)
    //   low 알아볼 수 없는 글자이거나 OCR 확신도가 낮음 · bar 글자 없이 막대만 있음 · clip 캡처 가장자리에 칸이 잘림
    var unsure = {}
    Object.keys(out).forEach(function (d) {
      var ws = out[d], t = txt[d].replace(/\s+/g, '')
      var conf = ws.reduce(function (s, w) { return s + w.c }, 0) / ws.length
      if (!/[가-힣]{2}|[A-Za-z]{3}|\d{1,2}:\d{2}|\d{1,2}시/.test(t) || conf < 60) unsure[d] = 'low'
    })
    // 여러 날에 걸친 일정 막대: 막대가 칸의 절반 이상 지나가는 날짜는 모두 일정 있음.
    // 글자는 막대 안에서 읽힌 것(보통 첫날 칸)을 그대로 쓰고, 없으면 '일정 있음'
    ;(pg.bars || []).forEach(function (b) {
      var yc = (b[1] + b[3]) / 2, r = Math.floor((yc - top) / rowH)
      if (r < 0 || r > lastWeek) return
      if (yc - (top + r * rowH) < rowH * 0.3) return // 날짜 숫자 줄(오늘 표시 등)은 막대가 아니다
      var c0 = Math.max(0, Math.floor((b[0] - left) / colW)), c1 = Math.min(6, Math.floor((b[2] - left) / colW))
      var span = []
      for (var c = c0; c <= c1; c++) {
        var cl = left + c * colW, cover = Math.min(b[2], cl + colW) - Math.max(b[0], cl)
        if (cover < colW * 0.5) continue
        var d = r * 7 + c - off + 1
        if (d >= 1 && d <= days) span.push(d)
      }
      if (span.length < 2) return
      var inside = W.filter(function (w) { return w.xc >= b[0] && w.xc <= b[2] && w.yc >= b[1] - hgt * 0.3 && w.yc <= b[3] + hgt * 0.3 && inl.indexOf(w) < 0 })
        .sort(function (a, b) { return a.x0 - b.x0 }).map(function (w) { return w.t }).join(' ').replace(/[^0-9A-Za-z가-힣:~\-./() ]/g, '').trim()
      var label = inside || '일정 있음'
      span.forEach(function (d) {
        if (!inside && !txt[d]) unsure[d] = 'bar'
        if (!txt[d]) txt[d] = label
        else if (txt[d].indexOf(label) < 0 && !inside) return
        else if (txt[d].indexOf(label) < 0) txt[d] += ' ' + label
      })
    })
    // 날짜별 칸 (캡처 크기 대비 비율 x, y, w, h)
    var cells = {}
    for (var d = 1; d <= days; d++) {
      var idx = d + off - 1
      cells[d] = [(left + (idx % 7) * colW) / pg.w, (top + Math.floor(idx / 7) * rowH) / pg.h, colW / pg.w, rowH / pg.h]
      var cx = left + (idx % 7) * colW, cy = top + Math.floor(idx / 7) * rowH
      var vis = Math.max(0, Math.min(cx + colW, pg.w) - Math.max(cx, 0)) * Math.max(0, Math.min(cy + rowH, pg.h) - Math.max(cy, 0)) / (colW * rowH)
      if (vis < 0.85) unsure[d] = 'clip'
    }
    return { found: inl.length, days: txt, cells: cells, sure: !why, why: why, monday: off !== first, unsure: unsure }
  }
  // 그 달 캡처인지: 캡처에 달이 적혀 있으면 그 달만, 안 적혀 있으면 칸 위치로만 판단
  function pageFor(pg, year, month) {
    var mo = monthOf(pg)
    if (mo && mo !== month) return { other: mo }
    return page(pg, year, month)
  }
  // 여러 장 합치기 → { 날짜: '글자' }, 하나도 못 찾으면 null
  // 다른 달 캡처나 칸 위치가 확실하지 않은 캡처는 글자도 쓰지 않는다 (엉뚱한 날짜에 일정이 들어가지 않게)
  function analyze(pages, year, month) {
    var all = null
    ;(pages || []).forEach(function (pg) {
      var r = pageFor(pg, year, month)
      if (!r || !r.sure) return
      all = all || {}
      Object.keys(r.days).forEach(function (d) { all[d] = all[d] ? all[d] + ' · ' + r.days[d] : r.days[d] })
    })
    return all
  }
  // 확인 필요한 날짜 → { 날짜: 'low' | 'bar' | 'clip' }
  // analyze가 쓰는 캡처(그 달, 칸 위치 확실)만 본다. 칸이 잘린 날짜는 다른 캡처에 온전히 찍혀 있으면 빼준다
  function unsure(pages, year, month) {
    var bad = {}, whole = {}
    ;(pages || []).forEach(function (pg) {
      var r = pageFor(pg, year, month)
      if (!r || !r.sure) return
      Object.keys(r.cells).forEach(function (d) {
        var u = r.unsure[d]
        if (u !== 'clip') whole[d] = 1
        if (u && (!bad[d] || bad[d] === 'clip')) bad[d] = u
      })
    })
    Object.keys(bad).forEach(function (d) { if (bad[d] === 'clip' && whole[d]) delete bad[d] })
    return bad
  }
  // 캡처마다 날짜 칸 위치 → [{ sure, cells: { 날짜: [x, y, w, h] }, other, why }]
  function align(pages, year, month) {
    return (pages || []).map(function (pg) {
      var r = pageFor(pg, year, month)
      if (!r) return { sure: false, why: 'none' }
      if (r.other) return { sure: false, why: 'month', other: r.other }
      return { sure: r.sure, why: r.why, cells: r.sure ? r.cells : null, monday: r.monday, ar: pg.w / pg.h }
    })
  }

  return { saveCaps: saveCaps, loadCaps: loadCaps, clearCaps: clearCaps, snapshot: snapshot, read: read, guessMonth: guessMonth, analyze: analyze, unsure: unsure, align: align }
})()
