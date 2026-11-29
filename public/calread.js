// 캘린더 캡처 읽기 (B3 → B4 → B5)
// - B3에서 고른 캡처는 브라우저 안(IndexedDB)에만 저장한다. 서버로 보내지 않는다.
// - B4에서 tesseract.js(사이트 안 /ocr/)로 글자와 위치를 읽는다.
// - B5에서 고른 달에 맞춰 날짜 칸을 찾고, 칸 안에 글자가 있으면 그날은 일정 있음.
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
            var v = col[k] ? 255 : Math.max(0, Math.min(255, 255 - (lum[k] - bg) / (255 - bg) * 255))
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
          pages.push({ w: c.width, h: c.height, words: words })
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

  // 캡처 글자에서 "12월" 같은 달 찾기
  function guessMonth(pages) {
    for (var p = 0; p < pages.length; p++) {
      var ws = pages[p].words.slice().sort(function (a, b) { return a[2] - b[2] })
      for (var k = 0; k < ws.length; k++) {
        var m = /^(?:\d{4}[.년/\s]*)?(\d{1,2})월/.exec(ws[k][0]) || /^(\d{4})[./](\d{1,2})$/.exec(ws[k][0])
        if (m) { var v = +(m[2] || m[1]); if (v >= 1 && v <= 12) return v }
        // "12" "월"처럼 따로 읽힌 경우
        var n = /^(\d{1,2})$/.exec(ws[k][0])
        if (n && +n[1] >= 1 && +n[1] <= 12) {
          var h = ws[k][4] - ws[k][2]
          // tesseract는 "12" 상자를 "월" 글자까지 겹쳐 잡기도 한다 → "월"이 숫자 시작보다 오른쪽이고 바로 붙어 있으면 된다
          var nx = ws.filter(function (o) { return /^월/.test(o[0]) && Math.abs((o[2] + o[4]) / 2 - (ws[k][2] + ws[k][4]) / 2) < h && o[1] > ws[k][1] && o[1] - ws[k][3] < h * 1.5 })[0]
          if (nx) return +n[1]
        }
        var en = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(ws[k][0])
        if (en) return 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(en[1].toLowerCase()) / 3 + 1
      }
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
    var rows = []
    nums.slice().sort(function (a, b) { return a.yc - b.yc }).forEach(function (w) {
      var r = rows[rows.length - 1]
      if (r && Math.abs(w.yc - r.y) < hgt * 0.7) { r.ws.push(w); r.y = (r.y * (r.ws.length - 1) + w.yc) / r.ws.length }
      else rows.push({ y: w.yc, ws: [w] })
    })
    rows.forEach(function (r, k) { r.ws.forEach(function (w) { w.k = k }) })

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
    if (!fy || Object.keys(weeks).length < 2 || fy.b <= 0) {
      fy = { a: median(inl.map(function (w) { return w.y0 })) - fx.b * 1.3 * weekOf(inl[0]), b: fx.b * 1.3 }
    }
    var colW = fx.b, rowH = fy.b
    var top = fy.a - rowH * 0.12, left = fx.a - colW / 2
    var lastWeek = Math.floor((days + off - 1) / 7)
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
    var res = {}
    Object.keys(out).forEach(function (d) {
      var ws = out[d].sort(function (a, b) { return Math.abs(a.yc - b.yc) < hgt * 0.6 ? a.x0 - b.x0 : a.yc - b.yc })
      // 글자 사이가 붙어 있으면 띄어쓰기 없이 ("종 강 파티" → "종강 파티")
      res[d] = ws.reduce(function (str, w, i) {
        var prev = ws[i - 1]
        var gap = prev && Math.abs(prev.yc - w.yc) < hgt * 0.6 ? w.x0 - prev.x1 : Infinity
        return str + (i === 0 ? '' : gap < (w.y1 - w.y0) * 0.5 ? '' : ' ') + w.t
      }, '')
    })
    return { found: inl.length, days: res }
  }
  // 여러 장 합치기 → { 날짜: '글자' }, 하나도 못 찾으면 null
  function analyze(pages, year, month) {
    var all = null
    ;(pages || []).forEach(function (pg) {
      var r = page(pg, year, month)
      if (!r) return
      all = all || {}
      Object.keys(r.days).forEach(function (d) { all[d] = all[d] ? all[d] + ' · ' + r.days[d] : r.days[d] })
    })
    return all
  }

  return { saveCaps: saveCaps, loadCaps: loadCaps, read: read, guessMonth: guessMonth, analyze: analyze }
})()
