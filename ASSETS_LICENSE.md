# سجل تراخيص ومصادر الأصول (ASSETS_LICENSE.md)

**اسم المشروع:** ملوك الأعماق (`king-of-deep`)  
**تاريخ الفحص والتوثيق:** 2026-12-14  
**الغرض:** توثيق جميع الأصول المرئية والصوتية والروابط الخارجية المتبقية في المشروع، وتحديد حالة الملكية الفكرية ومتطلبات الاستبدال أو التوثيق قبل النشر على **Google Play** و **Apple App Store**.

---

## ملخص إجمالي الأصول الحالية

| الفئة | العدد | الموقع | حالة الملكية / الترخيص |
| :--- | :---: | :--- | :--- |
| صور محلية (PNG / JPG / WEBP) | 122 | `public/` و `src/assets/images/` | 6 ملفات بأسماء مرجعية/مؤقتة تحتاج استبدالاً؛ 116 ملفاً تحتاج إثبات ملكية/توليد أصلي |
| فيديوهات محلية (MP4) | 1 | `public/background_video.mp4` | يحتاج توثيق مصدر/ترخيص تجاري |
| ملفات صوتية محلية (MP3 / WAV) | 11 | `public/audio/` | 10 مستخدمة + 1 غير مستخدم (`detonation_warning_voice.wav`) — تحتاج توثيق رخصة تجارية |
| خطوط مخصصة (Fonts) | 0 | — | **آمن 100%** (يعتمد على خطوط النظام الافتراضية فقط ولا توجد خطوط خارجية) |
| روابط صور خارجية (GitHub Raw) | 76+ | `raw.githubusercontent.com` | **مخاطرة عالية** (روابط خارجية غير مضمونة + تحتوي على 5 ملفات `IMG-*-WA*` وملفات `-extracted`) |
| روابط صور خارجية (Google Drive) | 1 | `drive.google.com` | **مخاطرة حرجة** (رابط Google Drive في `src/App.tsx:14122` معرض للحظر والتوقف) |

---

## 1. أصول محلية عالية المخاطرة (مرجعية أو مؤقتة الاسم — يُوصى باستبدالها)

| المسار | الاستخدام في الكود | سبب التصنيف | الإجراء المطلوب |
| :--- | :--- | :--- | :--- |
| `public/assets/aistudio/IMG-20261126-WA0032_a204d19c.jpg` | `src/components/TribeView.tsx` (خلفية شات القبيلة) | اسم ملف واتساب (`IMG-*-WA*`) غير موثق المصدر | استبدال بتصميم أصلي مملوك للمشروع ونقله إلى `public/backgrounds/` |
| `public/assets/aistudio/IMG-20261201-WA0002_056d4b9a.jpg` | `src/data.ts` (خلفية `pirate_fortress`) | اسم ملف واتساب (`IMG-*-WA*`) غير موثق المصدر | استبدال بتصميم أصلي مملوك ونقله إلى `public/backgrounds/` |
| `public/assets/aistudio/IMG-20261205-WA0016_a3267eb3.jpg` | `src/App.tsx`, `src/components/TribeMonsterHarborBattle.tsx`, `src/components/TribeView.tsx` | اسم ملف واتساب (`IMG-*-WA*`) غير موثق المصدر | استبدال برسم أصلي لوحش القبيلة ونقله إلى `public/assets/monsters/` |
| `public/assets/aistudio/IMG-20261205-WA0017_19227ee4.jpg` | `src/components/TribeMonsterHarborBattle.tsx` (خلفية ساحة الوحش) | اسم ملف واتساب (`IMG-*-WA*`) غير موثق المصدر | استبدال بخلفية أصلية ونقلها إلى `public/backgrounds/` |
| `public/assets/orig_bg.png` | `src/App.tsx` (خلفية `.bottom-nav`) | اسم يشير لأصل مرجعي أصلي (`orig_`) | التحقق من ملكيته أو إعادة تصميمه باسم واضح مثل `bottom_nav_wood.png` |
| `public/assets/workshop_boat_crop.png` | `src/components/ShipWorkshopModal.tsx` (قارب احتياطي) | اسم يشير لصورة مقصوصة (`_crop`) | استبدال برسم أصلي أو الاعتماد على مكون `ShipImage` مباشرة |

---

## 2. الأصول المحلية المستخدمة (تحتاج تثبيت حالة الملكية / الترخيص في هذا السجل)

> **ملاحظة:** استبدل `[قيد التوثيق]` في عمود الترخيص بإحدى الصيغ المعتمدة بعد مراجعتك:
> - `Original Work — Owned by Publisher` (عمل أصلي مصمم خصيصاً للعبة)
> - `AI-Generated — Commercial Rights Verified` (مولّد بالذكاء الاصطناعي بحقوق تجارية مؤكدة ومعدّل)
> - `CC0 / Royalty-Free Commercial License (<رابط/رقم الفاتورة>)`

### 2.1 الصور داخل `public/assets/aistudio/` (8 ملفات مسمّاة)
- `public/assets/aistudio/giant_monster_fish_transparent.png` — (`src/data.ts`, `src/data/rechargeCatalog.ts`) — **المصدر/الترخيص:** `[قيد التوثيق — يُنصح بنقله من مجلد aistudio/]`
- `public/assets/aistudio/ship-1-right_5c558417.png` — (`src/data/rechargeCatalog.ts`, `src/components/PirateShop.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/ship-2-right_57b75ccb.png` — (`src/data/rechargeCatalog.ts`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/ship-3-right_783ecfa5.png` — (`src/data/rechargeCatalog.ts`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/settings_hero_top.jpg` — (`src/components/SettingsView.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/settings_crown_shield.png` — (`src/components/SettingsView.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/settings_bottom_chest.png` — (`src/components/SettingsView.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- `public/assets/aistudio/settings_bottom_skull.png` — (`src/components/SettingsView.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`

### 2.2 صور الواجهة والأفاتار والميكانيكيين `public/assets/` (24 ملفاً)
- **أيقونات الشريط السفلي (6):** `icon_chat_bubble.png`, `icon_clan_alliance.png`, `icon_rank_attack.png`, `icon_settings_wheel.png`, `icon_shop_market.png`, `icon_storage_backpack.png` — **المصدر/الترخيص:** `[قيد التوثيق]`
- **أفاتار الدردشة والملف الشخصي (7):** `chat_avatar_1.png` إلى `chat_avatar_7.png` — **المصدر/الترخيص:** `[قيد التوثيق]`
- **صور الميكانيكيين (4):** `mechanic_small_photo.png`, `mechanic_medium_photo.png`, `mechanic_large_photo.png`, `mechanic_legendary_photo.png` — **المصدر/الترخيص:** `[قيد التوثيق]`
- **عناصر HUD والورشة والتنبيهات (7):** `top_hud_clean.png`, `profile_hex_default.png`, `profile_hex_frame.png`, `alerts_skull_icon.jpg`, `alerts_tile.png`, `ship_menu_card.jpg`, `ship_workshop_header.jpg` — **المصدر/الترخيص:** `[قيد التوثيق]`

### 2.3 الخلفيات `public/backgrounds/` (5 ملفات)
- `harbor_main.webp`, `leaderboard_bg.jpg`, `pirate_shop_bg.webp`, `ship_bg.webp`, `warehouse_bg.webp` — **المصدر/الترخيص:** `[قيد التوثيق]`

### 2.4 صور الأسماك `public/fish/` (61 ملفاً)
- `angler_abushas.png`, `badah.png`, `barracuda.png`, `bayad.png`, `black_devil_fish.png`, `blue_emerald_fish.png`, `blue_shield_fish.png`, `blue_zarkaa_fish.png`, `chinese_whale.png`, `coelacanth.png`, `coral_fish.png`, `crab.png`, `deep_sea_fish.png`, `deep_squid.png`, `deep_subaity.png`, `dolphin.png`, `dolphinfish_9.png`, `dragon_fish.png`, `dugong.png`, `flowerhorn.png`, `golden_sand_fish.png`, `golden_wave_fish.png`, `hamour.png`, `hareed.png`, `ice_sail_fish.png`, `iron_fin_fish.png`, `kanaad.png`, `land_dragon.png`, `laqaz.png`, `lionfish.png`, `mackerel.png`, `moses_fish.png`, `najal.png`, `najal_3.png`, `octopus.png`, `purple_moon_fish.png`, `qad.png`, `red_diamond_fish.png`, `red_flame_fish.png`, `royal_butterfly.png`, `royal_crown_fish.png`, `royal_crystal_fish.png`, `royal_manta.png`, `safi.png`, `safi_3.png`, `sardine_16.png`, `sea_crocodile.png`, `sea_devil_ray.png`, `sea_salmon.png`, `sea_snake.png`, `sea_urchin.png`, `seahorse.png`, `shaeri.png`, `shaeri_2.png`, `shark.png`, `shrimp.png`, `subaity.png`, `sultan_ibrahim.png`, `swordfish.png`, `trigger_turs.png`, `tuna.png`
- **المصدر/الترخيص:** `[قيد التوثيق]`

### 2.5 صور الطاقم والموارد والسفن المحلية والأيقونات
- **`public/images/` (4):** `golden_hunter_cutout.png`, `luck_pirate_cutout.png`, `sailor_cutout.png`, `ship_pilot_cutout.png` — **المصدر/الترخيص:** `[قيد التوثيق]`
- **`public/icons/res/` (2):** `gem.webp`, `gold-coin.webp` — **المصدر/الترخيص:** `[قيد التوثيق]`
- **`public/ships/` (2):** `ship_30.webp`, `ship_31.webp` (`src/components/BombingTickerAndModal.tsx`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- **`public/` (2):** `icon-192.png`, `icon-512.png` (`public/manifest.json`) — **المصدر/الترخيص:** `[قيد التوثيق]`
- **`src/assets/images/` (8):** `destroyed_port_1784900250438.jpg`, `tribe_monster_icon_1796481600139.jpg`, `recharge_shell_gems_1787165355968.jpg`, `recharge_chest_gems_1787165366961.jpg`, `recharge_barrel_gems_1787165379786.jpg`, `recharge_iron_chest_1787165390766.jpg`, `recharge_pirate_ship_1787165401248.jpg`, `recharge_royal_chest_1787165414511.jpg` — **المصدر/الترخيص:** `[قيد التوثيق]`

### 2.6 الفيديو المحلي (1 ملف)
- `public/background_video.mp4` (`public/sw.js`, `src/utils/offlineVideoCache.ts`) — **المصدر/الترخيص:** `[قيد التوثيق — تأكد من عدم وجود علامة مائية أو حقوق موسيقية/بصرية]`

### 2.7 الملفات الصوتية `public/audio/` (11 ملفاً)
| الملف | الحالة | الاستخدام | الترخيص / ملاحظات |
| :--- | :--- | :--- | :--- |
| `small_rocket_incoming.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `small_rocket_explosion.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `medium_rocket_incoming.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `medium_rocket_explosion.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `large_rocket_incoming.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `large_rocket_explosion.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `atomic_bomb_drop.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `atomic_bomb_explosion.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `media_bomb_explosion.mp3` | مستخدم | `src/utils/explosionSound.ts` | `[قيد التوثيق — يوجد بديل Web Audio توليدي في الكود]` |
| `detonation_message_clip.mp3` | مستخدم | `src/utils/explosionSound.ts`, `src/utils/warningDetonationSound.ts` | `[أولوية عالية للتدقيق — تحقق من عدم احتوائه على مقطع صوتي/موسيقي محمي بحقوق]` |
| `detonation_warning_voice.wav` | **غير مستخدم** | لا يوجد استدعاء في الكود | يُوصى بحذفه لتقليل حجم التطبيق وتجنب وجود ملف صوتي غير موثق |

---

## 3. الأصول والروابط الخارجية (يجب نقلها محلياً أو لـ CDN مملوك قبل النشر)

### 3.1 رابط Google Drive (حرج)
- `https://drive.google.com/thumbnail?id=1yxJhSwIyEV7b1X9Pe6k5Bdw_qXV6AibT&sz=w1600`
  - **الموقع:** `src/App.tsx:14122` (`#map-canvas`)
  - **المخاطرة:** غير موثوق تقنياً (حدود طلبات + توقف مفاجئ) وغير موثق المصدر. يجب استبداله بملف محلي داخل `public/backgrounds/`.

### 3.2 روابط `raw.githubusercontent.com` (76+ أصلاً خارجياً)
1. **مستودع `alwjyhnyazsrhan-blip/my-game-assets` (71 رابطاً):**
   - **5 صور بأسماء واتساب (`IMG-*-WA*`) — أولوية استبدال قصوى:**
     - `IMG-20260722-WA0063.jpg` (`src/components/LandingScreen.tsx`)
     - `IMG-20260722-WA0057.jpg` (`src/components/SigninScreen.tsx`)
     - `IMG-20260722-WA0058.jpg` (`src/components/RegisterScreen.tsx`)
     - `IMG-20260705-WA0016.jpg` و `IMG-20260705-WA0017.jpg` (`src/components/ShipImage.tsx` — `getShipCardRect`)
   - **36 صورة سفن وغواصات:** `ship_01.png`..`ship_12.png`, `13_ship.png`, `14_ship.png`, `ship-15.png`, `ship-16.png`, `17_ship.png`, `18_alfateh.png`..`24_almuheet.png`, `ship-25.png`..`ship-30.png`, `submarine_1_gold_saudi%20(1).png`, `submarine_2_green_aura.png`..`submarine_6_saudi_classic.png` (`src/components/ShipImage.tsx`, `src/data.ts`)
   - **10 صور أسلحة وخلفياتها:** `weapon-*.png` و `01..05_*_no_weapon.png` (`src/data.ts`)
   - **18 صورة طاقم وخلفيات بطاقات:** `person-*.png`, `bg-*.jpg.png`, `ship-guardian-cutout.png`, `pirate-card-background-extracted.jpg.png` (`src/data.ts`) — *انتبه لكلمة `extracted` في الاسم وتأكد أن الأصل مملوك وليس مقتبساً من لعبة أخرى*
   - **صورتان إضافيتان:** `golden_fishing_net.png`, `whale-humpback.png` (`src/App.tsx`)
2. **مستودع `alwjyhnyazsrhan-blip/Aamaaq`:**
   - صور مستويات الميناء الديناميكية `level-01.png` إلى `level-35.png` (`src/data.ts`, `src/App.tsx`)
3. **مستودع `alwjyhnyazsrhan-blip/FISH`:**
   - صور مستويات بيت السمك الديناميكية `level-01.png` إلى `level-35.png` (`src/data.ts`, `src/App.tsx`)

---

## 4. المكتبات البرمجية والخطوط
- **الخطوط:** خطوط النظام فقط (`system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `sans-serif`) — لا توجد أي التزامات ترخيص خطوط.
- **مكتبات مفتوحة المصدر (npm):** تعتمد الحزم المثبتة (`react`, `vite`, `express`, `tailwindcss`, `lucide-react`, `motion`, `firebase`, `@supabase/supabase-js`, `nodemailer`) على رخص مفتوحة المصدر متوافقة تجارياً (MIT / Apache-2.0 / ISC). يُنصح بتضمين صفحة "تراخيص المصادر المفتوحة" داخل الإعدادات قبل النشر.
