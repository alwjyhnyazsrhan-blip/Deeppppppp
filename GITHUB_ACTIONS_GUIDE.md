# دليل البناء التلقائي عبر GitHub Actions (Android AAB و iOS IPA)

يحتوي المشروع على ملفي سير عمل جاهزين للبناء التلقائي عند كل `push` إلى الفرع الرئيسي (`main` / `master`) أو يدوياً من تبويب **Actions** في GitHub:
- **أندرويد (`.aab`):** `.github/workflows/build-android.yml`
- **آيفون (`.ipa`):** `.github/workflows/build-ios.yml`

---

## 1. إضافة أسرار GitHub Secrets المطلوبة

افتح مستودع المشروع في GitHub ثم انتقل إلى:
**Settings → Secrets and variables → Actions → New repository secret**

### أ) الأسرار المشتركة (مطلوبة لكلا النظامين)
| اسم السر (Secret) | الوصف |
| :--- | :--- |
| `VITE_API_URL` | رابط خادمك المنشور على السحابة (مثال: `https://api.yourdomain.com`) دون `/` في النهاية |
| `VITE_SUPABASE_URL` | *(اختياري)* رابط مشروع Supabase إذا أردت تجاوز القيمة الافتراضية |
| `VITE_SUPABASE_ANON_KEY` | *(اختياري)* مفتاح Supabase العام |

### ب) أسرار توقيع أندرويد (Google Play `.aab`)
| اسم السر (Secret) | الوصف |
| :--- | :--- |
| `KEYSTORE_BASE64` | ملف التوقيع `.keystore` مشفراً بصيغة Base64 |
| `KEYSTORE_PASSWORD` | كلمة مرور ملف الـ Keystore |
| `KEY_ALIAS` | الاسم المستعار للمفتاح داخل الـ Keystore |
| `KEY_PASSWORD` | كلمة مرور المفتاح (`keypass`) |

**لإنشاء مفتاح Keystore وتشفيره إلى Base64:**
```bash
keytool -genkey -v -keystore release.keystore -alias molook_key -keyalg RSA -keysize 2048 -validity 10000
base64 -w 0 release.keystore   # على Linux (أو base64 -i release.keystore | tr -d '\n' على macOS)
```

### ج) أسرار توقيع آبل (Apple App Store `.ipa`)
| اسم السر (Secret) | الوصف |
| :--- | :--- |
| `APPLE_CERT_P12_BASE64` | شهادة التوزيع `Apple Distribution` بصيغة `.p12` مشفرة بـ Base64 |
| `APPLE_CERT_PASSWORD` | كلمة مرور ملف `.p12` |
| `APPLE_PROVISIONING_PROFILE_BASE64` | ملف `App Store Provisioning Profile` (`.mobileprovision`) للمعرّف `com.molookalaamaq.game` مشفراً بـ Base64 |
| `APPLE_TEAM_ID` | معرّف فريقك في Apple Developer (مثال: `AB12CD34EF`) |

**لتشفير ملفات آبل إلى Base64 على macOS:**
```bash
base64 -i distribution.p12 | tr -d '\n'
base64 -i profile.mobileprovision | tr -d '\n'
```

> **ملاحظة:** إذا شغّلت البناء قبل إضافة أسرار التوقيع، سينجح البناء كاختبار تلقائي وينتج نسخة غير موقّعة (`unsigned`) للتحقق من سلامة المشروع، وبمجرد إضافة الأسرار سيصدر ملف `.aab` و `.ipa` موقّعين وجاهزين للرفع مباشرة.

---

## 2. كيفية التشغيل وتحميل ملفات AAB و IPA

1. ارفع التعديلات إلى فرع `main` (أو افتح تبويب **Actions** في GitHub).
2. اختر سير العمل المطلوب:
   - **Build Android AAB (Google Play)**
   - **Build iOS IPA (Apple App Store)**
3. للتشغيل اليدوي، اضغط **Run workflow** (يمكنك اختيارياً تحديد رقم الإصدار أو `export_method`).
4. بعد اكتمال البناء باللون الأخضر، انزل إلى قسم **Artifacts** أسفل صفحة التشغيل وحمّل:
   - `android-aab-signed` ← يحتوي على `molook-alaamaq-signed.aab` لرفعه إلى **Google Play Console**.
   - `ios-ipa-signed` ← يحتوي على `molook-alaamaq.ipa` لرفعه عبر تطبيق **Transporter** إلى **App Store Connect**.
