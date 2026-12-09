# Viber 2027 · TODO

Sıralama: oyuncu deneyimini en çok etkileyen iş önce. Her madde "bitti" sayılmadan
önce tarayıcıda gerçekten oynanmış olmalı.

## Şimdi (v2 · 3D)

- [x] Three.js ile 3D oda: masa, monitör, klavye, kupa, neon ışıklar
- [x] Prosedürel karakter: sırtı dönük mühendis, kulaklık, yazma animasyonu
- [x] Monitör ekranı = canlı mimari dokusu (canvas texture, düğüm/kenar/metrik)
- [x] Trafik noktaları ekranın önünde 3B akıyor
- [x] Ruh hâli sistemi: idle / panic (titreme + ter) / happy (kol kaldırma + zıplama) / dead (öne çökme)
- [x] Kamera paralaksı, ışık yoğunluğu ve ekran parlaması ruh hâline bağlı
- [x] WebGL yoksa veya CDN'e ulaşılamazsa 2D yedek sahne + oynanabilir oyun
- [x] Düşük FPS koruması: pixel ratio 1'e, gölgeler kapalıya düşer
- [x] `prefers-reduced-motion`: titreme/paralaks kapalı
- [x] Skor + seri çarpanı + hız bonusu, en iyi skor `localStorage`'da
- [x] Oyun sonu (3. hata) ekranı, `R` ile yeniden başlatma
- [x] WebAudio ile dosyasız ses efektleri ve sessize alma düğmesi
- [x] Klavye ile oynanış (1–4, Enter), odak yönetimi, `aria-live`

## Sırada (P1)

- [x] Aşama başına süre çubuğu: 25 saniyeden sonra hız bonusu sıfırlanır (görsel baskı)
  - Panelde + monitörde canlı bar; 8 sn altı kırmızıya döner, 25 sn dolunca "bitti · +0".
  - Hız bonusu formülü: `round(60 × (1 − geçen / 25))` — 25 sn sonra 0.
- [ ] "Neden yanlış" karşılaştırması: seçilen seçeneğin mimaride neyi bozduğunu ekranda kırmızı kesikli hatla göster
- [ ] Serbest mod: doğru cevap verilince mimariye 2 alternatif daha sunulsun, oyuncu bütçeye göre seçsin
- [ ] Mobilde 3D sahne için kalite düğmesi (gölge/pixel ratio) ve batarya dostu 30 FPS modu
- [ ] `?seed=` ile aşama sırası karıştırma (tekrar oynanabilirlik)

## Sonra (P2)

- [ ] Gerçek trafik simülasyonu: her düğümün kuyruk uzunluğu ve p99'u hesaplanıp ekranda canlı grafik
- [ ] Yanlış kararın 10 saniyelik "olay kaydı" (log akışı) olarak gösterilmesi
- [ ] Skor tablosu: aynı tarayıcıdaki en iyi 10 tur, isim + tarih
- [ ] Ses tasarımı: ortam uğultusu, klavye tuş sesleri, alarm
- [ ] Vite + TypeScript'e taşıma, üç modülü (oyun/sahne/UI) ayrı paketlere bölme
- [ ] Erişilebilirlik turu: klavye tuzağı yok, kontrast AA, ekran okuyucu senaryosu
- [ ] GitHub Pages workflow: her `main` push'unda otomatik yayın

## Bilinen sınırlar

- Three.js CDN'den gelir; tamamen çevrimdışı kullanım için `vendor/three.module.js` gerekir.
- 3D sahne testleri görsel; otomatik regresyon testi yok.
- Skor formülü aşama zorluğunu değil yalnızca doğruluk/hız/seriyi ödüllendirir.
