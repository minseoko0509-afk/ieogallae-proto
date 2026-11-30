// D1 "폰 캘린더 (.ics)": 일정 파일을 진짜 주소로 내려준다.
// iOS Safari는 text/calendar 주소를 열면 바로 '캘린더에 추가' 창을 띄우고,
// 안드로이드는 파일을 받아 캘린더 앱으로 연다.
//   /api/ics?title=연말 모임&start=20261210T103000Z&end=20261210T133000Z   (UTC)
export default function handler(req, res) {
  const q = req.query || {}
  const ok = (s) => typeof s === 'string' && /^\d{8}T\d{6}Z$/.test(s)
  if (!ok(q.start) || !ok(q.end)) {
    res.status(400).send('bad time')
    return
  }
  const title = String(q.title || '이어갈래? 모임').slice(0, 60).replace(/[\r\n]+/g, ' ').replace(/([,;\\])/g, '\\$1')
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ieogallae//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:ieogallae-' + q.start + '@ieogallae',
    'DTSTAMP:' + now,
    'DTSTART:' + q.start,
    'DTEND:' + q.end,
    'SUMMARY:' + title,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', 'inline; filename="ieogallae.ics"')
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).send(ics)
}
