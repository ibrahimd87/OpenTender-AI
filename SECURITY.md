# Responsible handling of tender data

- Keep bid files in an access-controlled folder outside the checkout. The supplied examples contain fictitious data. Never commit real prices, company details, screenshots of live bids or credentials.
- The offline page has no analytics or external scripts. Imported content is untrusted. Inspect suspicious files as plain text. When opening an untrusted CSV in spreadsheet software, import its fields as text. The exporter adds an apostrophe to cells with formula-like prefixes.
- Printouts, copied tables, Excel and CSV exports, and ordinary JSON backups are unencrypted. Protect them according to your organization’s policies. Browser extensions and device sync are outside the app's control.
- The optional CLI can send aggregate counts to the OpenAI API. See [AI.md](docs/AI.md) and preview the proposed fields first. Never put a key in browser code.
- If you find a data leak, use the repository owner's private reporting channel where available. Share only synthetic examples. Do not disclose sensitive details in a public issue.

## حماية البيانات

احتفظ بعروض المورّدين والملفات المصدّرة خارج المستودع وفي مكان مصرح به. تنطبق هذه التوصية على التقارير ولقطات الشاشة والنسخ الاحتياطية أيضًا. استخدم بيانات افتراضية في البلاغات. افحص ملفات الجداول مجهولة المصدر كنصوص وتجنّب تفعيل الصيغ فيها. لا تضف أي مفتاح API إلى الشفرة أو المتصفح.

## Supplier privacy

- **Real names** displays the original tender. Its JSON backup includes names, notes and company numbers. A fresh page starts with sample data. A new spreadsheet import starts new numbers.
- **Company numbers** creates a separate comparison for display and export. It omits real names, notes, tender title and reference. The numbered JSON has no lookup table. Anyone using the original session can confirm the switch back to real names. This mode uses no encryption.
- **Password protection** keeps the numbered comparison readable and encrypts the original. Choose **Save encrypted file** before closing. Keep this JSON private and share only a reviewed numbered report. The browser processes the file locally without uploading or automatically saving it. Use a unique passphrase of at least 15 characters and store it separately. There is no password recovery.

Both numbered modes replace item descriptions containing a recognized full supplier name. Other descriptions, brands, prices, quantities, terms and entry order can still identify suppliers. Review the output before sharing. Switching modes cannot change earlier downloads, clipboard contents, other tabs or CLI inputs.

### Verification and limits

The browser uses Web Crypto to derive an AES-256-GCM key with PBKDF2-HMAC-SHA-256, 600,000 iterations and a fresh 16-byte salt. Each lock uses a fresh 12-byte IV and a 128-bit authentication tag. The readable comparison and header are authenticated as additional data. Treat an imported comparison as unverified until you unlock it. Unlocking verifies the tag and checks the numbering and figures against the decrypted original. Original details then appear on screen. This implementation has not undergone an independent security audit.

## خصوصية المورّدين

- **الأسماء الحقيقية** تعرض المنافسة الأصلية. يتضمن ملف JSON في هذا الوضع الأسماء والملاحظات وأرقام الشركات. تبدأ الصفحة الجديدة ببيانات تجريبية ويبدأ استيراد جدول جديد ترقيمًا جديدًا.
- **شركات مرقّمة** تنشئ نسخة للعرض والتصدير تخلو من الأسماء الحقيقية والملاحظات وعنوان المنافسة ومرجعها. لا يحتوي ملف JSON المرقّم على جدول يربط الأرقام بالأسماء. هذا الوضع بلا تشفير، ويستطيع أي شخص يستخدم الجلسة الأصلية إظهار الأسماء بعد التأكيد.
- **حماية بكلمة مرور** تشفّر الأصل وتُبقي المقارنة المرقّمة قابلة للقراءة. اختر «حفظ الملف المشفّر» قبل إغلاق الصفحة. احتفظ بملف JSON لنفسك وشارك التقرير المرقّم بعد مراجعته. يعالج المتصفح الملف محليًا دون رفعه أو حفظه تلقائيًا. استخدم عبارة مرور فريدة من 15 حرفًا على الأقل واحفظها منفصلة عن الملف. لا يمكن استعادة كلمة المرور إذا فقدتها.

يستبدل وضعا الترقيم وصف البند إذا تعرّفا فيه على اسم المورّد الكامل. قد تكشف الأوصاف الأخرى والعلامات التجارية والأسعار والكميات والشروط وترتيب الإدخال هوية المورّد. افحص النتائج قبل مشاركتها. ملفات Excel وCSV والمطبوعات والجداول المنسوخة غير مشفّرة. تغيير الوضع لا يؤثر في ما نُسخ أو صُدّر سابقًا أو في الصفحات الأخرى أو مدخلات سطر الأوامر.

### التحقق وحدود الحماية

يشتق المتصفح مفتاح AES-256-GCM عبر Web Crypto باستخدام PBKDF2-HMAC-SHA-256 مع 600,000 دورة وملح عشوائي من 16 بايت. لكل عملية قفل متجه تهيئة عشوائي جديد من 12 بايت ووسم تحقق من 128 بت يشمل المقارنة الظاهرة وترويسة الملف. لا تعتمد على المقارنة المستوردة قبل فتح القفل. عند فتحه يتحقق التطبيق من سلامة البيانات ويطابق الترقيم والقيم مع الأصل بعد فك تشفيره، ثم يعرض التفاصيل الأصلية على الشاشة. لم يخضع هذا التنفيذ لتدقيق أمني مستقل.
