# Assets

كل الملفات هنا محلية. لا تُحمَّل أي خطوط أو ستكرات أو مكتبات من الإنترنت وقت التشغيل.

## fonts/

| الملف | الخط | الترخيص |
|------|------|---------|
| `IBMPlexSansArabic-Regular/Medium/SemiBold.woff2` | IBM Plex Sans Arabic | SIL Open Font License 1.1 |
| `JetBrainsMono-Regular/Medium.woff2` | JetBrains Mono | SIL Open Font License 1.1 |

استُخدمت أوزان 400 و500 و600 فقط. الاستبدال: ضع ملفات woff2 جديدة بنفس الأسماء، أو
عدّل مسارات `@font-face` في `public/styles.css`.

## js/lottie_light.min.js

`lottie-web` 5.12.2 (light build) — ترخيص MIT.
المصدر: https://github.com/airbnb/lottie-web

## stickers/

الملفات الحالية صُنعت خصيصاً لهذا المشروع برمجياً (أشكال SVG بسيطة داخل JSON)،
ولا تحتوي على أصول من طرف ثالث. يمكن استخدامها وتعديلها بحرية (CC0 1.0).

`stickers.json` هو ملف الربط: كل مفتاح يقابل ملفاً ووصفاً وكلمة بحث مقترحة.
لاستبدال ستكر: ضع ملف Lottie JSON بنفس الاسم داخل هذا المجلد، أو غيّر `file`
في `stickers.json` بدون لمس الكود.

| المفتاح | الملف الحالي | الاستخدام | كلمة بحث مقترحة |
|---------|--------------|-----------|------------------|
| `running` | `running.json` | حالة يعمل | `pulse dot` |
| `stopped` | `stopped.json` | حالة متوقف | `pause circle` |
| `crashed` | `crashed.json` | حالة انهيار | `warning triangle` |
| `alert` | `alert.json` | تنبيه ذاكرة/CPU | `alert bell` |
| `empty` | `empty.json` | لا توجد مشاريع | `empty box` |
| `add` | `add.json` | إضافة مشروع | `plus` |
| `clear` | `clear.json` | مسح السجل | `trash` |
| `search` | `search.json` | بحث | `magnifier` |
| `restart` | `restart.json` | إعادة تشغيل | `refresh arrow` |
| `cpu` | `cpu.json` | بطاقة المعالج | `cpu chip` |
| `ram` | `ram.json` | بطاقة الذاكرة | `memory chip` |
| `uptime` | `uptime.json` | مدة التشغيل | `clock` |

إذا نزّلت ستكرات من LottieFiles، راجع ترخيص كل ملف قبل الاستخدام التجاري.
ملفات LottieFiles المجانية غالباً بترخيص Lottie Simple License، وبعضها يتطلب
نسبة أو يمنع إعادة التوزيع. الأفضل استخدام ملفات برخصة CC0 أو MIT.
