# Viber27 · 0 → 1M RPS · 3D Mimari Stüdyosu

Sistem tasarımı (System Design) mülakat kavramlarını **0'dan 1.000.000 RPS'e** ölçeklenen interaktif bir 3B mimari simülasyon oyunu üzerinden öğreten Vite + TypeScript + Three.js web uygulaması.

## Özellikler

- **Üçüncü Şahıs 3B Stüdyo Sahnesi (Three.js):** Önünde 6 holografik mimari katmanı bulunan masada çalışan prosedürel 3B mühendis (yük durumuna göre hızlanan yazma animasyonu, stres göstergesi, zafer ve kesinti tepkileri).
- **6 Mimari Katman & 11 Bileşen:**
  1. **Kullanıcı** (`Kullanıcılar`)
  2. **Edge** (`CDN`, `Rate Limiter`)
  3. **Gateway** (`Load Balancer`)
  4. **Compute** (`API Servisi` — yatay `×k` ve dikey `⬆` ölçekleme)
  5. **Cache · Kuyruk · CB** (`Redis Cache`, `Kafka`, `Consistent Hash`, `Circuit Breaker`)
  6. **Veri** (`Postgres`, `Read Replica`)
- **8 Aşamalı İlerleme & System Design Primer Notları:**
  1. **Sabah trafiği (3.500 RPS):** Dikey / yatay API ölçekleme
  2. **Okuma dalgası (9.000 RPS):** Cache-aside (Redis)
  3. **Sharding (30.000 RPS):** DB sharding & Read Replica
  4. **Bot saldırısı (24.000 RPS, %40 bot):** Rate Limiter (429 erken reddetme)
  5. **Yazma sıçraması (12.000 RPS · 2× spike):** Kafka kuyruk tamponlaması
  6. **Hot shard (30.000 RPS · skew):** Consistent Hashing yönlendirmesi
  7. **Circuit breaker (8.000 RPS · periyodik DB yavaşlaması):** Hızlı fallback & cascading failure önleme
  8. **Final: 1M RPS (1.000.000 RPS):** Tüm katmanlar bütçe kısıtı altında birlikte
- **Canlı Kapasite & Akış Simülasyonu:** Saniyede 10 adımda (`tick(0.1)`) yönlendirme, p95 gecikme, başarı oranı, maliyet ve Kafka kuyruk doluluğu hesaplanır.
- **Liquid Glass Arayüz & Mobil Uyumluluk:** `Space Grotesk` tipografi, duyarlı mobil güvenli alan boşlukları (`env(safe-area-inset-*)`), portre ekranda altı katmanı kadraja alan kamera, dokunmatik sürükle-bırak ve Web Audio prosedürel ses efektleri.

## Mimari & Klasör Yapısı

```text
├── index.html          # Vite giriş sayfası & Liquid Glass HUD yerleşimi
├── package.json        # Three.js, Vite, TypeScript, Vitest
├── tsconfig.json       # Katı TypeScript yapılandırması
├── vite.config.ts
├── src/
│   ├── types.ts        # Paylaşılan tipler (SimNode, SimEdge, Stage, NodeTypeId)
│   ├── constants.ts    # 6 katman, 11 bileşen tanımı, 8 aşama parametreleri
│   ├── sim.ts          # DOM'dan bağımsız simülasyon ve yönlendirme motoru (Game)
│   ├── logos.ts        # Vektör servis logoları ve 3B düğüm kartı canvas çizimi
│   ├── vfx.ts          # Parçacıklar, kıvılcımlar, halkalar ve Bezier eğri yardımcıları
│   ├── player.ts       # Prosedürel 3B mühendis karakteri
│   ├── scene.ts        # Three.js 3B sahne, katman panelleri, düğümler, bağlantılar
│   ├── input.ts        # Fare ve dokunmatik raycasting, sürükle-bırak, bağlama
│   ├── audio.ts        # Web Audio API prosedürel ses sentezleyici
│   ├── ui.ts           # HUD, görev kartı, düğüm inspektörü, bildirimler, modallar
│   ├── style.css       # Liquid Glass tasarım, mobil kurallar, reduced-motion
│   └── main.ts         # Ana döngü, WebGL hata yakalama ve modül orkestrasyonu
└── tests/
    └── sim.test.ts     # 8 aşama için 14 otomatik Vitest regresyon testi
```

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev      # Geliştirme sunucusu (http://localhost:5173)
npm test         # 14 Vitest simülasyon testi
npm run build    # TypeScript tip kontrolü (tsc -b) + üretim derlemesi (dist/)
npm run preview  # Üretim derlemesini önizleme
```
