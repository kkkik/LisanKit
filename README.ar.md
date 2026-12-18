<p align="center"><img src="docs/mark.svg" width="64" alt=""></p>
<h1 align="center">LisanKit</h1>
<p align="center" dir="rtl">افحص ملفات ترجمة JSON لاكتشاف المفاتيح الناقصة وأخطاء المتغيّرات وصيغ الجمع في i18next.</p>
<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://github.com/kkkik/LisanKit/archive/refs/heads/main.zip">تنزيل المشروع</a> ·
  <a href="docs/guide.ar.md">دليل الاستخدام</a> ·
  <a href="docs/PLAN.ar.md">خطة التطوير</a> ·
  <a href="LICENSE">MIT</a>
</p>

## جرّبه على جهازك

فكّ الضغط وافتح [`index.html`](index.html) في المتصفح. تبقى الملفات على جهازك.

في المثال العربي **خمس مشكلات**. اختر **السطر 2** بجانب `/welcome`، واستبدل `{{user}}` بـ `{{name}}`، ثم اضغط **فحص الترجمة**. ستتبقّى أربع مشكلات.

<details>
<summary>معاينة المحرّر ونتائج الفحص</summary>

![نتائج فحص الترجمة العربية](docs/arabic.png)

</details>

## التشغيل من الطرفية

نفّذ الأمر من مجلد المشروع باستخدام **Node.js 20** أو أحدث. لا تحتاج إلى تثبيت حزم إضافية.

```sh
node bin/lisankit.js examples/en.json examples/ar.json --i18next ar
```

| المسار | ما يحتاج إلى إصلاح |
| --- | --- |
| `/welcome` | استبدل `{{user}}` بـ `{{name}}` |
| `/cart/item_many` | أضف صيغة الجمع الناقصة |
| `/profile` | اكتب الترجمة الفارغة |
| `/help` | أضف المفتاح الناقص |
| `/support` | راجع المفتاح الزائد |

أضف `--json` لتصدير التقرير بصيغة JSON. احذف `--i18next ar` للمقارنة الحرفية بين المفاتيح.

**رموز الخروج** · `0` سليم · `1` مشكلات في الترجمة · `2` مدخلات غير صالحة

## لماذا يطلب الفاحص إضافة `item_many`؟

للإنجليزية فئتان عدديتان وللعربية ستّ. يستخرج الفاحص فئات اللغة الهدف من `Intl.PluralRules` ويقبل العدد الضمني في كلمة «عنصران». تظلّ مراجعة المعنى والصياغة من مهام المترجم.

| الأمر | النتيجة |
| --- | --- |
| `npm run demo` | فحص [الترجمة المصحّحة](examples/ar.fixed.json) |
| `npm test` | تشغيل اختبارات المحرّك والطرفية |
| `npm run build` | إنشاء ملف مستقل باسم `dist/LisanKit.html` |
