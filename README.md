# مصنع الصديق الصيفي — نسخة الكود الصافية (HTML5 + CSS3 + JavaScript)

نسخة مستقلة وخالية تماماً من ملفات Flutter والصور، مبنية بالكامل باستخدام **HTML5 و CSS3 و JavaScript** لواجهة الزوار ولوحة المدير.

## مكونات المشروع
- `site_html/`: موقع الزوار العام (الصفحة الرئيسية، حكاية النخلة، من نحن 1999، تعرّف على المصنع، الأقسام، تفاصيل المنتجات، مقارنة المكيفات والبرادات، أزرار الواتساب، تواصل معنا).
- `admin_html/`: لوحة إدارة الموقع المتصلة مباشرة بـ Firebase Auth و Firestore (`unti1-4dadd`).
- `firebase.json`, `firestore.rules`, `firestore.indexes.json`: إعدادات الاستضافة وقواعد الأمان.
- `netlify.toml` و `.github/workflows/deploy-netlify.yml`: إعدادات النشر التلقائي على Netlify.

## التشغيل المحلي
من داخل مجلد المشروع، شغّل خادم محلي بسيط (مثلاً عبر Python):
```bash
# لتشغيل موقع الزوار
python -m http.server 8080 --directory site_html

# لتشغيل لوحة المدير
python -m http.server 8081 --directory admin_html
```

## ملاحظة حول الصور (حزمة الكود دون صور)
تمت إزالة ملفات الصور من هذه النسخة لتخفيف الحجم وتسريع المشاركة عبر GitHub. عند النشر الكامل للزوار، توضع مجلدات الصور (`assets/images/`, `assets/thumbs/`, `icons/`) داخل `site_html/assets/` و `site_html/icons/`.
