# أسئلة المراجعة الاختيارية · Optional review questions

## العربية

يعمل هذا الجزء من سطر الأوامر على Node.js 20 أو أحدث. يبقى تطبيق المتصفح مستقلًا. ينشئ الأمر الأول تقريرًا عربيًا محليًا، ويعرض الثاني تقريرًا بالإنجليزية. يقبل الأمر ملف مشروع JSON أو [جدول CSV](CSV.md) بترميز UTF-8 حتى 10 ميغابايت. استخدم الأوامر من مجلد المشروع. يقبل الخيار `--lang` أي رمز من [قائمة اللغات المدمجة](LANGUAGES.md)، مثل `--lang fr` للفرنسية. اطلب قائمة الرموز بالأمر `node cli/brief.js --help`.

```sh
node cli/brief.js examples/sample.json
node cli/brief.js examples/sample.json --lang en
node cli/brief.js examples/sample.json --preview-upload
```

يرمز «العرض 1» إلى أول عرض في الملف بصرف النظر عن ترتيبه السعري. يخفي التقرير أسماء الموردين، وقد يعرض مبالغ وأسماء بنود. تعامل مع أي نسخة محفوظة كتقرير داخلي.

يعرض الأمر الثالث محليًا إحصاءات الطلب المقترح. تقتصر بيانات المنافسة التي تصل إلى النموذج على عدد العروض في كل حالة، وعدد العروض المتعادلة على أقل سعر مؤهل، وتكرار كل نوع معروف من الملاحظات. قد تتكرر الملاحظة داخل العرض الواحد. تبقى الملفات والأسماء والمرجع والأسعار والرسائل التفصيلية محلية. قد تكون الإحصاءات نفسها حساسة.

### طلب الأسئلة من OpenAI

1. راجع المعاينة وتأكد من أن لديك صلاحية مشاركة الإحصاءات. يمكن أن يترتب على الاستدعاء استخدام مدفوع للواجهة.
2. اضبط متغيري البيئة `OPENAI_API_KEY` و`OPENAI_MODEL` في بيئة آمنة. اختر نموذجًا متاحًا لحسابك يدعم Responses API والمخرجات المنظمة. لا تضع المفتاح في المتصفح أو ملفات المشروع أو Git.
3. أضف الخيارين معًا لتسمح بإرسال واحد. أضف `--lang en` للأسئلة الإنجليزية.

```sh
node cli/brief.js examples/sample.json --ai --allow-upload
```

يظهر التقرير المحلي أولًا. ثم يطلب البرنامج سؤالين إلى أربعة أسئلة للتحقق من الأدلة. راجعها يدويًا، فقد يخطئ النموذج. لا تعدّل الإجابة الحِسابات أو ترتيب العروض. عند تعذّر التفعيل أو فشل الاتصال أو رد غير صالح، يبقى التقرير المحلي ويخرج الأمر بحالة فشل. لا يرسل الأمر أي طلب عند خلو الملف من العروض. يُعطّل الخيار `store: false` حفظ الإجابة لاسترجاعها عبر الواجهة، وقد تظل سجلات مراقبة الاستخدام خاضعة لسياسات الاحتفاظ.

## English

Run the three local commands above from the project root with Node.js 20+. The CLI reads a UTF-8 project JSON or [CSV](CSV.md) up to 10 MiB. Arabic is the default language. Use `--lang en` for English or pass any [built-in code](LANGUAGES.md) after `--lang`. Run `node cli/brief.js --help` to list codes. Supplier numbers follow input order even when ranks differ. Local output omits supplier names but can contain item names and amounts. Treat saved reports as internal material.

The CLI and browser are independent. With `--preview-upload` the CLI prints the exact tender-derived input for an optional API call, entirely offline. This consists of bid and status counts, the number of bids tied for the lowest eligible total (zero without a tie), and occurrence counts of recognized issue codes. One bid can contribute several occurrences. Names, references, prices, individual bids, user text and original files stay local. Aggregates can still reveal operational information. Share them only with permission.

### Optional OpenAI request

Set `OPENAI_API_KEY` and `OPENAI_MODEL` securely in your shell or secret manager. Pick a model available to your API project with Responses API and Structured Outputs support. Keep secrets out of source files, browser code and Git. API charges may apply.

```sh
node cli/brief.js examples/sample.json --lang en --ai --allow-upload
```

Both flags are required on every call. The CLI prints the local comparison first, then makes a single HTTPS request with a 30-second timeout and no automatic retries. There is no request for zero bids. The model receives aggregate counts along with fixed instructions requesting that language, a model identifier and output schema. The CLI asks for two to four short evidence questions. Check them against the original documents. The model can make mistakes and has no path to modify the calculation or ranking. If AI configuration, transport or output validation fails, the CLI preserves the local report and returns a nonzero exit code.

The request uses `store: false` to disable response storage for later retrieval. Separate abuse-monitoring retention policies may apply. Tests use simulated API responses and make no external calls.

## المراجع الرسمية · Official references

- [Developer quickstart and API key setup](https://developers.openai.com/api/docs/quickstart)
- [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [API data controls and retention](https://developers.openai.com/api/docs/guides/your-data)
