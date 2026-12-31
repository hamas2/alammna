# موقع السنة الجديدة — نسخة كاملة قابلة للتعديل

## الملفات
- index.html
- config.js   ← كل الكلام والرمز والأغنية من هنا
- style.css / app.js / galaxy.js / fireworks.js
- fonts/      (الخطوط)
- audio/music.m4a (الموسيقى الخلفية)
- audio/song.m4a  (أغنية القسم)
- og.jpg      (صورة المشاركة)

## كيف تغيّر الرمز
في config.js:
  code: { day: 12, month: 7, year: 2023 },   ← تاريخ الرمز (يوم/شهر/سنة)
  startedAt: "2023-07-12T00:00:00+03:00",   ← تاريخ البداية (للعداد)
  opensAt: "2026-01-01T00:00:00+03:00",     ← وقت فتح الموقع
  previewKey: "najma",                      ← كلمة المعاينة (?preview=najma)

## كيف تغيّر الكتابة
في config.js:
  greetLine / letter / heart / heartTitle / letterTitle ... إلخ

## كيف تغيّر الأغنية
1) استبدل audio/song.m4a بملفك (أو ضع audio/song.mp3)
2) في config.js:
   song: "audio/song.m4a",   ← أو "audio/song.mp3"
   songName: "اسم الأغنية",
   music: "audio/music.m4a"  ← الموسيقى الخلفية
3) ارفع المجلد على أي استضافة ثابتة: Cloudflare Pages / Netlify / GitHub Pages / cPanel

## التشغيل المحلي
  python3 -m http.server 8000
ثم افتح http://localhost:8000
