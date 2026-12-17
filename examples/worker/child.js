console.log(`عملية فرعية بدأت · PID ${process.pid}`);

let counter = 0;
const timer = setInterval(() => {
  counter += 1;
  console.log(`العملية الفرعية تعمل · نبضة ${counter} · PID ${process.pid}`);
  if (counter >= 6) {
    clearInterval(timer);
    console.log('العملية الفرعية أنهت عملها.');
    process.exit(0);
  }
}, 700);

process.on('SIGTERM', () => {
  console.log('العملية الفرعية تلقت إشارة إيقاف.');
  clearInterval(timer);
  process.exit(0);
});
