# دليل تجهيز ورفع «ملوك الأعماق» على Google Play و Apple App Store (Capacitor)

تم تجهيز المشروع بالكامل للعمل كتطبيق موبايل رسمي عبر **Capacitor** مع الحفاظ التام على نسخة الويب والخادم (`server.ts`).

---

## 1. إعدادات المشروع الجاهزة

- **اسم التطبيق:** `ملوك الأعماق`
- **معرّف الحزمة (App ID / Bundle ID):** `com.molookalaamaq.game`
- **مجلد البناء:** `dist`
- **ملف الإعدادات:** `capacitor.config.ts`
- **الاتصال بالخادم السحابي:** عبر متغير البيئة `VITE_API_URL` (يُستخدم تلقائياً لجميع طلبات `/api/*` عند البناء للموبايل، بينما تستمر نسخة الويب بالعمل على المسارات النسبية).
- **فصل بوابات الدفع تلقائياً:**
  - في نسخة الويب: تعمل بوابات الدفع الخارجية (Moyasar / Stripe) كما هي.
  - في نسخة تطبيق الموبايل (Capacitor): تختفي بوابات الدفع الخارجية تلقائياً وتظهر واجهة الشراء الرسمي داخل التطبيق (`Google Play` / `Apple App Store`) الجاهزة للربط عبر `window.NativeStoreBilling`.
- **توافق الجوال:** دعم كامل للحواف الآمنة (`Safe Area`) للآيفون والأندرويد، ومنع التكبير العشوائي عند حقول الإدخال، وقفل الاتجاه العمودي (`portrait`).
- **الصفحات والروابط الإلزامية للمتاجر على الخادم:**
  - `/privacy` (سياسة الخصوصية)
  - `/terms` (شروط الاستخدام)
  - `/delete-account` (حذف الحساب — إلزامي في Google Play)
  - `/support` (الدعم الفني — إلزامي في App Store)
  - `/.well-known/assetlinks.json` و `/.well-known/apple-app-site-association`

---

## 2. تجهيز متغير الخادم قبل بناء نسخة الموبايل

أنشئ ملف `.env.production` محلياً قبل البناء للموبايل وضع فيه رابط خادمك المنشور على السحابة:

```env
VITE_API_URL=https://YOUR-CLOUD-BACKEND-DOMAIN.com
```

---

## 3. خطوات بناء ملف AAB لمتجر Google Play (Android)

على جهازك (بعد تثبيت Node.js و Android Studio):

```bash
npm install
npm run cap:add:android
npm run cap:sync
npm run cap:android
```

داخل **Android Studio**:
1. انتظر اكتمال مزامنة Gradle.
2. من القائمة العلوية اختر: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
3. أنشئ مفتاح توقيع (`Keystore`) واحفظه بمكان آمن، ثم أنشئ نسخة **Release**.
4. ارفع ملف `app-release.aab` في **Google Play Console**.
5. انسخ بصمة `SHA-256` من **Play App Signing** وأضفها في متغير البيئة `ANDROID_SHA256_CERT_FINGERPRINT` على الخادم.

---

## 4. خطوات بناء ملف IPA لمتجر Apple App Store (iOS)

على جهاز **macOS** مع **Xcode** وحساب Apple Developer:

```bash
npm install
npm run cap:add:ios
npm run cap:sync
npm run cap:ios
```

داخل **Xcode**:
1. حدد الهدف **App** ثم افتح **Signing & Capabilities** واختر فريقك (`Team`) وتأكد من `Bundle Identifier = com.molookalaamaq.game`.
2. أضف الأيقونة `public/icon-1024.png` داخل `Assets.xcassets → AppIcon`.
3. اختر جهاز البناء **Any iOS Device (arm64)**، ثم من القائمة العلوية اختر **Product → Archive**.
4. من نافذة Organizer اضغط **Distribute App → App Store Connect → Upload**.
5. أضف `APPLE_TEAM_ID` و `IOS_BUNDLE_ID=com.molookalaamaq.game` على الخادم.

---

## 5. معرّفات منتجات الشراء داخل التطبيق (In-App Purchases)

أنشئ هذه المعرّفات المتطابقة في **Google Play Console** و **App Store Connect** (النوع: `Consumable`):

| الباقة داخل اللعبة | معرّف المنتج (Product ID) |
| :--- | :--- |
| عرض 1,000 جوهرة | `com.molookalaamaq.pack_1000_gems` |
| عرض 4,000 جوهرة | `com.molookalaamaq.pack_4000_gems` |
| عرض 15,000 جوهرة | `com.molookalaamaq.pack_15000_gems` |
| عرض 35,000 جوهرة | `com.molookalaamaq.pack_35000_gems` |
| عرض 75,000 جوهرة | `com.molookalaamaq.pack_75000_gems` |
| عرض 165,000 جوهرة | `com.molookalaamaq.pack_165000_gems` |
| باقة سفن الشحن الأسطورية | `com.molookalaamaq.pack_cargo_ships_70` |

> لربط الفوترة الرسمية في الموبايل، ثبّت `@revenuecat/purchases-capacitor` أو `cordova-plugin-purchase` وعرّف `window.NativeStoreBilling` عند تشغيل التطبيق ليتم استدعاؤه تلقائياً من شاشة الشحن.
