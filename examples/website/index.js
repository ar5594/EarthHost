import http from 'node:http';

const port = Number(process.env.PORT || 43101);
const startedAt = new Date();

const page = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>موقع تجريبي</title></head>
<body style="font-family:Segoe UI,Tahoma,sans-serif;background:#0d1320;color:#e8eefc;padding:40px">
  <h1>الموقع التجريبي يعمل ✓</h1>
  <p>هذا المشروع مُدار من Node Host Panel.</p>
  <p>جرّب <code>/health</code> أو <code>/slow</code> أو <code>/error</code>.</p>
</body></html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, pid: process.pid, startedAt }));
    console.log(`health check من ${req.socket.remoteAddress}`);
    return;
  }

  if (url.pathname === '/slow') {
    const ms = Math.min(5000, Math.max(100, Number(url.searchParams.get('ms')) || 1500));
    console.log(`طلب بطيء: ${ms}ms`);
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`تم بعد ${ms}ms\n`);
    }, ms);
    return;
  }

  if (url.pathname === '/error') {
    console.error('خطأ تجريبي: تم طلب /error من العميل');
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('خطأ تجريبي\n');
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(page);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`الموقع التجريبي يعمل على http://127.0.0.1:${port}`);
});

const heartbeat = setInterval(() => {
  console.log(`heartbeat · الذاكرة ${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`);
}, 30000);
heartbeat.unref();

function shutdown() {
  console.log('إشارة إيقاف: إغلاق السيرفر...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
