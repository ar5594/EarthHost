import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { ConfigStore } from './lib/config-store.js';
import { ProjectManager } from './lib/manager.js';
import { MetricsCollector } from './lib/metrics.js';
import { PanelHttpServer } from './lib/http-server.js';
import { AppError } from './lib/util.js';

function parseArguments(argv) {
  const result = { config: null, open: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--open') result.open = true;
    else if (arg === '--config' && argv[index + 1]) {
      result.config = argv[++index];
    } else if (arg.startsWith('--config=')) {
      result.config = arg.slice('--config='.length);
    }
  }
  return result;
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Opening the browser is a convenience only.
  }
}

function printBanner(url, configPath, networkWarning, noPassword) {
  console.log('');
  console.log('  ┌──────────────────────────────────────────────┐');
  console.log('  │            EarthHost                         │');
  console.log('  └──────────────────────────────────────────────┘');
  console.log(`  الواجهة:    ${url}`);
  console.log(`  الإعدادات:  ${configPath}`);
  console.log('  للإيقاف:    Ctrl+C');
  if (networkWarning) {
    console.log('');
    console.log('  ⚠ الواجهة مفتوحة على الشبكة عبر HTTP بدون TLS.');
    console.log('    استخدم كلمة مرور قوية، ويفضل reverse proxy مع HTTPS.');
  }
  if (noPassword) {
    console.log('');
    console.log('  ⚠ اللوحة تعمل بدون كلمة مرور.');
    console.log('    أي برنامج على هذا الجهاز يستطيع الوصول إلى واجهتها وتشغيل المشاريع.');
    console.log('    لإضافة كلمة مرور: عيّن server.password في config.json.');
  }
  console.log('');
}

const args = parseArguments(process.argv.slice(2));
const configPath = path.resolve(process.env.PANEL_CONFIG || args.config || 'config.json');

let configStore;
try {
  configStore = new ConfigStore(configPath);
} catch (error) {
  console.error('');
  console.error(`تعذر تحميل الإعدادات: ${error.message}`);
  console.error(`المسار: ${configPath}`);
  console.error('');
  process.exit(1);
}

const config = configStore.config;
const manager = new ProjectManager(configStore);
const metrics = new MetricsCollector(manager, {
  intervalMs: config.monitor.intervalMs,
  treeRefreshMs: config.monitor.treeRefreshMs
});

let panel;
let shuttingDown = false;
let prompting = false;

panel = new PanelHttpServer({
  configStore,
  manager,
  onShutdownRequested: () => gracefulShutdown('api')
});

metrics.on('sample', (states) => {
  panel.broadcast({ type: 'metrics', projects: states, now: Date.now() });
});

async function gracefulShutdown(reason) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log('');
  console.log('  جارٍ إيقاف المشاريع وإغلاق اللوحة...');
  metrics.stop();
  if (panel) panel.broadcastShutdown(true);

  try {
    await manager.close();
  } catch (error) {
    console.error(`[shutdown] ${error.message}`);
  }

  try {
    await panel?.close();
  } catch {
    // The HTTP server may already be closing.
  }

  console.log('  تم الإغلاق. لا توجد عمليات يديرها المدير الآن.');
  console.log('');
  setTimeout(() => process.exit(0), 200);
}

async function promptShutdown() {
  if (prompting || shuttingDown) return;
  prompting = true;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = (
      await rl.question(
        '\nإغلاق اللوحة:\n' +
          '  1) إيقاف كل المشاريع وإغلاق المدير\n' +
          '  2) ترك المشاريع والمدير يعملان في الخلفية\n' +
          'اختر [1/2] (افتراضي 1): '
      )
    ).trim();

    if (answer === '2') {
      console.log('');
      console.log('  المدير ما زال يعمل. المشاريع واللوقات مستمرة.');
      console.log('  اضغط Ctrl+C مرة أخرى لعرض الخيارات.');
      console.log('');
      return;
    }

    await gracefulShutdown('signal');
  } finally {
    rl.close();
    prompting = false;
  }
}

function handleSignal() {
  if (shuttingDown) return;
  if (!process.stdin.isTTY) {
    gracefulShutdown('signal').catch((error) => {
      console.error(error);
      process.exit(1);
    });
    return;
  }
  promptShutdown().catch((error) => {
    console.error(error);
    gracefulShutdown('signal');
  });
}

process.on('SIGINT', handleSignal);
process.on('SIGBREAK', handleSignal);
process.on('SIGTERM', () => {
  if (shuttingDown) return;
  if (process.stdin.isTTY) {
    promptShutdown().catch(() => gracefulShutdown('signal'));
  } else {
    gracefulShutdown('signal');
  }
});

process.on('unhandledRejection', (error) => {
  console.error('[unhandledRejection]', error);
});

process.on('uncaughtException', (error) => {
  console.error('[uncaughtException]', error);
});

try {
  const actualPort = await panel.listen();
  const browserHost = config.server.host === '0.0.0.0' ? '127.0.0.1' : config.server.host;
  const displayHost = browserHost.includes(':') ? `[${browserHost}]` : browserHost;
  const url = `http://${displayHost}:${actualPort}`;
  const isNetwork = config.server.host !== '127.0.0.1' && config.server.host !== 'localhost';

  printBanner(url, configPath, isNetwork, !config.server.password);
  if (args.open) openBrowser(url);

  metrics.start();
  manager.autoStart().catch((error) => {
    console.error('[autostart]', error);
  });
} catch (error) {
  if (error.code === 'EADDRINUSE') {
    console.error('');
    console.error(`المنفذ ${config.server.port} مستخدم بالفعل.`);
    console.error('غيّر server.port في config.json أو أوقف البرنامج الذي يستخدم المنفذ.');
    console.error('');
  } else if (error instanceof AppError) {
    console.error(error.message);
  } else {
    console.error('تعذر تشغيل اللوحة:', error);
  }
  process.exit(1);
}
