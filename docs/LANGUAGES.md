# اللغات والترجمة · Languages

## اختيار اللغة

تتضمن النسخة 60 لغة تعمل دون اتصال بالإنترنت. تظهر 61 نتيجة لأن للصينية خيارين، المبسطة والتقليدية. تبدأ الواجهة باللغة العربية. اضغط رمز الكرة الأرضية وابحث باسم اللغة بالعربية أو بالإنجليزية أو بلغتها، أو اكتب رمزها مثل `fr`. يمكنك فتح رابط بلغة محددة بإضافة `?lang=fr` إلى نهاية عنوان الصفحة.

يتغيّر اتجاه القراءة وتنسيق الأرقام ونصوص الواجهة والتنبيهات وتقرير اللجنة وملف النتائج. يظل النص الذي تدخله كما هو، بما فيه أسماء المورّدين والبنود. لا يتغير المبلغ ولا ترتيب العروض لمجرد تغيير اللغة. حافظ على [صيغة أعمدة ملف الاستيراد](CSV.md) بالعربية أو الإنجليزية حتى عند استخدام لغة أخرى.

يحفظ التطبيق رمز اللغة المدمجة التي تختارها فقط إذا سمح المتصفح بذلك. احفظ نسخة المنافسة قبل التحديث أو الإغلاق. لم تخضع جميع الترجمات لمراجعة لغوية متخصصة. راجع المصطلحات والأرقام في المستندات الأصلية قبل اعتماد تقرير رسمي.

## إضافة لغة

1. افتح «لغات أخرى» وحدد اللغة أو اكتب رمزًا مثل `cy` للويلزية.
2. اضغط «تنزيل قالب الترجمة». ترجم النصوص الإنجليزية في مصفوفة `messages` واحفظ الملف بترميز UTF-8. اترك عناصر المصفوفة بالترتيب نفسه وحافظ على المتغيّرات مثل `{0}` و`{1}` في كل نص.
3. ارجع إلى «لغات أخرى» واختر «تحميل ترجمة · JSON». تأكد من أن اللغة واتجاه النص والتقرير صحيحة. تبقى الترجمة الإضافية في الصفحة الحالية فقط. احتفظ بالملف لتحميله مرة أخرى.

إذا ظهر زر الترجمة بالذكاء الاصطناعي، يمكنك تجربة مترجم الجهاز على نصوص الواجهة الإنجليزية فقط. يعتمد نجاحه على توفر اللغة في المتصفح، وقد يحتاج المتصفح إلى تنزيل نموذج. لن تُرسل بيانات العروض إلى المترجم. بعد نجاح الترجمة، افتح قائمة اللغات واحفظ نسخة للاستخدام لاحقًا.

## Switching languages

Use the globe menu to search by native name, English name, Arabic name or code. The initial language is Arabic. An explicit `?lang=fr` on the page URL takes precedence over the saved selection. Browser storage, where available, remembers the last built-in language you select. Export your tender before reloading.

All 61 built-in choices work offline, covering 60 languages with two Chinese scripts. The menu changes the interface, number formatting, alerts, report and results CSV. User-supplied text, amounts, eligibility and rankings stay intact. Keep the [input schema](CSV.md) in English or Arabic. The documentation and some technical diagnostics are in Arabic and English. Have a fluent procurement reviewer check the translated terminology before formal use.

## Adding a language

Open **Other languages**, choose a language or enter a code such as `cy` and download the template. Translate the English strings in place, then load the JSON through the same menu. Additional languages are held in page memory. Keep the file if you want to reuse it.

- Use UTF-8 JSON up to 1 MiB. Preserve `format` as `OpenTender/1`. Set `locale` to a valid language tag with a two- or three-letter base code. A custom file cannot replace a built-in tag.
- Keep the 300 strings in `messages` in their original order. Preserve the placeholders in each string, including repeats. Use plain text with no markup, line breaks, pipe characters, directional overrides or HTML entities. No message may exceed 1,400 UTF-16 code units. A completely unchanged English template is rejected. Earlier custom packs with 240, 270 or 280 strings use English for the added controls.
- Where offered, optional on-device translation passes only the static English message list to the browser's translator. Language availability varies and a model download may be needed. The app discards incomplete results. Save the completed translation from the language menu to reuse it.
- For a permanent contribution, follow the numbered, ten-message rows in [en.txt](../locales/en.txt). Save as `locales/CODE.txt` using a canonical tag. Rebuild with `npm run build` and run `npm test`. Verify the main view, edit forms, direction, amounts, alerts and printable report on a phone and a larger screen.

## رموز اللغات المدمجة · Bundled language codes

`node cli/brief.js examples/sample.json --lang fr` generates a local French report. The CLI accepts built-in codes. Browser-only translations stay in the browser.

| Code | العربية | English | Native name |
| --- | --- | --- | --- |
| `af` | الأفريقانية | Afrikaans | Afrikaans |
| `ar` | العربية | Arabic | العربية |
| `az` | الأذربيجانية | Azerbaijani | azərbaycan |
| `bg` | البلغارية | Bulgarian | български |
| `bn` | البنغالية | Bangla | বাংলা |
| `bs` | البوسنية | Bosnian | bosanski |
| `ca` | الكتالانية | Catalan | català |
| `ckb` | السورانية الكردية | Central Kurdish | کوردیی ناوەندی |
| `cs` | التشيكية | Czech | čeština |
| `da` | الدانمركية | Danish | dansk |
| `de` | الألمانية | German | Deutsch |
| `el` | اليونانية | Greek | Ελληνικά |
| `en` | الإنجليزية | English | English |
| `es` | الإسبانية | Spanish | español |
| `et` | الإستونية | Estonian | eesti |
| `fa` | الفارسية | Persian | فارسی |
| `fi` | الفنلندية | Finnish | suomi |
| `fil` | الفلبينية | Filipino | Filipino |
| `fr` | الفرنسية | French | français |
| `ha` | الهوسا | Hausa | Hausa |
| `he` | العبرية | Hebrew | עברית |
| `hi` | الهندية | Hindi | हिन्दी |
| `hr` | الكرواتية | Croatian | hrvatski |
| `hu` | الهنغارية | Hungarian | magyar |
| `id` | الإندونيسية | Indonesian | Indonesia |
| `is` | الأيسلندية | Icelandic | íslenska |
| `it` | الإيطالية | Italian | italiano |
| `ja` | اليابانية | Japanese | 日本語 |
| `kk` | الكازاخستانية | Kazakh | қазақ тілі |
| `km` | الخميرية | Khmer | ខ្មែរ |
| `ko` | الكورية | Korean | 한국어 |
| `lt` | الليتوانية | Lithuanian | lietuvių |
| `lv` | اللاتفية | Latvian | latviešu |
| `mn` | المنغولية | Mongolian | монгол |
| `mr` | الماراثية | Marathi | मराठी |
| `ms` | الماليزية | Malay | Melayu |
| `nb` | النرويجية بوكمال | Norwegian Bokmål | norsk bokmål |
| `nl` | الهولندية | Dutch | Nederlands |
| `pa` | البنجابية | Punjabi | ਪੰਜਾਬੀ |
| `pl` | البولندية | Polish | polski |
| `ps` | البشتو | Pashto | پښتو |
| `pt` | البرتغالية | Portuguese | português |
| `ro` | الرومانية | Romanian | română |
| `ru` | الروسية | Russian | русский |
| `sk` | السلوفاكية | Slovak | slovenčina |
| `sl` | السلوفانية | Slovenian | slovenščina |
| `so` | الصومالية | Somali | Soomaali |
| `sq` | الألبانية | Albanian | shqip |
| `sr` | الصربية | Serbian | српски |
| `sv` | السويدية | Swedish | svenska |
| `sw` | السواحلية | Swahili | Kiswahili |
| `ta` | التاميلية | Tamil | தமிழ் |
| `th` | التايلاندية | Thai | ไทย |
| `tr` | التركية | Turkish | Türkçe |
| `uk` | الأوكرانية | Ukrainian | українська |
| `ur` | الأوردية | Urdu | اردو |
| `uz` | الأوزبكية | Uzbek | o‘zbek |
| `vi` | الفيتنامية | Vietnamese | Tiếng Việt |
| `zh-Hans` | الصينية المبسطة | Simplified Chinese | 简体中文 |
| `zh-Hant` | الصينية التقليدية | Traditional Chinese | 繁體中文 |
| `zu` | الزولو | Zulu | isiZulu |
