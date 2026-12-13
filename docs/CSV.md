# دليل استيراد العروض | CSV import guide

## العربية

ابدأ بنسخة من [ملف التجربة](../examples/sample.csv). احفظ الملف بصيغة **CSV UTF-8**. استخدم ملفًا مستقلًا لكل منافسة وعملة واحدة لجميع الأسعار. يمثل كل صف سعر مورد واحد لبند واحد. لعشرة موردين وثلاثة بنود، جهّز ٣٠ صفًا.

| عنوان العمود | العنوان البديل بالعربية | ما تدخله |
|---|---|---|
| `title` | المنافسة | اسم المنافسة |
| `ref` | المرجع | رقم أو رمز اختياري |
| `currency` | العملة | SAR أو USD أو EUR أو AED |
| `maxDays` | أقصى مدة للتوريد | عدد صحيح من الأيام، صفر أو أكثر |
| `minWarranty` | أدنى مدة للضمان | عدد صحيح من الأشهر، صفر أو أكثر |
| `budget` | الميزانية | سقف إجمالي العرض. اتركه فارغًا أو اكتب صفرًا لتعطيل السقف |
| `supplier` | المورد | اسم فريد لكل مورد |
| `days` | أيام التوريد | مدة التوريد بالأيام الكاملة |
| `warranty` | أشهر الضمان | مدة الضمان بالأشهر الكاملة |
| `compliant` | المطابقة | نعم أو لا أو قيد التحقق. تقبل الأداة أيضًا مطابق وغير مطابق وقيد المراجعة. الخانة الفارغة تعني أن التحقق معلق |
| `declared` | الإجمالي المعلن | إجمالي عرض المورد مع التكاليف الإضافية، اختياري |
| `extra` | تكاليف إضافية | مبلغ يضاف مرة واحدة للعرض. اتركه فارغًا إذا لم توجد تكاليف |
| `item` | البند | اسم بند فريد داخل المنافسة |
| `qty` | الكمية | عدد صحيح أكبر من صفر |
| `unitPrice` | سعر الوحدة | سعر وحدة واحدة من هذا البند، أكبر من صفر |

1. استخدم العناوين الخمسة عشر مرة واحدة لكل عنوان، بأي ترتيب. يمكن مزج العربية والإنجليزية واستخدام التشكيل في العناوين العربية. يدعم الاستيراد الفاصلة الإنجليزية والفاصلة المنقوطة الإنجليزية وعلامة الجدولة للفصل بين الأعمدة. يمكن إبقاء سطر الفاصل الأول مثل `sep=;` والصفوف الفارغة. تشير رسالة الخطأ إلى رقم السطر في الملف الأصلي.
2. كرّر بيانات المنافسة في الأعمدة الستة الأولى لكل الصفوف، وبيانات كل مورد من `supplier` إلى `extra` لكل بنوده. ثبّت الكمية للبند لدى جميع الموردين. يجوز اختلاف تنسيق القيمة الرقمية المكررة، مثل `30` و`٣٠٫٠٠`. أدخل المرجع والأسماء بالنص نفسه في كل صف. لا تستبدل الخانات الفارغة بأصفار في بعض الصفوف فقط.
3. استخدم أساسًا واحدًا للضريبة والعملة في جميع الصفوف. لا يضيف البرنامج ضريبة أو يحوّل العملة. يقبل الأرقام العربية والغربية، وبحد أقصى منزلتين عشريتين للمبالغ. مثلًا، `١٢٣٤٫٥٠` و`1234.50` لهما القيمة نفسها. استخدم النقطة أو الفاصل العشري العربي للكسور.
4. لا تكرر زوج المورد والبند. عند غياب سعر أو صف لبند موجود في عرض آخر، يبقى السعر فارغًا ويتطلب المراجعة. لا يمكن اكتشاف بند غائب عن الملف بأكمله. راجع قائمة البنود قبل المقارنة.
5. لقالب بلا عروض، أدخل صفًا لكل بند واترك أعمدة المورد الستة وسعر الوحدة فارغة في جميع الصفوف.

يشمل الملف حتى ١٠٠ بند و١٠٠ مورد و١٠٬٠٠٠ صف بيانات. إذا احتوى العرض على سعر زائد لا يقابله بند، صحّح عدد الأسعار قبل التصدير. يحافظ التصدير على الأسماء التي قد تقرؤها جداول البيانات كصيغ بإضافة علامة اقتباس مفردة في بدايتها. احفظ العمود المرجعي كنص في برنامج الجداول لتجنب حذف الأصفار في بداية المرجع. استخدم بيانات تجريبية أو مصرحًا بها فقط، وتجنب رفع ملفات العروض الفعلية إلى مستودع عام.

## English

Make a copy of the [sample](../examples/sample.csv) and save as **CSV UTF-8**. Keep one tender and one currency per file. Use one row per supplier and item. Ten suppliers quoting three items give 30 rows.

| Header | Meaning |
|---|---|
| `title` | Tender name |
| `ref` | Optional reference code |
| `currency` | SAR, USD, EUR or AED |
| `maxDays` | Delivery limit in whole days, zero or more |
| `minWarranty` | Minimum warranty in whole months, zero or more |
| `budget` | Cap on the bid total. Blank or zero disables this check |
| `supplier` | Unique supplier name |
| `days` | Offered delivery time in whole days |
| `warranty` | Offered warranty in whole months |
| `compliant` | `yes`, `no` or `pending`. A blank defaults to pending |
| `declared` | Optional stated total of the entire bid, including extra charges |
| `extra` | Nonnegative charges added once per bid. Blank means zero |
| `item` | Unique line item name |
| `qty` | Positive whole quantity |
| `unitPrice` | Positive price for one unit of that item |

- Provide all 15 headers once each, in any order. Arabic aliases appear in the first table. Use a comma, semicolon or tab delimiter. A first-line separator declaration such as `sep=;` is optional. Entirely empty rows are ignored. Error line numbers count both the declaration and blank rows. Enclose fields containing delimiters or newlines in double quotes. Double an embedded double quote. The browser rejects control characters within fields, so keep each name on a single line.
- Repeat the first six tender fields on every row. Repeat `supplier` through `extra` for all rows belonging to that supplier. Use the same quantity for an item throughout. Equal numeric values such as `30` and `٣٠٫٠٠` may have different formats. The first spelling is retained. Blanks and zeros must be consistent. Keep text values identical. Leading and trailing whitespace is trimmed. Set references to text in your spreadsheet to preserve leading zeros.
- Use a consistent tax basis. No automatic tax calculation or currency conversion takes place. Use up to two decimal places with a dot or Arabic decimal separator. A comma groups thousands. Both `١٢٣٤٫٥٠` and `1234.50` are valid.
- Duplicate supplier/item pairs are rejected. Missing prices and missing combinations stay blank for review. An item omitted from every bid cannot be inferred. Check the item list before comparing. The CSV writer rejects bids with more prices than items so an unmatched price cannot be lost on export.
- For an items-only template, use a single row per item. Leave all six supplier fields and `unitPrice` blank throughout.
- Maximum 100 items, 100 suppliers and 10,000 data rows. The parser limits decoded text to 8,388,608 UTF-16 code units. Exports include a UTF-8 BOM and prefix formula-like cells with an apostrophe. Import untrusted CSV as plain text in spreadsheet software. Keep real bid data out of public repositories.

### Example | مثال

Two bids for the same desk and lamp. Each extra charge applies once. The totals are SAR 2,620 and SAR 2,675.

```csv
title,ref,currency,maxDays,minWarranty,budget,supplier,days,warranty,compliant,declared,extra,item,qty,unitPrice
Office,RFQ-01,SAR,30,12,3000,North,15,24,yes,2620,20,Desk,10,250
Office,RFQ-01,SAR,30,12,3000,North,15,24,yes,2620,20,Lamp,10,10
Office,RFQ-01,SAR,30,12,3000,South,20,12,yes,2675,25,Desk,10,255
Office,RFQ-01,SAR,30,12,3000,South,20,12,yes,2675,25,Lamp,10,10
```
