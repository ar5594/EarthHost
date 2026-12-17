import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const intervalMs = Math.max(1000, Number(process.env.INTERVAL_MS) || 4000);
let ticks = 0;
let child = null;
let childTimer = null;

console.log(`عامل الخلفية بدأ · كل ${intervalMs}ms`);

function tick() {
  ticks += 1;
  const load = process.cpuUsage();
  console.log(`مهمة رقم ${ticks} · ${new Date().toISOString()}`);

  if (ticks % 3 === 0) {
    console.warn(`تحذير دوري تجريبي (stderr) · CPU time ${load.user + load.system}µs`);
  }

  if (ticks % 5 === 0 && !child) {
    const childPath = path.join(__dirname, 'child.js');
    child = spawn(process.execPath, [childPath], {
      cwd: __dirname,
      windowsHide: true,
      stdio: 'inherit'
    });
    console.log(`تم تشغيل عملية فرعية مؤقتة PID ${child.pid}`);
    child.on('close', (code) => {
      console.log(`العملية الفرعية انتهت بالكود ${code}`);
      child = null;
    });
    childTimer = setTimeout(() => {
      if (child) child.kill();
    }, 9000);
  }
}

const timer = setInterval(tick, intervalMs);
tick();

function shutdown() {
  console.log('إيقاف العامل...');
  clearInterval(timer);
  if (childTimer) clearTimeout(childTimer);
  if (child) child.kill();
  setTimeout(() => process.exit(0), 250).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
