# إدخال عروض الأسعار ومراجعتها · Spreadsheet workflow

## من جدول الأسعار إلى محضر اللجنة

افتح «لصق من Excel» واختر «تنزيل القالب» أو استخدم جدولك بهذا الترتيب. احذف صفوف وأسماء المثال قبل إدخال أسعار فعلية. استخدم ورقة واحدة، وابدأ بصف العناوين من الخلية A1. كل صف بعده لبند، وكل عمود بعد الكمية لمورّد.

| البند | الكمية | المورّد الأول | المورّد الثاني |
| --- | ---: | ---: | ---: |
| طاولات | 3 | 90.50 | 100 |
| كراسي | 6 | 40 | 50 |

1. أدخل سعر الوحدة الشامل بالعملة نفسها وتحقق من وحدة القياس. اترك السعر المفقود فارغًا ليراجعه المختص. الصفر ليس سعرًا صالحًا هنا. احذف أي صفوف للمجاميع أو الملاحظات.
2. اختر ملف XLSX من جهازك أو انسخ كامل النطاق والصقه مع العناوين. راجع الأسعار في القسم القابل للفتح ثم أدخل اسم المنافسة والعملة والحد الأقصى للتوريد بالأيام وأقل ضمان بالأشهر. ترك الميزانية فارغة أو إدخال صفر يلغي سقفها.
3. طابق ترتيب المورّدين قبل لصق مجموعة شروطهم. الصق القيم الرقمية فقط بدءًا من أول حقل مناسب. الترتيب هو مدة التوريد ثم الضمان ثم الرسوم الإضافية ثم الإجمالي المعلن. الصف الأول هنا للمورّد الأول، ويليه الثاني. تُحتسب الرسوم مرة واحدة. راجع الإجمالي بعد إدخالها.
4. حدّد مطابقة كل عرض من مستنداته يدويًا. تبدأ عروض جدول الأسعار الجديد بحالة «قيد التحقق». عند تعديل الجدول الأصلي وإعادة معاينته، أعد التحقق من شروط المورّدين. احفظ نسخة من المنافسة الحالية قبل استبدالها.
5. افتح «قائمة المراجعة» لمراجعة الفروق والنواقص وأسباب عدم الاستيفاء. استخدم «تعديل العرض» لتسجيل ملاحظة أو مرجع مستند حتى 160 حرفًا. وثّق مصدر أي تصحيح. الملاحظة وحدها لا تغيّر الحالة.
6. استخدم «عرض المستوفين فقط» في مقارنة البنود لمراجعة أقل سعر وحدة ضمن تلك المجموعة. التصفية لا تغيّر ترتيب العروض أو التقارير. افحص تفاوت الأسعار في ضوء وحدات القياس والمواصفات.
7. صدّر ملف Excel أو اطبع تقرير اللجنة. انقر «حفظ نسخة» لتحصل على ملف JSON كامل قبل الإغلاق. لا يوجد حفظ تلقائي. إذا أردت حماية الأسماء، اختر «حماية بكلمة مرور» ثم احفظ الملف المشفّر. تبقى المقارنة المرقّمة والأسعار مقروءة.

### تجربة تحقق سريعة

استخدم الجدول أعلاه. اضبط الميزانية على 1,000 ريال والحد الأقصى على 30 يومًا والضمان الأدنى على 18 شهرًا. أدخل للمورّد الأول 20 يومًا و20 شهرًا و5 ريالات إضافية وإجماليًا معلنًا 517. أدخل للثاني 25 يومًا و24 شهرًا دون رسوم. افترض مطابقة العرضين لهذا المثال فقط.

إجمالي الأول المحسوب 516.50 ريال، فيبقى للمراجعة بسبب فرق 0.50 ريال. إجمالي الثاني 600 ريال ويكون وحده مستوفيًا. إذا أثبت أصل العرض أن المبلغ الأول المعلن هو 516.50 ريال، صحح الحقل ووثّق المرجع. يصبح الأول أقل سعر مستوفٍ بفارق 83.50 ريال عن الثاني.

### تنسيق الملفات

- الحد 100 بند و100 مورّد. يدعم الاستيراد ملف XLSX بسيطًا حتى 8 ميغابايت، واللصق حتى نحو مليوني محرف. استخدم خلايا رقمية عادية ومنزلتين عشريتين للأسعار وكميات صحيحة موجبة. لا تستخدم صيغًا أو خلايا مدمجة أو صفوفًا مخفية أو تنسيق تواريخ أو نسب مئوية. لبعض تنسيقات Excel غير المدعومة، انسخ القيم والصقها وراجع المعاينة.
- تعرض ورقة المقارنة الإجمالي والترتيب والفروق وملاحظات المراجع. تعرض الثانية كل ملاحظة في صف مستقل. الثالثة مصفوفة أسعار الوحدات، والرابعة تعرض الأسعار والكميات وإجمالي كل بند. الفروق الموقعة هي المحسوب ناقص المبلغ المرجعي. الفرق السالب أمام عرض غير مؤهل يعكس سعره فقط.
- تقرير Excel يمثل حالة البيانات وقت التصدير. لتعديل النتائج ارجع إلى التطبيق وأعد التصدير. لا تقرأ الأداة ملفات PDF أو نماذج المورّدين الحرة. يتطلب الإدخال توحيد العملة ونطاق البنود والأسعار يدويًا.

## English

Use **Paste from Excel** to download an example template, paste a rectangular selection with the header row, or open a plain XLSX workbook. Replace all example content before use. Begin in A1 with item, quantity and one price column for each supplier. Keep a single visible worksheet with raw numeric values. Omit summary rows, formulas, merged cells, links, hidden content and custom number formats. The maximum is 100 items × 100 suppliers, with an 8 MiB file limit and a 2 Mi-character paste limit. If your browser cannot decompress a workbook, paste the selected values.

Use positive whole quantities and positive gross unit prices with up to two decimals. A blank price holds the bid for review. Match currency and scope beforehand. Confirm numbers in the preview. Enter the title, currency, maximum delivery days, minimum warranty months and optional budget. A zero or empty budget removes the cap.

Verify supplier order before pasting terms. The numeric columns accept a rectangular paste in this order — delivery days, warranty months, extra charges and stated total. Supplier names run down the rows. An empty fee counts as zero, an empty stated total skips reconciliation. A new matrix starts every supplier at **Not verified**. Set the specification decision individually after checking each source. A changed source grid resets supplier terms. Save the previous project before applying the new comparison.

Use **Review queue** to check missing data, discrepancies, failed checks and price alerts. During bid editing, record a short source reference or explanation in **Review notes**. The note does not alter eligibility. In the item matrix, **Show only eligible bids** restricts the highlighted minima and the copied table. The chart, report, full export and rankings retain their original scope.

The Excel report contains a comparison, a finding log, a unit price matrix and individual line totals. Money gaps subtract the lowest eligible total or the supplier's stated total from the computed amount. Ranks apply to eligible offers only. A lower unranked price may yield a negative gap. The workbook is a static snapshot. Recalculate by editing the project and exporting again. Use **Save a copy** in real-name mode for a plain JSON file including reviewer notes. For protected names, select **Password protection**, lock the project and save the encrypted file. The numbered prices remain readable. The [15-column bid CSV](CSV.md) carries bid inputs only. Keep exported files private and check all findings against source documents.
