# منهجية مقارنة العروض | Bid comparison method

## نطاق المقارنة

تقارن الأداة تكلفة توريد جميع البنود من مورد واحد. يتحقق المراجع من المستندات ويسجل نتيجة المطابقة الفنية بنفسه. تبقى الترسية من اختصاص اللجنة. إذا كانت المنافسة تسمح بتجزئة الترسية أو تتطلب أوزانًا فنية ومالية، فلا يكفي هذا الترتيب لاتخاذ القرار.

### إعداد البيانات والحساب

- استخدم عملة واحدة للمنافسة كلها من بين SAR وUSD وEUR وAED. لا تحوّل الأداة بين العملات.
- أدخل من بند واحد إلى 100 بند بأسماء مميزة، وحتى 100 عرض. ثبّت وحدة القياس لكل بند وأدخل الكمية كعدد صحيح موجب. سجّل التوريد بالأيام والضمان بالأشهر كأعداد صحيحة تبدأ من صفر.
- عند فحص الأسماء المكررة تتجاهل الأداة فروق حالة الأحرف والمسافات الزائدة وعلامات التنسيق غير المرئية المنسوخة مع النص. يبقى الاسم الأصلي في التقرير. ميّز البنود المتشابهة برمز الصنف أو المقاس، وتحقق من هوية المورد برقم تسجيله عند تشابه الأسماء.
- أدخل سعر وحدة موجبًا شاملًا للضريبة، وأدرج الرسوم الإضافية الشاملة للضريبة مرة واحدة لكل عرض. اترك الرسوم فارغة إذا كانت محسوبة ضمن أسعار الوحدات. لا تضيف الأداة ضريبة تلقائيًا.
- **إجمالي العرض المحسوب** يساوي مجموع حاصل ضرب كل كمية في سعر وحدتها، مضافًا إليه الرسوم. يُجرى الحساب بأجزاء من مئة من وحدة العملة. الحد الأعلى للمبلغ أو إجمالي البند أو العرض هو `999,999,999,999.99`. السعر المفقود أو غير الصالح يمنع حساب إجمالي العرض.

### قراءة النتيجة

| النتيجة | القاعدة |
| --- | --- |
| غير مؤهل | تجاوز مدة التوريد أو سقف الميزانية، أو نقص الضمان، أو تسجيل عدم المطابقة. المساواة مع الحدود مقبولة. الميزانية الفارغة أو الصفرية تلغي السقف. |
| قيد المراجعة | مطابقة معلّقة، أو بيانات مطلوبة ناقصة أو غير صالحة، أو اسم مورد مكرر، أو فرق ولو بمقدار 0.01 بين الإجمالي المعلن والمحسوب. الإجمالي المعلن اختياري. |
| مؤهل | استوفى الشروط المُدخلة دون ملاحظات تستدعي المراجعة. تُرتّب العروض المؤهلة تصاعديًا حسب الإجمالي المحسوب. |

عند اجتماع سبب لعدم التأهل مع ملاحظة للمراجعة، تظهر النتيجة «غير مؤهل» مع الاحتفاظ بالملاحظتين. تتشارك العروض المتساوية المرتبة نفسها مثل 1، 1، 3. إذا لم يتأهل أي عرض فلا يُحدَّد عرض أول.

**الوسيط والتنبيهات.** وسيط الإجماليات يشمل كل عرض أمكن حسابه مهما كانت حالته. بعد ترتيب القيم يكون الوسيط هو القيمة الوسطى أو متوسط القيمتين الوسطيتين إذا كان عدد القيم زوجيًا. لكل بند له ثلاثة أسعار وحدة صالحة على الأقل، يظهر تنبيه إذا ارتفع السعر أو انخفض عن وسيط البند بنسبة 25٪ أو أكثر. يشمل الحساب السعر نفسه والأسعار الصالحة في العروض غير المؤهلة أو غير المكتملة. التنبيه وحده لا يغيّر الترتيب.

### مثال تطبيقي

في [المثال التجريبي](../examples/sample.json) يبلغ السقف 150,000 ريال، وحد التوريد 30 يومًا، والحد الأدنى للضمان 24 شهرًا. بلغ إجمالي «أفق التقنية» 129,300 ريال وفق الحساب التالي.

`30 × 3,100 + 30 × 715 + 30 × 240 + 5 × 1,450 + 400 = 129,300`

جاء العرض أولًا بين ثلاثة عروض مؤهلة. قدّمت «نواة للحلول» سعرًا أقل بلغ 124,800 ريال، لكن التوريد يستغرق 42 يومًا. بقي عرض «سحابة الأعمال» قيد المراجعة لأن إجماليه المحسوب 141,600 ريال يتجاوز المعلن بمقدار 1,000 ريال. بلغ وسيط العروض الخمسة 137,500 ريال. أثار سعرا محطة التوصيل 200 و355 ريالًا تنبيهين مقارنة بوسيط البند البالغ 270 ريالًا.

---

## Scope

The comparison assumes one supplier delivers every item. A reviewer checks the documents and records technical compliance. The committee decides whether to award. Split awards and weighted technical or commercial scoring require separate evaluation.

### Inputs and calculation

- Use one currency throughout each tender. Supported currencies are SAR, USD, EUR and AED. There is no currency conversion.
- Use 1–100 uniquely named items and up to 100 bids. Match units of measure across suppliers. Quantities must be positive integers. Delivery days and warranty months must be whole numbers of zero or more.
- Duplicate checks ignore letter case, excess whitespace and invisible formatting marks copied with names. Original spelling is retained for reporting. Include a product code or size to distinguish similar items. Check supplier registration identifiers when two suppliers share a name.
- Enter positive tax-inclusive unit prices and add tax-inclusive charges once per bid. Leave charges blank if already included in unit prices. The engine adds no tax.
- **Calculated total** equals the sum of quantity times unit price for each item, plus charges. Arithmetic uses integer hundredths of the currency unit. Amounts, line totals and bid totals cannot exceed `999,999,999,999.99`. A missing or invalid price prevents calculation of the bid total.

### Reading the result

| Status | Rule |
| --- | --- |
| Failed | Delivery or budget exceeds the limit, warranty falls short, or a reviewer marked the bid noncompliant. Equality passes each limit. A blank or zero budget removes the cap. |
| Review | Compliance is pending, required data is missing or invalid, a supplier name is duplicated, or the optional stated total differs from the calculation by as little as 0.01. |
| Eligible | The bid meets the entered requirements with no unresolved review issues. Eligible bids rank by calculated total, lowest first. |

Failure takes precedence over review, with both findings retained. Ties share a rank, such as 1, 1, 3. If no bid qualifies, there is no first-place bid.

**Medians and alerts.** The overall median uses all calculable totals regardless of status. Sort the values and take the middle value, or average the two middle values for an even count. For each item with at least three valid unit prices, a price at least 25% above or below its median triggers an advisory flag. This calculation includes the price being checked and valid prices from failed or incomplete bids. An advisory alone has no effect on rank.

### Worked example

The [sample tender](../examples/sample.json) specifies a SAR 150,000 cap, delivery within 30 days and a minimum 24-month warranty. The first eligible bid, أفق التقنية, totals SAR 129,300.

`30 × 3,100 + 30 × 715 + 30 × 240 + 5 × 1,450 + 400 = 129,300`

Three bids qualify. The lower SAR 124,800 offer from نواة للحلول requires 42 days. The سحابة الأعمال offer needs review because its calculated SAR 141,600 total exceeds its stated amount by SAR 1,000. The median across five bids is SAR 137,500. Docking station prices of SAR 200 and SAR 355 both trigger alerts against the item median of SAR 270.
