# Pilot öncesi hazırlık planı

Kaynak: 30 Kasım 2026 geliştirici geri bildirimi ve bunun repoya karşı
yapılan iki bağımsız incelemesi (Claude + Fable). Bu dosya hem ekip hem de
görevi yürütecek agent için tek doğruluk kaynağıdır.

## Çalışma kuralları (agent için bağlayıcı)

- `master` korumalı: doğrudan push yok. **Her görev = bir dal + bir küçük PR.**
  Dal adı: `claude/<görev-kodu>-<kısa-ad>` (ör. `claude/t2-sentry`).
- Bir PR tek bir görevi kapsar; hedef < 400 satır değişiklik (çeviri ve test
  dosyaları hariç). Büyürse ikiye böl.
- PR açıklaması `.github/pull_request_template.md` başlıklarını izler
  (T1'de eklenir).
- Her PR'dan önce: `npm run lint && npm run typecheck && npm run check:design
  && npm test`, veritabanı değiştiyse `npm run test:db`, sonunda
  `npm run i18n:sync` (veya en azından `npm run i18n:check`).
- Veritabanı değişikliği = yeni migration dosyası (eskiler düzenlenmez) +
  `supabase/tests/policies.sql` içinde ilgili yetki testi.
- UI değişikliği `src/design-system` ve `AGENTS.md` kurallarına uyar.
- Canlı Supabase/Vercel'e dokunan veya veri silen her adım (özellikle T8)
  kullanıcı onayı olmadan çalıştırılmaz.
- Sıra: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9. T3–T6 birbirinden
  bağımsızdır, gerekirse paralel yürür.

---

## A. Kod dışı işler (ekip)

Bu hafta:
- [ ] 20+ öğrenciyle görüşme. "Kullanır mısın?" değil, **"son ev/ev arkadaşı
      arayışında ne yaptın, ne ters gitti?"** diye sor.
- [ ] 5–10 kişiyi elle eşleştir (WhatsApp/Google Form). Eşleştirme
      kriterlerinin (`src/lib/matching.ts`) işe yarayıp yaramadığını not et.
- [ ] ESN Riga, öğrenci parlamentosu ve bir üniversite konut ofisiyle ilk temas.
- [ ] Hedef dönemi seç: Şubat girişi (talep Ocak–Şubat'ta yükselir).
- [ ] GitHub ayarları (aşağıdaki "GitHub ayarları" bölümü).

Pilot öncesi:
- [ ] 12+ test kullanıcısı: aynı şehir, aynı dönem, oda sahibi / oda arayan dengeli.
- [ ] Gizlilik metni ve kullanım koşulları: hukukçu veya üniversite hukuk
      kliniği (GDPR; veri sorumlusu, saklama süresi, Supabase bölgesi).
- [ ] Moderasyon nöbeti: kim, raporlara kaç saat içinde bakılır.
- [ ] Başarı eşikleri: ör. eşleşenlerin %X'i sohbet, %Y'si buluşma,
      en az N çift birlikte eve çıktı.
- [ ] E-posta sağlayıcı (Resend/Postmark) hesabı ve alan adı doğrulaması (T5, T7).
- [ ] Sentry hesabı ve DSN (T2).
- [ ] "Yalnızca kadın/erkek" filtresi için Letonya'da yerel hukuk kontrolü.

Pilot sonrası (verilere göre): gelir görüşmeleri, etkinlik serisi
("ev arkadaşı speed-dating"), mobil kararı.

---

## B. Kod görevleri

### T1 — Kodlama/güvenlik kuralları ve PR şablonu
Amaç: Claude/Gemini kodunun tutarlı olması, incelemenin kolaylaşması.
- `.claude/skills/roompair-security/SKILL.md`: RLS zorunluluğu, `security
  definer` fonksiyonlarda `set search_path = ''`, `private` şeması kullanımı,
  sütun bazlı grant'ler, migration yazma kuralları (asla eski migration'ı
  düzenleme, geri alınamaz işlemleri ayrı PR), gizli anahtar yönetimi
  (yalnızca env, `NEXT_PUBLIC_` asla gizli değil), kullanıcı girdisi doğrulama,
  hata mesajlarında veri sızdırmama. Mevcut örneklere bağlantı ver
  (`20261110130245_moderation.sql`, `20261126090000_defense_in_depth.sql`).
- `.claude/skills/roompair-workflow/SKILL.md`: küçük PR, kontrol komutları,
  i18n, design-system kuralları (AGENTS.md'ye işaret eder, kopyalamaz).
- `AGENTS.md`: kısa "Güvenlik ve veritabanı" bölümü + skill'lere bağlantı.
- `.github/pull_request_template.md`: Ne / Neden / Nasıl test edildi /
  Veritabanı değişikliği var mı / Ekran görüntüsü.
- Kabul: dosyalar mevcut, CI yeşil.

### T2 — Hata takibi (Sentry)
- `@sentry/nextjs` ekle. Next.js sürümü değişik: önce
  `node_modules/next/dist/docs/01-app/` altındaki instrumentation rehberini oku.
- `src/instrumentation.ts`, `src/instrumentation-client.ts` (dokümana göre),
  `src/app/error.tsx` ve yoksa `src/app/global-error.tsx` içinde
  `captureException`.
- `src/lib/backend/remote.ts` hata yollarında yakalama (kişisel veri,
  mesaj içeriği, e-posta gönderme: `beforeSend` ile temizle, `sendDefaultPii: false`).
- `next.config.ts` CSP `connect-src`'ye Sentry ingest alan adı (yalnızca DSN varsa).
- DSN yoksa tamamen kapalı çalışmalı (demo modu ve CI etkilenmez).
- `/privacy` sayfasına hata takibi satırı.
- Kabul: DSN ile deneme hatası Sentry'de görünür; DSN olmadan build ve testler aynı.

### T3 — Pilot metrikleri (huni)
Retention değil, **eşleşme → sohbet → buluşma → birlikte eve çıkma** zinciri.
- Yeni migration: moderatörlere açık `public.pilot_funnel(since date)`
  fonksiyonu; mevcut tablolardan (`swipes`, `matches`, `messages`) sayar:
  profil tamamlayan, beğeni atan, eşleşen, ilk mesaj, karşılıklı mesaj
  (ikisi de yazdı). Ayrı olay takibi gerekmez.
- "Buluştuk mu / birlikte taşındık mı" için sohbet içinde iki taraflı,
  isteğe bağlı küçük bir soru (`match_outcomes` tablosu: match_id, user_id,
  outcome `met|moved_in|not_a_fit`, RLS: yalnızca eşleşmenin tarafları yazar).
- Moderasyon penceresine (`ModerationDialog.tsx`) "Pilot" sekmesi veya
  basit bir sayı tablosu.
- Testler: `policies.sql` (üye fonksiyonu çağıramaz, başkasının sonucunu yazamaz).

### T4 — Moderasyonu tamamlama
Mevcut: rapor, engelleme, `moderation_queue()`, `review_report()`, askıya alma.
- Yeni migration:
  - `private.moderation_actions` (kim, ne zaman, hangi üye/rapor, işlem,
    not). `review_report` ve yeni fonksiyonlar buraya yazar.
  - `public.unsuspend_member(member uuid, note text)` (yalnızca moderatör).
  - `review_report`'a `note text` parametresi (askı gerekçesi).
  - `moderation_queue()` dönüşüne `details` ve raporlayan–raporlanan arasında
    eşleşme/sohbet olup olmadığı. Mesaj içeriği **gösterilmez** (gizlilik);
    gerekiyorsa rapor eden kişi ayrıntıya yazar.
  - Askıya alınan hesabın e-postasını `private.banned_emails` içine kaydet;
    aynı e-postayla yeni kayıt engellensin (auth hook veya `auth.users`
    insert trigger'ı — Supabase dokümanına bak, en sade güvenli yolu seç).
  - `public.add_moderator(email)`: yalnızca mevcut moderatör çağırabilir.
- `ModerationDialog.tsx`: ayrıntı, not alanı, askıyı kaldırma, işlem geçmişi.
- Testler: `policies.sql` içinde her yeni fonksiyon için yetki testleri.
- `docs/database.md` ve `docs/BACKLOG.md` güncellemesi.

### T5 — E-posta onayı ve öğrenci doğrulaması
- `supabase/config.toml`: `[auth.email] enable_confirmations = true` (yerel).
  Canlıda Supabase panelinden + özel SMTP (ekip yapar; PR'da adımları yaz).
- Yeni migration: `public.university_domains` (alan adı, üniversite adı;
  yalnızca okunur), `private.verify_student()` — e-posta onaylı ve alan adı
  listede ise `profiles.verified = true`. Kullanıcı `verified`'ı yine yazamaz.
- Hesap modundaki "doğrula" düğmesi gerçek akışa bağlanır (okul e-postasına
  bağlantı). Okul e-postası giriş e-postasından farklı olabilir; en sade
  çözümü seç ve PR'da gerekçelendir.
- e2e testleri onaylı hesap akışına uyarla (`tests/accounts`).

### T6 — Kötüye kullanıma karşı sınırlar (rate limit)
- Yeni migration: `swipes`, `messages`, `reports`, `blocks` için
  `before insert` trigger'ları; ör. dakikada 30 mesaj, saatte 200 beğeni,
  günde 10 rapor. Sınırlar tek bir yerde sabit olarak dursun.
  Hata kodu UI'da anlaşılır mesaja çevrilsin (i18n).
- `supabase/config.toml` `[auth.rate_limit]` değerlerini gözden geçir.
- `/api/translations` (`src/app/api/translations/route.ts`): basit IP
  sınırı veya prod'da tamamen kapalı olduğunu doğrula.
- Testler: sınırı aşan ekleme reddedilir.

### T7 — Bildirim e-postaları
Sekme kapalıyken eşleşme ve mesajlar sessizce kayboluyor.
- Supabase Edge Function (`supabase/functions/notify`) + veritabanı webhook'u
  veya `pg_cron`: yeni eşleşmede e-posta; okunmamış mesaj 15 dk sonra hâlâ
  okunmadıysa tek özet e-posta (`conversation_reads` kullan).
- `profiles`'a bildirim tercihi (varsayılan açık, ayarlardan kapatılır).
- E-postada mesaj içeriği yok, yalnızca "X sana yazdı" + bağlantı.
- Sağlayıcı anahtarı yalnızca Edge Function secret'ı olarak.

### T8 — Demo verisini canlıdan ayırma ⚠️ veri siler, onaysız çalıştırma
- `20261110090100_demo_accounts.sql` davranışını bir ayara bağla veya yeni
  migration ile trigger'ı kaldır (yerel/demo ortamında `seed.sql` ile kurulur).
- Canlı veritabanındaki `is_demo` profillerini silen ayrı bir betik
  (`scripts/db/remove-demo.sql`), **yalnızca kullanıcı onayıyla** çalıştırılır.
- `/design-system` ve `/swipe-variants` canlıda gizlensin mi? Ekibe sor.

### T9 — Yasal sayfalar ve güvenlik rehberi
- `src/app/privacy/page.tsx`: veri sorumlusu ve iletişim için yer tutucular,
  Sentry ve e-posta sağlayıcısı, saklama süreleri.
- `src/app/terms/page.tsx`: kullanım koşulları iskeleti (metin hukukçudan gelir).
- Buluşma güvenliği rehberi (kamusal yerde buluş, kira ödemeden evi gör,
  dolandırıcılık işaretleri) ve ilk eşleşmede bir kez gösterilen ipucu.
- Tüm metinler i18n'den geçer.

### Pilot sonrası (şimdi yapılmaz)
- `RoomPairApp.tsx` (~1000 satır) bölünmesi.
- Doğrulanmış "birlikte yaşadık" onayı (serbest metin yorum değil,
  karşılıklı onaylı, yapılandırılmış).
- Sıralamayı **etkilemeyen** ücretli özellikler (beğeneni görme, gelişmiş filtre).
  "Üste çıkarma" README'deki şeffaf sıralama vaadiyle çelişir, yapılmaz.
- `moving_plans` üzerinden nakliye/tamir ortaklıkları.
- PWA; sonra Expo (bkz. `docs/architecture-decisions.md`).

---

## GitHub ayarları (ekip, bir kez)

Repo herkese açık olduğu için hepsi ücretsiz.

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset**
   - Ruleset name: `master`
   - Enforcement status: **Active**
   - Bypass list: boş bırak (acil durum için yalnızca *Repository admin*
     eklenebilir; eklersen "For pull requests only" seç).
   - Target branches → **Add target → Include default branch**
   - Kurallar:
     - ✅ Restrict deletions
     - ✅ Require linear history
     - ✅ Require a pull request before merging
       - Required approvals: **1** (bkz. not)
       - ✅ Dismiss stale pull request approvals when new commits are pushed
       - ✅ Require conversation resolution before merging
       - Allowed merge methods: yalnızca **Squash**
     - ✅ Require status checks to pass
       - ✅ Require branches to be up to date before merging
       - **Add checks** ile şu dört işi ekle:
         `Lint, types, design and translation checks, unit tests, build`,
         `Database schema and policies`, `Browser tests`,
         `Browser tests with accounts`
     - ✅ Block force pushes
   - **Create**
2. **Settings → General → Pull Requests**: yalnızca *Allow squash merging*
   açık; ✅ *Automatically delete head branches*.
3. **Settings → Actions → General**: Workflow permissions = *Read repository
   contents*; fork PR'ları için *Require approval for all external contributors*.
4. **Settings → Advanced Security** (veya *Code security*): Dependabot
   alerts, Dependabot security updates, Secret scanning + **Push protection** açık.

**Not — onay sayısı:** GitHub kendi PR'ını onaylatmaz. PR'lar senin hesabınla
açılıyorsa onayı ikinci bir kişinin (ör. geri bildirimi veren geliştirici)
vermesi gerekir; onu **Settings → Collaborators** ile *Write* yetkisiyle ekle.
Tek başınaysan şimdilik *Required approvals = 0* yap; PR + zorunlu CI yine de
doğrudan `master`'a push'u engeller.
