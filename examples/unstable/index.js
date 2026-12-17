console.log('مشروع تجريبي غير مستقر بدأ...');
console.log('سيتعطل بعد 4 ثوانٍ لاختبار إعادة التشغيل التلقائي و backoff.');

setTimeout(() => {
  console.error('خطأ متعمد: قاعدة البيانات غير متاحة (اختبار تعطل).');
  process.exit(1);
}, 4000);

const timer = setInterval(() => {
  console.log('ما زلت أعمل...');
}, 1000);

process.on('SIGTERM', () => {
  clearInterval(timer);
  console.log('تم إيقاف المشروع قبل التعطل.');
  process.exit(0);
});
