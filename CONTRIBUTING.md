# Contributing

Start from a synthetic tender. An issue should include the smallest reproducible input, expected result, actual result, language and browser or Node.js version. Redact supplier information and credentials.

1. Edit the source under `src/`, `cli/`, `locales/` or `examples/sample.json`. Read the [language guide](docs/LANGUAGES.md) before adding entries. Preserve right-to-left and left-to-right support.
2. Add a regression test under `tests/`. Keep decimal arithmetic in integer hundredths and keep provider code outside the comparison engine.
3. Run `npm run build` and `npm test` with Node.js 20+. Keep regenerated `index.html` and `examples/sample.csv` in the change.
4. For interface changes, check the example in Arabic, English, a language with longer labels and the affected languages. Check a phone-sized screen, bid edits, undo, empty tenders, a JSON backup and the report.
5. Explain the procurement rule behind a behavior change. Document any change to rounding, eligibility, privacy or CSV columns in Arabic and English.

## المساهمة

استخدم بيانات مصطنعة فقط. أرفق مثالًا صغيرًا يوضح المشكلة والنتيجة المتوقعة. عدّل المصدر، وأضف اختبارًا يحمي من تكرار الخطأ، ثم شغّل البناء والاختبارات. اتبع [دليل اللغات](docs/LANGUAGES.md) وراجع الواجهة بالعربية والإنجليزية واللغات المتأثرة واذكر أثر أي تغيير على طريقة الحساب أو خصوصية البيانات.
