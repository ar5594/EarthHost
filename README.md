# EarthHost

لوحة تحكم محلية لإدارة مشاريع Node.js على Windows. تعمل على جهازك فقط، تدير
المشاريع في الخلفية، وتعرض حالتها ومواردها وسجلاتها لحظياً.

A local, offline control panel for Node.js projects on Windows, wrapped in a
dedicated WebView2 desktop window with a tray icon and Windows error toasts.

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-3c873a)
![Platform](https://img.shields.io/badge/Platform-Windows-0078d4)
![License](https://img.shields.io/badge/License-MIT-blue)

<p align="center">
  <img src="public/assets/host-panel-logo.png" alt="شعار EarthHost" width="120">
</p>

---

## صور الواجهة

![لوحة التحكم - الوضع الداكن](docs/screenshots/dashboard-dark.png)

| الوضع الفاتح | مركز النظام |
|--------------|-------------|
| ![الوضع الفاتح](docs/screenshots/dashboard-light.png) | ![مركز النظام](docs/screenshots/system-center.png) |

![نافذة إضافة مشروع](docs/screenshots/add-project.png)

### عرض متحرك (GIF)

![جولة في اللوحة: تبديل المشاريع والإيقاف والتشغيل ومركز النظام والوضع الفاتح](docs/screenshots/demo.gif)

---

## المزايا

- تشغيل وإيقاف وإعادة تشغيل مشاريع Node.js، مع إيقاف نظيف لشجرة العمليات كاملة.
- إعادة تشغيل تلقائية عند الانهيار بفاصل زمني متزايد (backoff).
- قياسات حية للمعالج والذاكرة على شكل رسم بياني ناعم، مع تنبيهات عند تجاوز الحدود.
- سجلات مباشرة لكل مشروع، مع بحث وفلترة (stdout / stderr / نظام) ومسح فوري.
- إضافة مشاريع من الواجهة، بما فيها رفع ملف أو مجلد مشروع إلى `uploads/`.
- نافذة تطبيق مستقلة عبر WebView2، مع تشغيل بنسخة واحدة ومراقبة ذاتية للمدير.
- أيقونة في شريط النظام تعرض الموارد وتتحكم باللوحة.
- إشعارات Windows أنيقة عند حدوث خطأ في أي مشروع.
- مركز النظام (System Center): زر ثابت يعرض التحذيرات الأمنية وحالة النظام والتشخيص وتقرير نسخ بدون أسرار.
- واجهة عربية/إنجليزية مع RTL/LTR، وثيم داكن/فاتح.
- تشغيل تلقائي مع تسجيل الدخول إلى Windows (اختياري).
- محلي بالكامل: لا اتصال خارجي، ولا خطوط أو مكتبات من CDN.
- كلمة مرور اختيارية عند فتح اللوحة على الشبكة.

## المتطلبات

- Windows 10/11
- Node.js 20 أو أحدث
- لا يحتاج صلاحيات مدير

## التثبيت والتشغيل

```powershell
git clone https://github.com/ar5594/EarthHost.git
cd EarthHost
npm install
copy config.example.json config.json
npm start
```

ثم افتح: <http://127.0.0.1:3789>

عند عدم وجود `config.json` ينشئ المدير ملفاً فارغاً تلقائياً. عند النسخ من
GitHub استخدم `config.example.json` كنقطة بداية.

### تشغيل النافذة المكتبية (exe)

يمكن تشغيل اللوحة في نافذة تطبيق مستقلة بلا شريط متصفح بواسطة
`NodeHostPanel.exe` (الاسم المعروض داخل التطبيق: **EarthHost**).

للبناء:

```powershell
npm run build:exe
```

يُبنى الملف من `scripts/launcher/NodeHostPanel.cs` باستخدام `csc.exe` المرفق
مع Windows، وتُنسخ ملفات WebView2 من `lib/webview2/` إلى جذر المشروع بجانب
الملف التنفيذي. لا يحتاج البناء إلى إنترنت.

- للنقر المزدوج: شغّل `NodeHostPanel.exe` بجانب `server.js`.
- لتشغيل اللوحة فقط دون فتح النافذة: `NodeHostPanel.exe --no-browser`.
- لإعدادات بديلة: عيّن `PANEL_CONFIG` أو استخدم `node server.js --config path.json`.

### التشغيل التلقائي

```powershell
npm run autostart:install     # يضيف اختصاراً في مجلد Startup
npm run autostart:uninstall   # يزيله
```

## بنية المشروع

```text
earthhost/
├─ server.js                    # نقطة الدخول: المدير + HTTP + القياسات
├─ config.example.json          # نموذج الإعدادات
├─ lib/
│  ├─ manager.js                # إدارة المشاريع ودورة حياتها
│  ├─ project.js                # تشغيل/إيقاف/إعادة تشغيل مشروع واحد
│  ├─ metrics.js                # جمع CPU/RAM عبر pidusage/pidtree
│  ├─ http-server.js            # خادم HTTP + WebSocket + واجهة API + المصادقة
│  ├─ config-store.js           # تحميل وحفظ config.json
│  ├─ log-store.js              # قراءة السجلات الحية
│  ├─ log-writer.js             # كتابة السجلات وتدويرها
│  ├─ line-splitter.js          # تقسيم مخرجات العملية إلى أسطر
│  ├─ util.js                   # أدوات مشتركة
│  └─ webview2/                 # DLLs لبناء المشغّل
├─ public/
│  ├─ index.html / app.js / styles.css / theme-init.js
│  ├─ login.html / login.js     # صفحة كلمة المرور (اختياري)
│  ├─ favicon.png
│  └─ assets/
│     ├─ i18n.js                # نصوص عربي/إنجليزي
│     ├─ host-panel-logo.gif|png
│     ├─ fonts/                 # IBM Plex Sans Arabic + JetBrains Mono
│     ├─ js/lottie_light.min.js
│     └─ stickers/              # رسوم Lottie أصلية
├─ scripts/
│  ├─ launcher/NodeHostPanel.cs # مشغّل Windows + نافذة WebView2 + شريط النظام
│  ├─ launcher/app.ico
│  ├─ build-exe.ps1
│  ├─ install-autostart.ps1 / uninstall-autostart.ps1
│  └─ start-hidden.vbs
├─ docs/
│  └─ screenshots/              # صور و GIF للواجهة (README)
├─ examples/                    # مشاريع تجريبية: website, worker, unstable
├─ LICENSE
└─ package.json
```

## الإعدادات (`config.json`)

| الحقل | الوصف | الافتراضي |
|-------|-------|-----------|
| `server.host` | عنوان الاستماع. `127.0.0.1` = محلي فقط | `127.0.0.1` |
| `server.port` | منفذ اللوحة | `3789` |
| `server.password` | كلمة مرور اختيارية (مطلوبة إن لم يكن العنوان محلياً) | `""` |
| `server.allowedHosts` | نطاقات مسموحة في ترويسة `Host` عند الاستماع على `127.0.0.1` (مثل نطاق reverse proxy على نفس الجهاز). تتطلب `server.password` | `[]` |
| `monitor.intervalMs` | فترة جمع القياسات | `2500` |
| `monitor.treeRefreshMs` | فترة تحديث شجرة العمليات | `10000` |
| `logs.directory` | مجلد السجلات | `logs` |
| `logs.maxFileSizeMB` | أقصى حجم لملف السجل قبل التدوير | `5` |
| `logs.maxFiles` | عدد الملفات المحفوظة لكل مشروع | `4` |
| `logs.maxDays` | مدة الاحتفاظ بالسجلات (أيام) | `14` |
| `logs.tailLines` | عدد الأسطر المحملة عند فتح السجل | `1000` |
| `limits.maxRunningProjects` | أقصى عدد مشاريع تعمل معاً (`0` = بدون حد). التشغيل الزائد يُرفض برسالة واضحة | `5` |
| `limits.allowSystemFolders` | السماح بتشغيل مجلدات النظام الحساسة (مثل `C:\Windows` و`Program Files`). ممنوع افتراضياً | `false` |

كل مشروع في `projects`:

| الحقل | الوصف |
|-------|-------|
| `id` | معرّف فريد (حروف إنجليزية صغيرة وأرقام و`-` و`_`) |
| `name` | اسم العرض |
| `script` | ملف الدخول (مثل `index.js`) |
| `cwd` | مجلد العمل. المسارات النسبية تُحسب من مجلد اللوحة |
| `memoryLimitMB` | حد ذاكرة Node.js للمشروع (`--max-old-space-size`). `0` = بدون حد |
| `args` | وسائط سطر الأوامر |
| `env` | متغيرات بيئة إضافية |
| `autoStart` | تشغيل تلقائي مع بدء المدير |
| `restart.enabled` | إعادة التشغيل عند الانهيار |
| `restart.maxAttempts` | أقصى عدد محاولات قبل التوقف |
| `restart.initialDelayMs` / `maxDelayMs` | تأخير البداية والحد الأقصى للـ backoff |
| `restart.resetAfterMs` | مدة استقرار تعيد عدّاد المحاولات |
| `alerts.memoryMB` / `cpuPercent` | حد التنبيه (0 = معطّل) |
| `alerts.autoRestart` | إعادة تشغيل عند تجاوز الحد |
| `alerts.cooldownMs` | فترة تهدئة التنبيهات |

## واجهة API (محلية فقط)

| الطريقة | المسار | الوظيفة |
|---------|--------|---------|
| `GET` | `/api/state` | الحالة الكاملة (المشاريع + القياسات) |
| `POST` | `/api/projects` | إضافة مشروع |
| `PUT` | `/api/projects/:id` | تعديل مشروع |
| `DELETE` | `/api/projects/:id` | حذف مشروع |
| `POST` | `/api/projects/:id/start` | تشغيل |
| `POST` | `/api/projects/:id/stop` | إيقاف |
| `POST` | `/api/projects/:id/restart` | إعادة تشغيل |
| `GET` | `/api/projects/:id/logs` | قراءة السجلات |
| `DELETE` | `/api/projects/:id/logs` | مسح السجلات |
| `GET` | `/api/events` | أحداث الأخطاء للإشعارات |
| `GET` | `/api/system` | معلومات النظام والتحذيرات والتشخيص (بدون أسرار) |
| `POST` | `/api/actions/start-all` | تشغيل الكل |
| `POST` | `/api/actions/stop-all` | إيقاف الكل |
| `POST` | `/api/shutdown` | إغلاق المدير |
| `POST` | `/api/login` | تسجيل الدخول عند تفعيل كلمة المرور |

أمثلة:

```powershell
Invoke-RestMethod http://127.0.0.1:3789/api/state
Invoke-RestMethod -Method Post http://127.0.0.1:3789/api/projects/website-demo/restart
```

## الأمان

- اللوحة محلية افتراضياً (`127.0.0.1`) ولا ترسل أي بيانات خارج الجهاز.
- كلمة المرور اختيارية افتراضياً. بدونها يستطيع أي برنامج محلي الوصول إلى
  واجهة الإدارة (بما فيها `/api/run-folder` الذي يشغّل أي مجلد على الجهاز).
  تظهر تحذيرات في الطرفية والواجهة عند غيابها. لعزل اللوحة، عيّن
  `server.password` في `config.json`.
- عند تغيير `server.host` إلى عنوان غير محلي، تُشترط كلمة مرور، ويُفضّل وضع
  اللوحة خلف reverse proxy مع HTTPS.
- إذا وضعت اللوحة خلف reverse proxy على نفس الجهاز، اجعل الـ proxy يضيف ترويسة
  `X-Forwarded-For` أو `X-Real-IP` أو `Forwarded`. عند وجود أي منها لا يُعتبر الطلب
  محلياً، ويحتاج `/api/events` إلى جلسة صالحة.
- إن كان نطاق الـ proxy يختلف عن `127.0.0.1`، أضفه إلى `server.allowedHosts`
  مع كلمة مرور؛ غير ذلك يرفض الخادم الطلب بـ 403.
- الاتصال بالشبكة عبر HTTP بدون TLS، لذلك لا تستخدم كلمة مرور تكررها في خدمات أخرى.

## استكشاف الأخطاء

| المشكلة | الحل |
|---------|------|
| المنفذ 3789 مستخدم | غيّر `server.port` في `config.json` |
| مشروع يظهر `crashed` فوراً | راجع آخر أسطر stderr؛ غالباً `cwd` أو `script` غير صحيح |
| لا تظهر القياسات | انتظر 2.5 ثانية؛ المشروع يجب أن يكون `running` |
| اللوحة لا تفتح من الـ exe | تأكد أن `NodeHostPanel.exe` بجانب `server.js` وأن Node.js مثبت |
| نسيت كلمة المرور | أغلق المدير وعدّل `server.password` في `config.json` |

## الترخيص

كود المشروع تحت ترخيص [MIT](LICENSE).

تراخيص الأصول: الخطوط SIL OFL 1.1، lottie-web MIT، أيقونات Lucide ISC،
الستكرات CC0. التفاصيل في [public/assets/README.md](public/assets/README.md).
