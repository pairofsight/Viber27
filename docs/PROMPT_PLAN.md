# Plan · Viber 2027 System Design Arena

## 1. Ürün kararı

| Soru | Karar | Neden |
|------|-------|-------|
| Ne? | System design mülakatı temalı, üçüncü şahıs bakışlı tarayıcı oyunu | Konu öğretici, oynanış tek cümlede anlatılabiliyor |
| Kime? | Yazılım mülakatına hazırlanan geliştiriciler | Aşamalar gerçek darboğaz sırasını izliyor |
| Nerede çalışır? | Tek `index.html` + CSS + JS, build yok | Dağıtım kolay, GitHub Pages'te doğrudan çalışır |
| Neden framework yok? | Oyun tek ekran; sahne ve animasyon CSS ile yeterli | Sıfır bağımlılık, anında açılış |

## 2. Oyun döngüsü

1. Aşama başlar: yük, p99 ve darboğaz gösterilir.
2. Oyuncu dört seçenekten birini seçer.
3. Doğruysa mimari ekranına düğüm/bağlantı eklenir, mülakat notu çıkar, sonraki aşama gelir.
4. Yanlışsa can gider, neden açıklanır, aynı aşama tekrar denenir.
5. 6. aşama çözülünce oyun biter; 3 can biterse sistem çöker.

## 3. Prompt zinciri

**P1 — İskelet**
> Üçüncü şahıs bakışlı bir sahne kur: arkadan görünen mühendis, önünde prod mimarisi ekranı, sağda karar paneli.

**P2 — Oyun durumu**
> Altı aşama tanımla (1K → 1M RPS). Her aşamada başlık, açıklama, darboğaz, dört seçenek, doğru cevap ve mülakat notu olsun.

**P3 — Mimari ekranı**
> Düğümleri ve bağlantıları veri olarak tut. Doğru cevap yeni düğüm/bağlantı açsın; kilitli düğümler soluk dursun.

**P4 — Görsel dil**
> Koyu neon, cam panel, Space Grotesk, yumuşak gölgeler. Hareket: düğüm pop, hat çizimi, trafik noktaları, karakter nefes alma.

**P5 — Geri bildirim**
> Doğruda karakter sevinir ve p99 düşer; yanlışta ekran titrer, can azalır ve neden açıklanır.

**P6 — Erişilebilirlik**
> Klavye ile oynanabilsin, `prefers-reduced-motion` desteklensin, mobilde tek kolon düzene geçilsin.

## 4. Yol haritası

- [x] Aşama verisi ve dört seçenekli karar döngüsü
- [x] Mimari ekranında düğüm/bağlantı açılımı
- [x] Üçüncü şahıs sahne ve karakter durumları (panik, sevinç, çöküş)
- [x] Mobil düzen ve reduced-motion
- [ ] Serbest mod: her aşamada sürükle-bırak mimari kurma
- [ ] Trafik simülasyonu: kapasite/kuyruk hesabı, tek doğru cevap yerine eşik kontrolü
- [ ] Ses efektleri (başarı, hata, çöküş)
- [ ] Skor tablosu ve paylaşılabilir sonuç kartı
- [ ] Vite + TypeScript'e taşıma, aşamaları ayrı modüllere bölme

## 5. Doğrulama notları

- `node --check game.js` ile sözdizimi kontrol edildi.
- Sayfa yerel sunucuda açılıp HTML/CSS/JS'in 200 döndüğü doğrulandı.
- Oynanış tarayıcıda uçtan uca denenmedi; denge (p99, can sayısı) ayar isteyebilir.
