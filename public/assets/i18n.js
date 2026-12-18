(function () {
  'use strict';

  var STORAGE_KEY = 'host-panel-lang';
  var DICT = {
    ar: {
      'actions.start': 'تشغيل',
      'actions.stop': 'إيقاف',
      'actions.restart': 'إعادة',
      'actions.edit': 'تعديل',
      'actions.delete': 'حذف',
      'actions.startAll': 'تشغيل الكل',
      'actions.stopAll': 'إيقاف الكل',
      'actions.restartAll': 'إعادة الكل',
      'actions.clear': 'مسح',
      'actions.cancel': 'إلغاء',
      'actions.save': 'حفظ',
      'actions.saving': 'حفظ...',
      'actions.close': 'إغلاق',
      'actions.add': 'إضافة مشروع',
      'actions.newProject': 'مشروع جديد',
      'actions.retry': 'إعادة المحاولة',
      'actions.refresh': 'تحديث',
      'actions.menu': 'إجراءات',
      'actions.theme': 'تبديل الوضع',
      'actions.shutdown': 'إغلاق اللوحة',
      'status.running': 'يعمل',
      'status.stopped': 'متوقف',
      'status.starting': 'يبدأ',
      'status.stopping': 'يتوقف',
      'status.crashed': 'انهار',
      'sidebar.projects': 'المشاريع',
      'sidebar.of': 'من',
      'sidebar.running': 'تعمل',
      'sidebar.empty': 'لا توجد مشاريع بعد',
      'sys.button': 'مركز النظام',
      'sys.title': 'مركز النظام',
      'sys.subtitle': 'الحالة والتحذيرات والتشخيص',
      'sys.refresh': 'تحديث',
      'sys.copyReport': 'نسخ تقرير التشخيص',
      'sys.reportTitle': 'تقرير تشخيص EarthHost',
      'sys.reportCopied': 'تم نسخ تقرير التشخيص',
      'sys.reportCopyFailed': 'تعذر نسخ التقرير',
      'sys.updated': 'آخر تحديث {time}',
      'sys.loading': 'جارٍ تحميل المعلومات...',
      'sys.loadError': 'تعذر تحميل معلومات النظام.',
      'sys.sec.security': 'الأمان والتحذيرات',
      'sys.sec.app': 'معلومات التطبيق',
      'sys.sec.status': 'حالة النظام',
      'sys.sec.diagnostics': 'التشخيص والسجلات',
      'sys.sec.about': 'عن EarthHost',
      'sys.level.info': 'معلومة',
      'sys.level.warning': 'تحذير',
      'sys.level.critical': 'حرج',
      'sys.warn.NO_PASSWORD': 'لا توجد كلمة مرور',
      'sys.warn.NO_PASSWORD.desc': 'أي برنامج على هذا الجهاز يستطيع الوصول إلى واجهة الإدارة وتشغيل المشاريع. عيّن server.password في config.json.',
      'sys.warn.NETWORK_EXPOSED': 'اللوحة مفتوحة على الشبكة',
      'sys.warn.NETWORK_EXPOSED.desc': 'الاستماع على {host} عبر HTTP بدون TLS. استخدم reverse proxy مع HTTPS.',
      'sys.warn.PROJECT_CRASHED': 'المشروع «{name}» متوقف بعد انهيار',
      'sys.warn.PROJECT_CRASHED.desc': 'توقف المشروع بعد انهيار. راجع سجلاته.',
      'sys.warn.PROJECT_ALERT': 'تنبيه على المشروع «{name}»',
      'sys.warn.PROJECT_ALERT.desc': 'تجاوز المشروع حدود الموارد أو أُعيد تشغيله.',
      'sys.warn.EVENTS_LOCAL': 'أحداث الأخطاء متاحة محلياً',
      'sys.warn.EVENTS_LOCAL.desc': 'طلبات /api/events من هذا الجهاز لا تحتاج جلسة (طلبات الـ proxy تحتاج جلسة).',
      'sys.warn.ALLOWED_HOSTS': 'نطاقات مسموحة: {count}',
      'sys.warn.ALLOWED_HOSTS.desc': 'الخادم يقبل Host لهذه النطاقات بالإضافة إلى 127.0.0.1.',
      'sys.warn.RUN_FOLDER_OPEN': 'تشغيل من مسار يقبل أي مجلد',
      'sys.warn.RUN_FOLDER_OPEN.desc': 'واجهة /api/run-folder تشغّل مجلدات خارج مجلد EarthHost. فعّل كلمة مرور قبل فتح اللوحة على الشبكة.',
      'sys.fact.password': 'كلمة مرور اللوحة',
      'sys.fact.passwordOn': 'مفعّلة',
      'sys.fact.passwordOff': 'غير مفعّلة',
      'sys.fact.listen': 'عنوان الاستماع',
      'sys.fact.listenLocal': 'محلي فقط · {host}:{port}',
      'sys.fact.listenNetwork': 'على الشبكة · {host}:{port}',
      'sys.fact.allowedHosts': 'النطاقات المسموحة',
      'sys.fact.allowedHostsNone': 'لا يوجد (127.0.0.1 فقط)',
      'sys.fact.apiAccess': 'الوصول إلى API',
      'sys.fact.apiOpen': 'أي برنامج محلي بدون تسجيل دخول',
      'sys.fact.apiLocked': 'يتطلب تسجيل الدخول',
      'sys.fact.runFolder': 'حماية المسارات وتشغيل المشاريع',
      'sys.fact.runFolderOpen': 'بدون تقييد: أي مجلد على الجهاز يمكن تشغيله',
      'sys.fact.events': 'أحداث الأخطاء (/api/events)',
      'sys.fact.eventsValue': 'محلي أو بجلسة صالحة؛ طلبات الـ proxy تحتاج جلسة',
      'sys.app.name': 'التطبيق',
      'sys.app.version': 'الإصدار',
      'sys.app.node': 'إصدار Node.js',
      'sys.app.os': 'نظام التشغيل',
      'sys.app.server': 'حالة الخادم',
      'sys.app.serverRunning': 'يعمل',
      'sys.app.serverStopped': 'متوقف',
      'sys.app.uptime': 'وقت التشغيل',
      'sys.app.pid': 'معرّف العملية (PID)',
      'sys.app.license': 'الترخيص',
      'sys.app.environment': 'البيئة',
      'sys.app.envValue': '{arch} · {platform} {release}',
      'sys.status.cpu': 'المعالج (CPU)',
      'sys.status.cpuValue': '{usage}% · {cores} أنوية',
      'sys.status.memory': 'الذاكرة (RAM)',
      'sys.status.memoryValue': '{used} من {total} ({percent}%)',
      'sys.status.panelMemory': 'ذاكرة اللوحة',
      'sys.status.heap': 'الكومة (Heap)',
      'sys.status.projects': 'إدارة المشاريع والعمليات',
      'sys.status.projectsValue': '{running} تعمل من {total} · {stopped} متوقفة',
      'sys.status.websocket': 'WebSocket',
      'sys.status.wsConnected': 'متصل',
      'sys.status.wsDisconnected': 'غير متصل',
      'sys.status.services': 'الخدمات الأساسية',
      'sys.status.svc.http': 'خادم HTTP',
      'sys.status.svc.manager': 'مدير المشاريع',
      'sys.status.svc.websocket': 'WebSocket',
      'sys.status.active': 'يعمل',
      'sys.status.inactive': 'متوقف',
      'sys.status.issues': 'الأخطاء والمشاكل الحالية',
      'sys.status.noIssues': 'لا توجد مشاكل حالياً',
      'sys.status.issuesCount': '{count} مشكلة تحتاج انتباه',
      'sys.diag.events': 'آخر الأحداث المهمة',
      'sys.diag.noEvents': 'لا توجد أحداث مسجلة',
      'sys.diag.projectErrors': 'أخطاء المشاريع',
      'sys.diag.noProjectErrors': 'لا توجد أخطاء في المشاريع',
      'sys.diag.kind.crash': 'انهيار',
      'sys.diag.kind.limit': 'تجاوز الحد',
      'sys.diag.kind.restart': 'إعادة تشغيل',
      'sys.about.desc': 'لوحة تحكم محلية لإدارة مشاريع Node.js على Windows. تعمل على جهازك فقط وتدير المشاريع في الخلفية مع سجلات وقياسات حية.',
      'sys.about.developer': 'المطور',
      'sys.about.github': 'GitHub',
      'sys.about.readme': 'README',
      'conn.connecting': 'جارٍ الاتصال',
      'conn.online': 'متصل',
      'conn.offline': 'غير متصل',
      'conn.stopped': 'تم الإيقاف',
      'conn.stopping': 'جارٍ الإيقاف',
      'empty.title': 'لا توجد مشاريع بعد',
      'empty.add': 'إضافة مشروع',
      'project.processes': 'عمليات',
      'project.measure': 'قياس {time}',
      'project.awaitingMeasure': 'بانتظار القياس',
      'project.copyPathHint': 'انقر لنسخ المسار',
      'project.usage': 'استهلاك المشروع',
      'project.memory': 'الذاكرة',
      'project.uptime': 'المدة',
      'project.restarts': 'الإعادات',
      'project.limit': 'حد',
      'project.memoryLimit': 'حد الذاكرة',
      'project.noLimit': 'بلا حد',
      'project.autoRestarts': 'تلقائي {auto} · {attempts}/{max}',
      'duration.days': '{days}ي {base}',
      'logs.title': 'السجل',
      'logs.filter': 'تصفية',
      'logs.all': 'الكل',
      'logs.stdout': 'مخرجات',
      'logs.stderr': 'أخطاء',
      'logs.system': 'نظام',
      'logs.search': 'بحث',
      'logs.autoScroll': 'التمرير التلقائي',
      'logs.auto': 'تلقائي',
      'logs.waiting': 'بانتظار الخرج',
      'logs.noOutput': 'لا يوجد خرج',
      'logs.noResults': 'لا توجد نتائج',
      'logs.selectProject': 'اختر مشروعاً',
      'offline.closedTitle': 'تم الإغلاق',
      'offline.closedText': 'الواجهة غير متصلة بالمدير.',
      'offline.connectTitle': 'تعذر الاتصال',
      'offline.connectText': 'المدير لا يستجيب. أعد المحاولة.',
      'offline.loadTitle': 'تعذر تحميل اللوحة',
      'offline.stoppedTitle': 'تم إيقاف المدير',
      'offline.stoppedText': 'أُغلقت المشاريع والخادم المحلي.',
      'offline.stoppingTitle': 'جارٍ إيقاف المشاريع',
      'offline.stoppingText': 'يتم إنهاء العمليات ثم إغلاق المدير.',
      'dialog.newTitle': 'مشروع جديد',
      'dialog.editTitle': 'تعديل: {name}',
      'dialog.name': 'الاسم',
      'dialog.namePlaceholder': 'اسم المشروع',
      'dialog.id': 'المعرّف',
      'dialog.idHint': 'حروف إنجليزية وأرقام و - و _',
      'dialog.script': 'الملف',
      'dialog.chooseFile': 'اختيار ملف',
      'dialog.uploading': 'جارٍ رفع {file}...',
      'dialog.uploadDone': 'تم رفع {file}',
      'dialog.uploadIndex': 'تم رفع {file} · سيعمل تلقائياً',
      'dialog.uploadType': 'اختر ملف ‎.js أو ‎.mjs أو ‎.cjs',
      'dialog.chooseFolder': 'أو اختر مجلد المشروع',
      'dialog.uploadingFolder': 'جارٍ رفع {count} ملفاً...',
      'dialog.uploadedFolder': 'تم رفع {count} ملفاً · الملف: {file}',
      'dialog.uploadFolderIndex': 'تم رفع {count} ملفاً · index سيعمل تلقائياً',
      'dialog.uploadEmptyFolder': 'المجلد فارغ أو ملفاته أكبر من الحد',
      'dialog.uploadNeedsRestart': 'المدير يعمل بنسخة قديمة. اضغط زر الطاقة واختر «إيقاف الكل والخروج»، ثم افتح البرنامج من جديد.',
      'dialog.useLocalFolder': 'أو شغّل مجلداً من جهازك',
      'dialog.localPath': 'المسار على الجهاز',
      'actions.runFolder': 'تشغيل من مسار',
      'runPath.title': 'تشغيل من مسار',
      'runPath.needPath': 'اكتب مسار المجلد.',
      'runPath.started': 'يعمل الآن: {name}',
      'confirm.title': 'تأكيد',
      'dialog.localFolderDone': 'سيُشغَّل من: {path}',
      'dialog.localFolderPrompt': 'اكتب مسار مجلد المشروع على الجهاز',
      'dialog.cwd': 'مجلد العمل',
      'dialog.args': 'الوسائط',
      'dialog.argsHint': 'سطر لكل وسيط',
      'dialog.env': 'المتغيرات',
      'dialog.envHint': 'KEY=VALUE في كل سطر',
      'dialog.autoStart': 'تشغيل تلقائي مع المدير',
      'dialog.restartSection': 'إعادة التشغيل',
      'dialog.onCrash': 'عند الانهيار',
      'dialog.attempts': 'محاولات',
      'dialog.initialDelay': 'تأخير أولي',
      'dialog.maxDelay': 'أقصى تأخير',
      'dialog.resetAfter': 'تصفير بعد',
      'dialog.alertsSection': 'التنبيهات',
      'dialog.memoryMB': 'ذاكرة MB',
      'dialog.memoryLimit': 'حد الذاكرة (MB)',
      'dialog.memoryNoLimit': 'بلا حد',
      'dialog.memoryDecrease': 'تقليل الحد',
      'dialog.memoryIncrease': 'زيادة الحد',
      'dialog.errorMemoryLimit': 'قيمة حد الذاكرة غير صالحة (0 إلى 1048576).',
      'dialog.cpuPercent': 'CPU %',
      'dialog.cooldown': 'تهدئة ms',
      'dialog.restartOnExceed': 'إعادة عند التجاوز',
      'dialog.errorSettings': 'تعذر تحميل الإعدادات',
      'dialog.errorEnvFormat': 'صيغة المتغير غير صحيحة: {line}',
      'dialog.errorEnvName': 'اسم متغير غير صالح: {key}',
      'dialog.errorName': 'اسم المشروع مطلوب.',
      'dialog.errorId': 'المعرّف غير صالح.',
      'dialog.errorScript': 'ملف التشغيل مطلوب.',
      'dialog.saved': 'تم الحفظ',
      'dialog.added': 'تمت الإضافة',
      'dialog.deleted': 'تم الحذف',
      'dialog.confirmDelete': 'حذف «{name}»؟',
      'dialog.refreshed': 'تم التحديث',
      'shutdown.title': 'إغلاق اللوحة',
      'shutdown.stopAllTitle': 'إيقاف الكل والخروج',
      'shutdown.stopAllDesc': 'إنهاء العمليات وإغلاق المدير',
      'shutdown.keepTitle': 'إغلاق الواجهة فقط',
      'shutdown.keepDesc': 'المشاريع تبقى تعمل',
      'shutdown.keepMessage': 'المشاريع ستبقى تعمل',
      'shutdown.confirmStopAll': 'إيقاف كل المشاريع؟',
      'toast.pathCopied': 'تم نسخ المسار',
      'toast.pathCopyFailed': 'تعذر نسخ المسار',
      'toast.startAll': 'تشغيل الكل',
      'toast.stopAll': 'إيقاف الكل',
      'toast.restartAll': 'إعادة الكل',
      'error.loginRequired': 'يلزم تسجيل الدخول.',
      'error.requestFailed': 'فشل الطلب ({status}).',
      'error.loginFailed': 'تعذر تسجيل الدخول.',
      'error.unexpected': 'حدث خطأ غير متوقع.',
      'login.subtitle': 'كلمة المرور مطلوبة',
      'login.password': 'كلمة المرور',
      'login.submit': 'دخول',
      'login.submitting': 'جارٍ الدخول...',
      'login.localOnly': 'محلي فقط، بدون اتصال خارجي.',
      'login.wrongPassword': 'كلمة المرور غير صحيحة.',
      'login.tooMany': 'محاولات كثيرة. حاول بعد بضع دقائق.',
      'lang.switchToEnglish': 'التبديل إلى الإنجليزية',
      'lang.switchToArabic': 'التبديل إلى العربية'
    },
    en: {
      'actions.start': 'Start',
      'actions.stop': 'Stop',
      'actions.restart': 'Restart',
      'actions.edit': 'Edit',
      'actions.delete': 'Delete',
      'actions.startAll': 'Start all',
      'actions.stopAll': 'Stop all',
      'actions.restartAll': 'Restart all',
      'actions.clear': 'Clear',
      'actions.cancel': 'Cancel',
      'actions.save': 'Save',
      'actions.saving': 'Saving…',
      'actions.close': 'Close',
      'actions.add': 'Add project',
      'actions.newProject': 'New project',
      'actions.retry': 'Try again',
      'actions.refresh': 'Refresh',
      'actions.menu': 'Actions',
      'actions.theme': 'Toggle theme',
      'actions.shutdown': 'Shut down panel',
      'status.running': 'Running',
      'status.stopped': 'Stopped',
      'status.starting': 'Starting',
      'status.stopping': 'Stopping',
      'status.crashed': 'Crashed',
      'sidebar.projects': 'Projects',
      'sidebar.of': 'of',
      'sidebar.running': 'running',
      'sidebar.empty': 'No projects yet',
      'sys.button': 'System Center',
      'sys.title': 'System Center',
      'sys.subtitle': 'Status, warnings and diagnostics',
      'sys.refresh': 'Refresh',
      'sys.copyReport': 'Copy diagnostic report',
      'sys.reportTitle': 'EarthHost Diagnostic Report',
      'sys.reportCopied': 'Diagnostic report copied',
      'sys.reportCopyFailed': 'Could not copy the report',
      'sys.updated': 'Updated {time}',
      'sys.loading': 'Loading information…',
      'sys.loadError': 'Could not load system information.',
      'sys.sec.security': 'Security & Warnings',
      'sys.sec.app': 'Application Information',
      'sys.sec.status': 'System Status',
      'sys.sec.diagnostics': 'Diagnostics & Logs',
      'sys.sec.about': 'About EarthHost',
      'sys.level.info': 'Info',
      'sys.level.warning': 'Warning',
      'sys.level.critical': 'Critical',
      'sys.warn.NO_PASSWORD': 'No password set',
      'sys.warn.NO_PASSWORD.desc': 'Any program on this PC can reach the admin API and start projects. Set server.password in config.json.',
      'sys.warn.NETWORK_EXPOSED': 'Panel exposed on the network',
      'sys.warn.NETWORK_EXPOSED.desc': 'Listening on {host} over HTTP without TLS. Use a reverse proxy with HTTPS.',
      'sys.warn.PROJECT_CRASHED': 'Project “{name}” stopped after a crash',
      'sys.warn.PROJECT_CRASHED.desc': 'The project stopped after a crash. Check its logs.',
      'sys.warn.PROJECT_ALERT': 'Alert on project “{name}”',
      'sys.warn.PROJECT_ALERT.desc': 'The project exceeded resource limits or was restarted.',
      'sys.warn.EVENTS_LOCAL': 'Error events open locally',
      'sys.warn.EVENTS_LOCAL.desc': 'Requests to /api/events from this PC need no session (proxied requests do).',
      'sys.warn.ALLOWED_HOSTS': 'Allowed hosts: {count}',
      'sys.warn.ALLOWED_HOSTS.desc': 'The server accepts these Host names in addition to 127.0.0.1.',
      'sys.warn.RUN_FOLDER_OPEN': 'Run from path accepts any folder',
      'sys.warn.RUN_FOLDER_OPEN.desc': '/api/run-folder starts folders outside the EarthHost folder. Enable a password before exposing the panel.',
      'sys.fact.password': 'Panel password',
      'sys.fact.passwordOn': 'Enabled',
      'sys.fact.passwordOff': 'Not set',
      'sys.fact.listen': 'Listening address',
      'sys.fact.listenLocal': 'Local only · {host}:{port}',
      'sys.fact.listenNetwork': 'Network · {host}:{port}',
      'sys.fact.allowedHosts': 'Allowed hosts',
      'sys.fact.allowedHostsNone': 'None (127.0.0.1 only)',
      'sys.fact.apiAccess': 'API access',
      'sys.fact.apiOpen': 'Any local program without sign-in',
      'sys.fact.apiLocked': 'Requires sign-in',
      'sys.fact.runFolder': 'Path protection and running projects',
      'sys.fact.runFolderOpen': 'Unrestricted: any folder on this PC can run',
      'sys.fact.events': 'Error events (/api/events)',
      'sys.fact.eventsValue': 'Local or with a valid session; proxied requests need a session',
      'sys.app.name': 'Application',
      'sys.app.version': 'Version',
      'sys.app.node': 'Node.js version',
      'sys.app.os': 'Operating system',
      'sys.app.server': 'Server status',
      'sys.app.serverRunning': 'Running',
      'sys.app.serverStopped': 'Stopped',
      'sys.app.uptime': 'Uptime',
      'sys.app.pid': 'Process ID (PID)',
      'sys.app.license': 'License',
      'sys.app.environment': 'Environment',
      'sys.app.envValue': '{arch} · {platform} {release}',
      'sys.status.cpu': 'CPU',
      'sys.status.cpuValue': '{usage}% · {cores} cores',
      'sys.status.memory': 'Memory (RAM)',
      'sys.status.memoryValue': '{used} of {total} ({percent}%)',
      'sys.status.panelMemory': 'Panel process memory',
      'sys.status.heap': 'Heap used',
      'sys.status.projects': 'Project and process management',
      'sys.status.projectsValue': '{running} running of {total} · {stopped} stopped',
      'sys.status.websocket': 'WebSocket',
      'sys.status.wsConnected': 'Connected',
      'sys.status.wsDisconnected': 'Disconnected',
      'sys.status.services': 'Core services',
      'sys.status.svc.http': 'HTTP server',
      'sys.status.svc.manager': 'Project manager',
      'sys.status.svc.websocket': 'WebSocket',
      'sys.status.active': 'Active',
      'sys.status.inactive': 'Stopped',
      'sys.status.issues': 'Current errors and issues',
      'sys.status.noIssues': 'No current issues',
      'sys.status.issuesCount': '{count} issues need attention',
      'sys.diag.events': 'Recent events',
      'sys.diag.noEvents': 'No recorded events',
      'sys.diag.projectErrors': 'Project errors',
      'sys.diag.noProjectErrors': 'No project errors',
      'sys.diag.kind.crash': 'Crash',
      'sys.diag.kind.limit': 'Limit',
      'sys.diag.kind.restart': 'Restart',
      'sys.about.desc': 'A local control panel for Node.js projects on Windows. It runs on your PC only and manages projects in the background with live logs and metrics.',
      'sys.about.developer': 'Developer',
      'sys.about.github': 'GitHub',
      'sys.about.readme': 'README',
      'conn.connecting': 'Connecting',
      'conn.online': 'Connected',
      'conn.offline': 'Disconnected',
      'conn.stopped': 'Stopped',
      'conn.stopping': 'Shutting down',
      'empty.title': 'No projects yet',
      'empty.add': 'Add project',
      'project.processes': 'processes',
      'project.measure': 'Measured {time}',
      'project.awaitingMeasure': 'Awaiting metrics',
      'project.copyPathHint': 'Click to copy path',
      'project.usage': 'Project usage',
      'project.memory': 'Memory',
      'project.uptime': 'Uptime',
      'project.restarts': 'Restarts',
      'project.limit': 'Limit',
      'project.memoryLimit': 'Memory limit',
      'project.noLimit': 'No limit',
      'project.autoRestarts': 'Auto {auto} · {attempts}/{max}',
      'duration.days': '{days}d {base}',
      'logs.title': 'Logs',
      'logs.filter': 'Filter',
      'logs.all': 'All',
      'logs.stdout': 'Output',
      'logs.stderr': 'Errors',
      'logs.system': 'System',
      'logs.search': 'Search',
      'logs.autoScroll': 'Auto-scroll',
      'logs.auto': 'Auto',
      'logs.waiting': 'Waiting for output',
      'logs.noOutput': 'No output',
      'logs.noResults': 'No results',
      'logs.selectProject': 'Select a project',
      'offline.closedTitle': 'Panel closed',
      'offline.closedText': 'The interface is not connected to the manager.',
      'offline.connectTitle': 'Connection failed',
      'offline.connectText': 'The manager is not responding. Try again.',
      'offline.loadTitle': 'Could not load the panel',
      'offline.stoppedTitle': 'Manager stopped',
      'offline.stoppedText': 'Projects and the local server were shut down.',
      'offline.stoppingTitle': 'Stopping projects',
      'offline.stoppingText': 'Processes are being terminated, then the manager will shut down.',
      'dialog.newTitle': 'New project',
      'dialog.editTitle': 'Edit: {name}',
      'dialog.name': 'Name',
      'dialog.namePlaceholder': 'Project name',
      'dialog.id': 'ID',
      'dialog.idHint': 'English letters, numbers, - and _',
      'dialog.script': 'File',
      'dialog.chooseFile': 'Choose file',
      'dialog.uploading': 'Uploading {file}...',
      'dialog.uploadDone': 'Uploaded {file}',
      'dialog.uploadIndex': 'Uploaded {file} · starts automatically',
      'dialog.uploadType': 'Choose a .js, .mjs or .cjs file',
      'dialog.chooseFolder': 'Or choose the project folder',
      'dialog.uploadingFolder': 'Uploading {count} files...',
      'dialog.uploadedFolder': 'Uploaded {count} files · file: {file}',
      'dialog.uploadFolderIndex': 'Uploaded {count} files · index starts automatically',
      'dialog.uploadEmptyFolder': 'The folder is empty or its files are too big',
      'dialog.uploadNeedsRestart': 'The manager runs old code. Use the power button and choose "Stop all and exit", then start the program again.',
      'dialog.useLocalFolder': 'Or run a folder on this PC',
      'dialog.localPath': 'Path on this PC',
      'actions.runFolder': 'Run from path',
      'runPath.title': 'Run from path',
      'runPath.needPath': 'Type the folder path.',
      'runPath.started': 'Now running: {name}',
      'confirm.title': 'Confirm',
      'dialog.localFolderDone': 'Runs from: {path}',
      'dialog.localFolderPrompt': 'Type the project folder path on this PC',
      'dialog.cwd': 'Working directory',
      'dialog.args': 'Arguments',
      'dialog.argsHint': 'One argument per line',
      'dialog.env': 'Environment',
      'dialog.envHint': 'KEY=VALUE per line',
      'dialog.autoStart': 'Start automatically with the manager',
      'dialog.restartSection': 'Restart',
      'dialog.onCrash': 'On crash',
      'dialog.attempts': 'Attempts',
      'dialog.initialDelay': 'Initial delay',
      'dialog.maxDelay': 'Max delay',
      'dialog.resetAfter': 'Reset after',
      'dialog.alertsSection': 'Alerts',
      'dialog.memoryMB': 'Memory MB',
      'dialog.memoryLimit': 'Memory limit (MB)',
      'dialog.memoryNoLimit': 'No limit',
      'dialog.memoryDecrease': 'Decrease limit',
      'dialog.memoryIncrease': 'Increase limit',
      'dialog.errorMemoryLimit': 'Invalid memory limit (0 to 1048576).',
      'dialog.cpuPercent': 'CPU %',
      'dialog.cooldown': 'Cooldown ms',
      'dialog.restartOnExceed': 'Restart when exceeded',
      'dialog.errorSettings': 'Could not load settings',
      'dialog.errorEnvFormat': 'Invalid environment line: {line}',
      'dialog.errorEnvName': 'Invalid variable name: {key}',
      'dialog.errorName': 'Project name is required.',
      'dialog.errorId': 'Invalid ID.',
      'dialog.errorScript': 'Script file is required.',
      'dialog.saved': 'Saved',
      'dialog.added': 'Added',
      'dialog.deleted': 'Deleted',
      'dialog.confirmDelete': 'Delete “{name}”?',
      'dialog.refreshed': 'Refreshed',
      'shutdown.title': 'Shut down panel',
      'shutdown.stopAllTitle': 'Stop all and exit',
      'shutdown.stopAllDesc': 'Terminate processes and shut down the manager',
      'shutdown.keepTitle': 'Close the interface only',
      'shutdown.keepDesc': 'Projects keep running',
      'shutdown.keepMessage': 'Projects will keep running',
      'shutdown.confirmStopAll': 'Stop all projects?',
      'toast.pathCopied': 'Path copied',
      'toast.pathCopyFailed': 'Could not copy the path',
      'toast.startAll': 'Started all projects',
      'toast.stopAll': 'Stopped all projects',
      'toast.restartAll': 'Restarted all projects',
      'error.loginRequired': 'Sign-in required.',
      'error.requestFailed': 'Request failed ({status}).',
      'error.loginFailed': 'Sign-in failed.',
      'error.unexpected': 'An unexpected error occurred.',
      'login.subtitle': 'Password required',
      'login.password': 'Password',
      'login.submit': 'Sign in',
      'login.submitting': 'Signing in…',
      'login.localOnly': 'Local only, no external connection.',
      'login.wrongPassword': 'Incorrect password.',
      'login.tooMany': 'Too many attempts. Try again in a few minutes.',
      'lang.switchToEnglish': 'Switch to English',
      'lang.switchToArabic': 'Switch to Arabic'
    }
  };

  var listeners = new Set();

  function normalize(lang) {
    return lang === 'en' ? 'en' : 'ar';
  }

  function directionFor(lang) {
    return lang === 'en' ? 'ltr' : 'rtl';
  }

  function readSaved() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch (error) {
      // Storage can be unavailable; fall back to Arabic.
    }
    return 'ar';
  }

  var current = readSaved();

  function t(key, params) {
    var table = DICT[current] || DICT.ar;
    var value = table[key];
    if (value === undefined) value = DICT.ar[key];
    if (value === undefined) value = key;
    if (params) {
      value = String(value).replace(/\{(\w+)\}/g, function (match, name) {
        return params[name] !== undefined ? params[name] : match;
      });
    }
    return value;
  }

  function apply(root) {
    var scope = root && root.querySelectorAll ? root : document;

    scope.querySelectorAll('[data-i18n]').forEach(function (node) {
      node.textContent = t(node.getAttribute('data-i18n'));
    });

    scope.querySelectorAll('[data-i18n-title]').forEach(function (node) {
      node.setAttribute('title', t(node.getAttribute('data-i18n-title')));
    });

    scope.querySelectorAll('[data-i18n-aria-label]').forEach(function (node) {
      node.setAttribute('aria-label', t(node.getAttribute('data-i18n-aria-label')));
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (node) {
      node.setAttribute('placeholder', t(node.getAttribute('data-i18n-placeholder')));
    });

    var toggle = document.getElementById('langToggleBtn');
    if (toggle) {
      var label = toggle.querySelector('.lang-label');
      if (label) label.textContent = current === 'ar' ? 'EN' : 'ع';
      var titleKey = current === 'ar' ? 'lang.switchToEnglish' : 'lang.switchToArabic';
      toggle.setAttribute('title', t(titleKey));
      toggle.setAttribute('aria-label', t(titleKey));
    }
  }

  function bindToggle() {
    var toggle = document.getElementById('langToggleBtn');
    if (!toggle || toggle.dataset.i18nBound === 'true') return;
    toggle.dataset.i18nBound = 'true';
    toggle.addEventListener('click', function () {
      setLang(current === 'ar' ? 'en' : 'ar');
    });
  }

  function initDom() {
    apply(document);
    bindToggle();
  }

  function setLang(lang) {
    var next = normalize(lang);
    if (next === current && document.documentElement.lang === next) {
      initDom();
      return;
    }
    current = next;
    try {
      localStorage.setItem(STORAGE_KEY, current);
    } catch (error) {
      // Ignore storage failures.
    }
    document.documentElement.lang = current;
    document.documentElement.dir = directionFor(current);
    initDom();
    listeners.forEach(function (listener) {
      try {
        listener(current);
      } catch (error) {
        // A failing listener must not block the rest of the UI.
      }
    });
    document.dispatchEvent(new CustomEvent('host-lang-change', { detail: { lang: current } }));
  }

  function onChange(listener) {
    if (typeof listener !== 'function') return function () {};
    listeners.add(listener);
    return function () {
      listeners.delete(listener);
    };
  }

  document.documentElement.lang = current;
  document.documentElement.dir = directionFor(current);

  window.HostI18n = {
    current: function () {
      return current;
    },
    t: t,
    apply: apply,
    setLang: setLang,
    onChange: onChange
  };

  if (document.readyState === 'loading') {
    if (document.body) initDom();
    document.addEventListener('DOMContentLoaded', initDom, { once: true });
  } else {
    initDom();
  }
})();
