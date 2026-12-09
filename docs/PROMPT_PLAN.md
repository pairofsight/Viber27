# Viber 2027 · Ürün ve Teknik Prompt Planı

## Ürün hedefi

System design mülakatı kavramlarını, oyuncunun servisleri katmanlara yerleştirip
bağladığı ve kapasite/bütçe kısıtları altında canlı trafiği yönettiği 3B bir
tarayıcı simülasyonuyla öğretmek. Oyun 3.500 RPS'ten 1M RPS'e ilerler; tek bir
topolojiyi ezberletmek yerine gecikme, başarı oranı, kapasite ve maliyet
sonuçlarını görünür kılar.

## Katmanlı prompt zinciri

### P1 · System designer — öğrenme ve simülasyon

> Her aşamaya gerçek bir darboğaz, ölçülebilir trafik profili, bütçe, çözüm
> kriteri ve kısa bir öğrenme notu tanımla. Trafiği mimari kenarlar boyunca
> yönlendir; bileşen kapasitesi, kuyruk, gecikme ve maliyeti deterministik olarak
> hesapla. Birden fazla geçerli mimariye izin ver.

### P2 · Backend designer — alan modeli

> Simülasyonu DOM ve Three.js'ten bağımsız, sıkı tipli TypeScript modülü olarak
> kur. Düğümleri, kenarları, aşamaları ve oyun durumunu ayrı tiplerle tanımla.
> Sabit zaman adımıyla çalışan `tick(dt)` API'si ve kapasiteyi, bütçeyi, aşama
> kazanımını test eden Vitest regresyon testleri ekle.

### P3 · Senior UI designer — HUD ve kontrol yüzeyi

> RPS, başarı oranı, p95 gecikme, bütçe, can ve aşama kararlılığını okunaklı HUD
> öğeleriyle göster. Bileşen paleti, seçili düğüm denetçisi, ipucu, aşama
> geçişleri ve hata/kazanma durumları klavye ve dokunmatik girişle kullanılabilsin.

### P4 · Senior web designer — görsel sistem ve erişilebilirlik

> Koyu, sinematik Liquid Glass görsel sistemi; güçlü tipografik hiyerarşi,
> katmanlara göre renk kodlaması ve servis işaretleri oluştur. Mobil güvenli
> alanları kullan; portre ekranda mimarinin tüm katmanlarını kadraja sığdır.
> `prefers-reduced-motion`, WebGL başlatma hatası geri bildirimi ve düşük güçlü
> cihazlar için hafifletilmiş render ayarlarını destekle.

### P5 · 3B sahne ve hareket tasarımı

> Three.js ile prosedürel mühendis karakteri, holografik mimari katmanları,
> servis kartları, Bezier bağlantıları ve akan trafik parçacıkları çiz. Yük
> durumunu renk/parıltıyla, yerleştirmeyi halka efektiyle, aşama sonucunu
> karakter animasyonu ve konfetiyle anlat. Animasyonları tek ana döngüde yönet.

### P6 · Kalite ve yayın

> Vite geliştirme sunucusu, katı TypeScript derlemesi ve Vitest testlerini
> çalıştır. Masaüstü ve mobil görünümü tarayıcıda doğrula; başlangıç, bileşen
> yerleştirme/bağlama, ölçekleme, simülasyon, kazanma ve yeniden başlatma
> akışlarını uçtan uca dene. Kurulum ve çalıştırma adımlarını README'de tut.

## Mevcut mimari

- `src/sim.ts`: saf oyun/simülasyon motoru.
- `src/constants.ts` ve `src/types.ts`: aşama, bileşen ve alan tanımları.
- `src/scene.ts`, `src/player.ts`, `src/vfx.ts`, `src/logos.ts`: Three.js sahnesi
  ve görsel efektler.
- `src/input.ts`, `src/ui.ts`, `src/audio.ts`: giriş, arayüz ve ses.
- `src/main.ts`: uygulama başlangıcı ve tek render/simülasyon döngüsü.
- `tests/sim.test.ts`: aşama çözümleri ve başarısız mimariler için regresyonlar.
